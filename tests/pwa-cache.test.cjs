const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("pwa-sw.js", "utf8");

function createWorker(cached, offlineCached, networkAvailable = true) {
  const handlers = {};
  let networkCalls = 0;
  const fresh = { ok: true, type: "basic", clone() { return this; } };
  const cache = {
    match: async () => cached,
    put: async () => {},
  };
  const offlineCache = { match: async () => offlineCached };
  const self = {
    location: { href: "https://example.test/Frontend/pwa-sw.js" },
    addEventListener: (name, handler) => { handlers[name] = handler; },
  };
  vm.runInNewContext(source, {
    self, URL, Response,
    caches: {
      keys: async () => offlineCached ? ["coursehub-offline-shell-v35"] : [],
      open: async name => name.startsWith("coursehub-offline-shell-") ? offlineCache : cache,
    },
    fetch: async () => {
      networkCalls++;
      if (!networkAvailable) throw new Error("offline");
      return fresh;
    },
  });
  return {
    fresh,
    calls: () => networkCalls,
    request: async (url, mode = "cors") => {
      let result;
      const pending = [];
      handlers.fetch({
        request: { url, mode, method: "GET" },
        respondWith: promise => { result = promise; },
        waitUntil: promise => { pending.push(promise); },
      });
      const response = await result;
      await Promise.all(pending);
      return response;
    },
  };
}

test("versioned assets use the cache without a network request", async () => {
  const cached = { ok: true };
  const worker = createWorker(cached);
  assert.equal(await worker.request("https://example.test/Frontend/css/base.css?v=1"), cached);
  assert.equal(worker.calls(), 0);
});

test("navigation still checks the network", async () => {
  const worker = createWorker({ ok: true });
  assert.equal(await worker.request("https://example.test/Frontend/", "navigate"), worker.fresh);
  assert.equal(worker.calls(), 1);
});

test("offline PDF viewer assets remain available after the shell worker takes over", async () => {
  const pdfModule = { ok: true };
  const worker = createWorker(undefined, pdfModule, false);
  assert.equal(await worker.request("https://example.test/Frontend/vendor/pdfjs/legacy/build/pdf.mjs"), pdfModule);
});

test("offline navigation can use the prepared offline shell", async () => {
  const offlinePage = { ok: true };
  const worker = createWorker(undefined, offlinePage, false);
  assert.equal(await worker.request("https://example.test/Frontend/offline.html", "navigate"), offlinePage);
});
