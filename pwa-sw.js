const CACHE = "coursehub-pwa-shell-v5";
const base = new URL("./", self.location.href);
const offlinePage = new URL("offline.html", base).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([
      offlinePage,
      new URL("css/offline.css", base).href,
      new URL("manifest.webmanifest", base).href,
      new URL("assets/coursehub-install-icon-192.png", base).href,
      new URL("assets/coursehub-install-icon-512.png", base).href,
      new URL("assets/coursehub-logo-mark.png", base).href
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("coursehub-pwa-shell-") && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(base.href)) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () =>
      (await caches.open(CACHE)).match(offlinePage)));
  }
});
