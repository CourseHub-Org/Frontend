const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("both offline manifests reference existing files", () => {
  for (const manifest of ["pwa-shell-assets.json", "offline-assets.json"]) {
    const paths = JSON.parse(fs.readFileSync(manifest, "utf8"));
    const missing = paths.filter(path => !fs.existsSync(path.split("?")[0]));
    assert.deepEqual(missing, [], manifest);
  }
});

test("offline shell includes the compiled styles and deferred pages", () => {
  const shell = JSON.parse(fs.readFileSync("pwa-shell-assets.json", "utf8"));
  for (const path of ["css/tailwind.generated.css", "js/features/admin.js", "js/leaderboard.js", "offline.html"]) {
    assert.ok(shell.some(entry => entry.split("?")[0] === path), path);
  }
});
