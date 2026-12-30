const CACHE = "coursehub-pwa-shell-v136";
const base = new URL("./", self.location.href);
const offlinePage = new URL("offline.html", base).href;
const homePage = new URL("index.html", base).href;

function remember(event, cache, request, response) {
  if (response.ok && response.type !== "opaque") {
    event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
  }
  return response;
}

// The offline library may have prepared PDF viewer assets in its own cache.
async function matchOfflineAsset(request) {
  for (const name of await caches.keys()) {
    if (!name.startsWith("coursehub-offline-shell-")) continue;
    const match = await (await caches.open(name)).match(request);
    if (match) return match;
  }
  return undefined;
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch(new URL("pwa-shell-assets.json", base), { cache: "no-store" });
    if (!response.ok) throw new Error("CourseHub shell manifest unavailable");
    const paths = await response.json();
    await cache.addAll(paths.map(path => new Request(new URL(path, base), { cache: "reload" })));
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
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        return remember(event, cache, request, response);
      } catch (_) {
        return (await cache.match(request)) || (await matchOfflineAsset(request)) || (await cache.match(base.href)) || (await cache.match(homePage)) || (await cache.match(offlinePage)) || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const url = new URL(request.url);
    // Versioned scripts and styles can be served immediately after installation.
    if (url.searchParams.has("v") && /\.(?:css|js)$/.test(url.pathname)) {
      const cached = await cache.match(request);
      if (cached) return cached;
    }
    try {
      const response = await fetch(request);
      return remember(event, cache, request, response);
    } catch (_) {
      return (await cache.match(request)) || (await matchOfflineAsset(request)) || Response.error();
    }
  })());
});
