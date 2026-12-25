const CACHE = "coursehub-offline-shell-v2";
const base = new URL("./", self.location.href);
const localUrl = path => new URL(path.split("/").map(encodeURIComponent).join("/"), base).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const response = await fetch(new URL("offline-assets.json", base), { cache: "no-store" });
    if (!response.ok) throw new Error("Offline manifest unavailable");
    const paths = await response.json();
    const cache = await caches.open(CACHE);
    for (let i = 0; i < paths.length; i += 12) {
      await cache.addAll(paths.slice(i, i + 12).map(path => new Request(localUrl(path), { cache: "reload" })));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("coursehub-offline-shell-") && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(base.href)) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () =>
      (await caches.open(CACHE)).match(new URL("offline.html", base).href)));
    return;
  }
  event.respondWith((async () =>
    (await (await caches.open(CACHE)).match(request)) || fetch(request))());
});
