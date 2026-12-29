const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("js/data.js", "utf8");

function createData(api) {
  const state = { subjects: [], specializations: [], resources: [] };
  const store = {
    isAdmin: () => false,
    patchState: patch => Object.assign(state, patch),
    getState: () => state,
  };
  const window = { CourseHub: { api, store, features: { auth: { loadCurrentUser: async () => {} } } } };
  vm.runInNewContext(source, { window });
  return { data: window.CourseHub.data, state };
}

test("loads all resource pages in order with bounded concurrency", async () => {
  let active = 0;
  let peak = 0;
  const { data, state } = createData({
    listSpecializations: async () => [{ id: "s" }],
    listSubjects: async () => [{ id: "c" }],
    searchResources: async ({ page }) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise(resolve => setTimeout(resolve, (6 - page) * 2));
      active--;
      return { totalPages: 5, items: [{ id: String(page) }] };
    },
  });
  let catalogReady = false;
  await data.loadAllData(() => { catalogReady = true; });
  assert.equal(catalogReady, true);
  assert.ok(peak <= 3);
  assert.equal(Array.from(state.resources, item => item.id).join(","), "1,2,3,4,5");
  assert.equal(state.subjects.length, 1);
});

test("a failed resource request does not prevent the catalog from loading", async () => {
  const { data, state } = createData({
    listSpecializations: async () => [{ id: "s" }],
    listSubjects: async () => [{ id: "c" }],
    searchResources: async () => { throw new Error("offline"); },
  });
  await data.loadAllData();
  assert.equal(state.subjects.length, 1);
  assert.equal(state.resources.length, 0);
});
