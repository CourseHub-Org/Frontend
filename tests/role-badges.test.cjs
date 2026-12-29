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

test("resolves badges by person ID even for a guest viewer", () => {
  const badges = createBadges();
  assert.match(badges.badge(42), /data-role-badge-id="42"/);
  badges.badge({ id: 42, role: "Admin", adminScope: "Cohort" });
  assert.match(badges.badge(42), /batch-admin-badge/);
});

test("renders a public profile badge for a guest without a current user", async () => {
  const node = { dataset: { roleBadgeId: "42" }, outerHTML: "" };
  const window = { CourseHub: {
    utils: { escapeHtml: String },
    store: { getCurrentUser: () => null, getState: () => ({ resources: [] }) },
    api: { getPublicProfile: async () => ({ id: 42, role: "Admin", adminScope: "System" }) },
  } };
  const root = { nodeType: 1, querySelectorAll: () => [node], matches: () => false };
  const document = { documentElement: root, querySelectorAll: () => [node] };
  class MutationObserver { observe() {} }
  vm.runInNewContext(fs.readFileSync("js/role-badges.js", "utf8"), { window, document, MutationObserver });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(node.outerHTML, /super-admin-badge/);
});

test("checks signed-in profile data when the public response lacks a role", async () => {
  const node = { dataset: { roleBadgeId: "42" }, outerHTML: "" };
  const calls = [];
  const window = { CourseHub: {
    utils: { escapeHtml: String },
    store: { getCurrentUser: () => ({ id: 1 }), getState: () => ({ resources: [] }) },
    api: { getPublicProfile: async (id, options) => {
      calls.push(Boolean(options?.publicOnly));
      return options?.publicOnly ? { id } : { id, role: "Admin", adminScope: "Cohort" };
    } },
  } };
  const root = { nodeType: 1, querySelectorAll: () => [node], matches: () => false };
  const document = { documentElement: root, querySelectorAll: () => [node] };
  class MutationObserver { observe() {} }
  vm.runInNewContext(fs.readFileSync("js/role-badges.js", "utf8"), { window, document, MutationObserver });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, [true, false]);
  assert.match(node.outerHTML, /batch-admin-badge/);
});
