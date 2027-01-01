const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function createFeatures() {
  const subject = { id: 1, name: "Database", code: "CS101", specializations: [] };
  const store = {
    resourceFilters: { dept: "all", year: "all", term: "all", category: "all", subjectId: "all", query: "" },
    getState: () => ({ subjects: [subject], resources: [] }),
    getSubjectById: () => subject, getSpecializationById: () => null,
    getUniqueSpecializations: () => [], getFilteredResources: () => [],
    getSubjectsForFilters: () => [subject], canUpload: () => false
  };
  const window = { CourseHub: { store, utils: { escapeHtml: String, icon: () => "" },
    ui: { paginate: () => ({ page: 1, items: [], totalPages: 1 }), paginationHtml: () => "" }, api: {}, data: {} }, addEventListener() {} };
  const context = { window, document: { addEventListener() {} } };
  for (const file of ["js/config.js", "js/features/resources.js", "js/features/subjects.js"]) {
    vm.runInNewContext(fs.readFileSync(file, "utf8"), context, { filename: file });
  }
  return window.CourseHub;
}

test("both file filters omit assignment types while upload categories retain them", () => {
  const app = createFeatures();
  for (const html of [app.features.resources.render(), app.features.subjects.renderDetail(1)]) {
    assert.doesNotMatch(html, /أسايمنت|AssignmentSolution|['"]Assignment['"]/);
    assert.match(html, /ملخص/);
  }
  assert.ok(app.config.CATEGORIES.some(item => item.value === "Assignment"));
  assert.ok(app.config.CATEGORIES.some(item => item.value === "AssignmentSolution"));
});
