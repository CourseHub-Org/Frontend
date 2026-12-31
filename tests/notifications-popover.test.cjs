const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("long popup messages expand and scroll inside the notification list", async () => {
  const handlers = {};
  const detail = { hidden: true, getBoundingClientRect: () => ({ top: 180, bottom: 700 }) };
  const preview = { hidden: false };
  const entry = { querySelector: selector => selector === "[data-popup-detail]" ? detail : preview };
  const expand = {
    dataset: { popupExpand: "42" }, attributes: { "aria-expanded": "false" },
    closest: () => entry, addEventListener(type, fn) { this[type] = fn; },
    getAttribute(key) { return this.attributes[key]; }, setAttribute(key, value) { this.attributes[key] = value; },
  };
  const list = {
    innerHTML: "", scrollTop: 0, getBoundingClientRect: () => ({ top: 100, bottom: 400 }),
    querySelectorAll: selector => selector === "[data-popup-expand]" ? [expand] : [],
    querySelector: () => null, addEventListener() {}, append() {},
  };
  const control = () => ({ addEventListener() {}, focus() {} });
  const panel = { style: {}, setAttribute() {}, getBoundingClientRect: () => ({ width: 300 }),
    querySelector: selector => selector === "[data-popup-list]" ? list : control() };
  const document = { addEventListener(type, fn) { handlers[type] = fn; }, body: { append() {} },
    createElement: () => panel };
  const window = { innerWidth: 800, innerHeight: 600, addEventListener() {}, CourseHub: {
    features: {}, store: { getCurrentUser: () => ({ id: 1 }), isGuest: () => false },
    api: { listNotifications: async () => ({ items: [{ id: 42, title: "عنوان", message: "رسالة ".repeat(50) }], totalPages: 1 }) },
    utils: { escapeHtml: String, icon: String, formatDateTime: () => "date" },
  } };
  vm.runInNewContext(fs.readFileSync("js/features/notifications.js", "utf8"), { window, document, Date, Set });
  const bell = { isConnected: true, setAttribute() {}, getBoundingClientRect: () => ({ right: 400, bottom: 50 }) };
  handlers.click({ target: { closest: () => bell }, preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(list.innerHTML, /قراءة المزيد/);
  expand.click();
  assert.equal(detail.hidden, false);
  assert.equal(preview.hidden, true);
  assert.equal(list.scrollTop, 72);
  expand.click();
  assert.equal(detail.hidden, true);
  assert.equal(expand.getAttribute("aria-expanded"), "false");
});

test("local notification popover opens, marks read and closes with Escape", async () => {
  const handlers = {};
  const controls = {};
  const badge = { setAttribute() {} };
  const control = () => ({ disabled: false, handlers: {}, addEventListener(type, fn) { this.handlers[type] = fn; }, focus() {} });
  const list = {
    innerHTML: "", handlers: {}, scrollHeight: 1000, scrollTop: 0, clientHeight: 250,
    querySelectorAll: () => [], querySelector: () => null, append() {},
    addEventListener(type, fn) { this.handlers[type] = fn; },
  };
  const panel = {
    style: {}, setAttribute() {}, remove() { this.removed = true; }, contains: () => false,
    getBoundingClientRect: () => ({ width: 400 }),
    querySelector(selector) {
      if (selector === "[data-popup-list]") return list;
      return controls[selector] ||= control();
    },
  };
  const bell = { isConnected: true, attributes: {}, setAttribute(k, v) { this.attributes[k] = v; }, focus() {}, getBoundingClientRect: () => ({ right: 450, bottom: 60 }) };
  const document = {
    addEventListener(type, fn) { handlers[type] = fn; },
    createElement: tag => tag === "section" ? panel : control(), body: { append() {} },
    querySelectorAll: () => [badge],
  };
  const window = { innerWidth: 800, innerHeight: 600, addEventListener() {}, CourseHub: {
    data: { isLocalPreview: true }, features: {}, store: {}, api: {},
    utils: { escapeHtml: String, icon: name => name, formatDateTime: () => "date", englishDigits: String },
  } };
  vm.runInNewContext(fs.readFileSync("js/features/notifications.js", "utf8"), { window, document, Date, Set });
  handlers.DOMContentLoaded();
  assert.equal(window.CourseHub.features.notifications.getUnreadCount(), 2);
  handlers.click({ target: { closest: () => bell }, preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(list.innerHTML, /data-popup-item/);
  assert.equal(bell.attributes["aria-expanded"], "true");
  assert.equal(panel.style.left, "50px");
  list.scrollTop = 740;
  list.handlers.scroll();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(list.innerHTML, /preview-11/);
  await controls["[data-popup-read-all]"].handlers.click();
  assert.equal(window.CourseHub.features.notifications.getUnreadCount(), 0);
  handlers.keydown({ key: "Escape" });
  assert.equal(panel.removed, true);
  assert.equal(bell.attributes["aria-expanded"], "false");
});

test("notification center groups local notifications and renders the new header", async () => {
  const host = { isConnected: true, innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
  const handlers = {};
  const document = { addEventListener(type, fn) { handlers[type] = fn; }, getElementById: () => host, querySelectorAll: () => [] };
  const window = { addEventListener() {}, CourseHub: {
    data: { isLocalPreview: true }, features: {}, store: {}, api: {},
    utils: { escapeHtml: String, icon: name => name, formatDateTime: () => "date", englishDigits: String },
  } };
  vm.runInNewContext(fs.readFileSync("js/features/notifications.js", "utf8"), { window, document, Date, Set, queueMicrotask });
  handlers.DOMContentLoaded();
  window.CourseHub.features.notifications.render();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(host.innerHTML, /notification-center__title/);
  assert.match(host.innerHTML, /notification-group/);
  assert.match(host.innerHTML, /الأقدم/);
  assert.match(host.innerHTML, /notification-item--ResourceQuestion/);
  assert.match(host.innerHTML, /data-mark-all/);
});
