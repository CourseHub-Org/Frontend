const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("offline shell caches the same script and stylesheet versions as the page", () => {
  const page = fs.readFileSync("index.html", "utf8");
  const assets = new Set(JSON.parse(fs.readFileSync("pwa-shell-assets.json", "utf8")));
  const refs = [...page.matchAll(/(?:src|href)="((?:js|css)\/[^"]+\?v=[^"]+)"/g)].map(match => match[1]);
  assert.ok(refs.length > 0);
  for (const ref of refs) assert.ok(assets.has(ref), `Missing offline shell asset: ${ref}`);
});
