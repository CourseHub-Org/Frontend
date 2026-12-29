const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function createBadges(viewer = null) {
  const window = { CourseHub: {
    utils: { escapeHtml: value => String(value) },
    store: { getCurrentUser: () => viewer, getState: () => ({ resources: [] }) },
  } };
  const document = { documentElement: { nodeType: 1, querySelectorAll: () => [], matches: () => false } };
  class MutationObserver { observe() {} }
  vm.runInNewContext(fs.readFileSync("js/role-badges.js", "utf8"), { window, document, MutationObserver });
  return window.CourseHub.roleBadges;
}

test("uses separate badges for system and cohort admins", () => {
  const badges = createBadges();
  assert.match(badges.badge({ role: "Admin", adminScope: "System" }), /role-badge--super/);
  assert.match(badges.badge({ role: "Admin", adminScope: "Cohort" }), /role-badge--batch/);
  assert.equal(badges.badge({ role: "Student" }), "");
  assert.equal(badges.badge(null), "");
});

test("draws inline badges for the displayed person regardless of viewer", () => {
  for (const viewer of [null, { id: 1, role: "Student" }, { id: 2, role: "Admin", adminScope: "Cohort" }]) {
    const badges = createBadges(viewer);
    const superBadge = badges.badge({ id: 42, role: "Admin", adminScope: "System" });
    const batchBadge = badges.badge({ id: 43, role: "Admin", adminScope: "Cohort" });
    assert.match(superBadge, /<svg class="role-badge role-badge--super"/);
    assert.match(batchBadge, /<svg class="role-badge role-badge--batch"/);
    assert.doesNotMatch(superBadge + batchBadge, /<img|<image|href=/);
  }
});

test("resolves an earlier name when resource role data arrives later", () => {
  const node = { dataset: { roleBadgeId: "42" }, outerHTML: "" };
  const window = { CourseHub: {
    utils: { escapeHtml: String },
    store: { getCurrentUser: () => ({ id: 1, role: "Student" }), getState: () => ({ resources: [] }) },
  } };
  const document = {
    documentElement: { nodeType: 1, querySelectorAll: () => [], matches: () => false },
    querySelectorAll: () => [node],
  };
  class MutationObserver { observe() {} }
  vm.runInNewContext(fs.readFileSync("js/role-badges.js", "utf8"), { window, document, MutationObserver });
  const badges = window.CourseHub.roleBadges;
  assert.match(badges.badge({ id: 42, fullName: "Admin" }), /data-role-badge-id/);
  badges.rememberResources([{ uploader: { id: 42, role: "Admin", adminScope: "System" } }]);
  assert.match(node.outerHTML, /role-badge--super/);
  assert.match(badges.badge({ userId: 42, fullName: "Admin" }), /role-badge--super/);
});

test("recognizes explicit role names and role lists for other users", () => {
  const badges = createBadges();
  assert.match(badges.badge({ id: 21, role: "SuperAdmin" }), /role-badge--super/);
  assert.match(badges.badge({ id: 22, role: "COHORT_ADMIN" }), /role-badge--batch/);
  assert.match(badges.badge({ id: 23, roles: [{ name: "Batch Admin" }] }), /role-badge--batch/);
  assert.match(badges.badge(22), /role-badge--batch/);
  assert.match(badges.badge(21), /role-badge--super/);
});

test("resolves badges by person ID even for a guest viewer", () => {
  const badges = createBadges();
  assert.match(badges.badge(42), /data-role-badge-id="42"/);
  badges.badge({ id: 42, role: "Admin", adminScope: "Cohort" });
  assert.match(badges.badge(42), /role-badge--batch/);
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
  assert.match(node.outerHTML, /role-badge--super/);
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
  assert.match(node.outerHTML, /role-badge--batch/);
});
