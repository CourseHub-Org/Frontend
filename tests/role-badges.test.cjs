const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function createBadges() {
  const window = { CourseHub: {
    utils: { escapeHtml: value => String(value) },
    store: { getCurrentUser: () => null, getState: () => ({ resources: [] }) },
  } };
  const document = { documentElement: { nodeType: 1, querySelectorAll: () => [], matches: () => false } };
  class MutationObserver { observe() {} }
  vm.runInNewContext(fs.readFileSync("js/role-badges.js", "utf8"), { window, document, MutationObserver });
  return window.CourseHub.roleBadges;
}

test("uses separate badges for system and cohort admins", () => {
  const badges = createBadges();
  assert.match(badges.badge({ role: "Admin", adminScope: "System" }), /super-admin-badge/);
  assert.match(badges.badge({ role: "Admin", adminScope: "Cohort" }), /batch-admin-badge/);
  assert.equal(badges.badge({ role: "Student" }), "");
  assert.equal(badges.badge(null), "");
});

test("recognizes explicit role names and role lists for other users", () => {
  const badges = createBadges();
  assert.match(badges.badge({ id: 21, role: "SuperAdmin" }), /super-admin-badge/);
  assert.match(badges.badge({ id: 22, role: "COHORT_ADMIN" }), /batch-admin-badge/);
  assert.match(badges.badge({ id: 23, roles: [{ name: "Batch Admin" }] }), /batch-admin-badge/);
  assert.match(badges.badge(22), /batch-admin-badge/);
  assert.match(badges.badge(21), /super-admin-badge/);
});
