const CACHE = "coursehub-offline-shell-v107";
const base = new URL("./", self.location.href);
const localUrl = path => new URL(path, base).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const [offlineResponse, shellResponse] = await Promise.all([
      fetch(new URL("offline-assets.json", base), { cache: "no-store" }),
      fetch(new URL("pwa-shell-assets.json", base), { cache: "no-store" })
    ]);
    if (!offlineResponse.ok || !shellResponse.ok) throw new Error("Offline manifests unavailable");
    const paths = [...new Set([...(await offlineResponse.json()), ...(await shellResponse.json())])];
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
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch (_) {
        return (await cache.match(request)) || (await cache.match(base.href)) || (await cache.match(new URL("index.html", base).href)) || (await cache.match(new URL("offline.html", base).href)) || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () =>
    (await (await caches.open(CACHE)).match(request)) || fetch(request))());
});
