const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("local preview provides searchable subjects and enough files for pagination", async () => {
  let state;
  const window = { CourseHub: { api: {}, store: { patchState: value => { state = value; } } } };
  const context = { window, URLSearchParams, location: { hostname: "127.0.0.1", search: "?preview=1" } };
  vm.runInNewContext(fs.readFileSync("js/data.js", "utf8"), context);
  await window.CourseHub.data.loadAllData();
  assert.equal(state.subjects.length, 16);
  assert.equal(state.resources.length, 48);
  assert.ok(state.subjects.every(subject => subject.specializations[0].level >= 1));
  assert.ok(state.resources.every(file => state.subjects.some(subject => subject.id === file.subjectId)));
});
