const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function registrationFeature() {
  const specializations = [
    { id: 1, code: "GEN", name: "General" },
    { id: 2, code: "CS", name: "Computer Science" },
  ];
  const store = {
    getUniqueSpecializations: (items = specializations) => items,
  };
  const window = {
    location: { search: "" },
    CourseHub: {
      api: {},
      store,
      utils: { escapeHtml: (value) => String(value) },
      ui: { field: (label, html) => html, passwordInput: () => "" },
    },
  };
  vm.runInNewContext(fs.readFileSync("js/features/register.js", "utf8"), {
    window, URLSearchParams, Date,
  });
  return { feature: window.CourseHub.features.register, specializations };
}

test("early years show the General option without selecting it automatically", () => {
  const { feature } = registrationFeature();
  const html = feature.render();
  assert.match(html, /value="" disabled selected>اختار التخصص/);
  assert.match(html, /value="1" >General \(GEN\)/);
  assert.doesNotMatch(html, /Computer Science/);
});

function enrollmentYearForLevel(level) {
  const now = new Date();
  const academicYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return String(academicYear - level + 1);
}

test("third-year students can choose General or a specific specialization", () => {
  const { feature } = registrationFeature();
  const wrapper = { innerHTML: "" };
  const form = {
    elements: { enrollmentYear: { value: enrollmentYearForLevel(3) } },
    querySelector: () => wrapper,
  };
  feature.actions.updateRegistrationLevel(form);
  assert.match(wrapper.innerHTML, /General \(GEN\)/);
  assert.match(wrapper.innerHTML, /Computer Science \(CS\)/);
});

test("fourth-year students must choose a specific specialization", () => {
  const { feature } = registrationFeature();
  const wrapper = { innerHTML: "" };
  const form = {
    elements: { enrollmentYear: { value: enrollmentYearForLevel(4) } },
    querySelector: () => wrapper,
  };
  feature.actions.updateRegistrationLevel(form);
  assert.doesNotMatch(wrapper.innerHTML, /General \(GEN\)/);
  assert.match(wrapper.innerHTML, /Computer Science \(CS\)/);
});
