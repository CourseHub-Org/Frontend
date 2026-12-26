const CACHE = "coursehub-app-shell-v7";
const OLD_CACHE_PREFIXES = ["coursehub-app-shell-", "coursehub-offline-shell-", "coursehub-pwa-shell-"];
const base = new URL("./", self.location.href);
const indexUrl = new URL("index.html", base).href;
const offlineUrl = new URL("offline.html", base).href;
const localAssetPattern = /\.(?:html|css|js|mjs|json|png|webp|svg|ico|woff2?|ttf|pfb|wasm|bcmap)(?:$|\?)/i;
const externalAssetHosts = new Set([
  "accounts.google.com",
  "cdn.jsdelivr.net",
  "cdn.tailwindcss.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
]);

function localUrl(path) {
  return new URL(String(path).split("/").map(encodeURIComponent).join("/"), base).href;
}

async function cachePath(cache, path) {
  const request = new Request(localUrl(path), { cache: "reload" });
  try {
    const response = await fetch(request);
    if (response.ok || response.type === "opaque") await cache.put(request, response.clone());
  } catch (_) {
    // Keep installation usable if one optional asset is temporarily unavailable.
  }
}

async function cachePaths(cache, paths) {
  for (let offset = 0; offset < paths.length; offset += 12) {
    await Promise.all(paths.slice(offset, offset + 12).map(path => cachePath(cache, path)));
  }
}

async function precacheExternalResources(cache) {
  const page = await cache.match(indexUrl, { ignoreSearch: true });
  if (!page) return;
  const html = await page.text();
  const urls = new Set();
  for (const match of html.matchAll(/(?:href|src)=["'](https?:\/\/[^"']+)["']/gi)) {
    try {
      const url = new URL(match[1].replace(/&amp;/g, "&"));
      if (externalAssetHosts.has(url.hostname)) urls.add(url.href);
    } catch (_) {}
  }
  await Promise.all([...urls].map(async url => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const corsScript = new URL(url).hostname === "cdn.jsdelivr.net";
      const request = new Request(url, {
        mode: corsScript ? "cors" : "no-cors",
        credentials: "omit",
        signal: controller.signal,
      });
      const response = await fetch(request);
      if (response.ok || response.type === "opaque") await cache.put(request, response.clone());
    } catch (_) {
      // External fonts and CDNs are optional if they are temporarily unavailable.
    } finally {
      clearTimeout(timeout);
    }
  }));
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const core = ["index.html", "offline.html", "manifest.webmanifest", "app-shell-assets.json", "app-shell-sw.js", "offline-assets.json"];
    await cachePaths(cache, core);

    const paths = new Set();
    try {
      const manifestResponse = await fetch(new URL("app-shell-assets.json", base), { cache: "no-store" });
      if (manifestResponse.ok) (await manifestResponse.json()).forEach(path => paths.add(path));
    } catch (_) {}
    try {
      const offlineResponse = await fetch(new URL("offline-assets.json", base), { cache: "no-store" });
      if (offlineResponse.ok) (await offlineResponse.json()).forEach(path => paths.add(path));
    } catch (_) {}
    await cachePaths(cache, [...paths]);
    await precacheExternalResources(cache);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name !== CACHE && OLD_CACHE_PREFIXES.some(prefix => name.startsWith(prefix))) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

async function serveNavigation(request) {
  const isOfflinePage = new URL(request.url).pathname.endsWith("/offline.html");
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (_) {
    const fallbackUrl = isOfflinePage ? offlineUrl : indexUrl;
    return await caches.match(request, { ignoreSearch: true })
      || await caches.match(fallbackUrl, { ignoreSearch: true })
      || new Response("CourseHub مش قادر يحمّل الصفحة دلوقتي.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

function serveStaleWhileRevalidate(event) {
  const request = event.request;
  const cachePromise = caches.open(CACHE);
  const updatePromise = fetch(request).then(async response => {
    if (response.ok || response.type === "opaque") {
      const cache = await cachePromise;
      await cache.put(request, response.clone());
    }
    return response;
  });
  event.waitUntil(updatePromise.then(() => undefined, () => undefined));
  event.respondWith(cachePromise
    .then(cache => cache.match(request, { ignoreSearch: true }))
    .then(cached => cached || caches.match(request, { ignoreSearch: true }))
    .then(cached => cached || updatePromise)
    .catch(() => updatePromise));
}

function serveNetworkFirst(event) {
  const request = event.request;
  const networkPromise = fetch(request).then(async response => {
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  });
  event.waitUntil(networkPromise.then(() => undefined, () => undefined));
  event.respondWith(networkPromise.catch(async () =>
    await caches.match(request, { ignoreSearch: true }) || Response.error()));
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin === base.origin && url.pathname.startsWith(base.pathname)) {
    if (request.mode === "navigate") {
      const navigation = serveNavigation(request);
      event.waitUntil(navigation.then(() => undefined, () => undefined));
      event.respondWith(navigation);
      return;
    }
    if (localAssetPattern.test(url.pathname)) {
      serveNetworkFirst(event);
      return;
    }
  } else if (externalAssetHosts.has(url.hostname)) {
    serveStaleWhileRevalidate(event);
  }
});
