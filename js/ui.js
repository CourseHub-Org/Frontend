/**
 * ==========================================================
 * Shared UI helpers
 * ----------------------------------------------------------
 * Generic template helpers + header. Feature-specific cards
 * now live in their own feature modules.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.ui = (() => {
  const { escapeHtml: e, icon } = window.CourseHub.utils;
  const store = window.CourseHub.store;

  /** Build <option> tags from strings, [value, label] pairs, or {value, label} objects. */
  function optionsHtml(values, selectedValue) {
    return values
      .map((value) => {
        let val;
        let label;
        if (Array.isArray(value)) {
          [val, label] = value;
        } else if (value && typeof value === "object") {
          val = value.value;
          label = value.label;
        } else {
          val = value;
          label = value;
        }
        return `<option value="${e(val)}" ${String(val) === String(selectedValue) ? "selected" : ""}>${e(label)}</option>`;
      })
      .join("");
  }

  /** Labeled form field wrapper. */
  function field(label, controlHtml, extraClass = "") {
    return `
      <div class="${extraClass}">
        <label class="block text-xs font-semibold mb-1">${label}</label>
        ${controlHtml}
      </div>
    `;
  }

  /** Row of pill buttons. Accepts strings or {value, label} objects. */
  function pillsHtml(values, currentValue, onClickFn, allLabel, filterKey = null) {
    const items = values.map((item) =>
      Array.isArray(item)
        ? item
        : item && typeof item === "object"
          ? [item.value, item.label]
          : [item, item]
    );
    if (!items.some(([value]) => String(value) === "all")) {
      items.unshift(["all", allLabel]);
    }
    return items
      .map(([value, label]) => {
        const active = String(currentValue) === String(value);
        const args = filterKey ? `'${e(filterKey)}','${e(value)}'` : `'${e(value)}'`;
        return `
          <button type="button" class="pill ${active ? "on" : ""}"
            onclick="${onClickFn}(${args})">${e(label)}</button>
        `;
      })
      .join("");
  }

  /** Header with logo, navigation and auth actions. */
  function header(activeRoute) {
    const user = store.getCurrentUser();
    const navItems = [
      ["home", "الرئيسية"],
      ["subjects", "المواد"],
      ["resources", "الملفات"],
      ["upload", "رفع ملف"],
      ...(store.isAdmin() ? [["admin", "لوحة الأدمن"]] : []),
    ];

    const navHtml = navItems
      .map(([route, label]) => {
        const classes = route === activeRoute ? "nav-link is-active" : "nav-link";
        return `<a href="#${route}" class="${classes}">${label}</a>`;
      })
      .join("");

    const demo = window.CourseHub.demo;
    const showBackendPill = Boolean(demo && (demo.isGuestMode() || demo.needsBaseUrl()));
    const backendPill = showBackendPill
      ? `<span class="o6u-status-pill" title="اضبط window.CH_API_BASE_URL في index.html أو js/config.js">${icon("cloud_off")} ${demo.isGuestMode() ? "ضيف · يلزم رابط الخادم" : "يلزم رابط الخادم"}</span>`
      : "";

    const actions = user
      ? `
        ${backendPill}
        <a href="#profile" class="btn2 !py-1.5">${icon("person")}<span>${e(user.fullName?.split(" ")[0] || "حسابي")}</span></a>
        <button class="btn2 !py-1.5" onclick="App.logout()" aria-label="تسجيل الخروج">${icon("logout")}</button>
      `
      : `${backendPill}<a href="#auth" class="btn !py-1.5">${icon("login")}<span>تسجيل الدخول</span></a>`;

    return `
      <a href="#home" class="brand-lockup" aria-label="الصفحة الرئيسية — جامعة 6 أكتوبر">
        <span class="brand-emblem">
          <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" width="38" height="32" />
        </span>
        <div class="leading-tight">
          <div class="flex items-center gap-1.5">
            <span class="fh font-extrabold text-p text-base">CourseHub</span>
            <span class="o6u-badge">O6U</span>
          </div>
          <div class="text-[11px] text-mu">جامعة 6 أكتوبر · مكتبة الموارد</div>
        </div>
      </a>
      <nav class="site-nav order-3 md:order-none w-full md:w-auto flex gap-1 overflow-x-auto" aria-label="التنقل الرئيسي">${navHtml}</nav>
      <div class="flex items-center gap-2">${actions}</div>
    `;
  }

  return { optionsHtml, field, pillsHtml, header };
})();
