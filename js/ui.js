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
        const classes = route === activeRoute ? "bg-sv text-p" : "text-mu hover:bg-lo hover:text-p";
        return `<a href="#${route}" class="px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${classes}">${label}</a>`;
      })
      .join("");

    const demo = window.CourseHub.demo;
    const showBackendPill = Boolean(demo && (demo.isGuestMode() || demo.needsBaseUrl()));
    const backendPill = showBackendPill
      ? `<span class="tag !bg-amber-100 !text-amber-900 whitespace-nowrap" title="اضبط window.CH_API_BASE_URL في index.html أو js/config.js">${icon("cloud_off")} ${demo.isGuestMode() ? "ضيف · يلزم رابط الخادم" : "يلزم رابط الخادم"}</span>`
      : "";

    const actions = user
      ? `
        ${backendPill}
        <a href="#profile" class="btn2 !py-1.5">${icon("person")}<span>${e(user.fullName?.split(" ")[0] || "حسابي")}</span></a>
        <button class="btn2 !py-1.5" onclick="App.logout()" aria-label="تسجيل الخروج">${icon("logout")}</button>
      `
      : `${backendPill}<a href="#auth" class="btn2 !py-1.5">${icon("login")}<span>تسجيل الدخول</span></a>`;

    return `
      <a href="#home" class="flex items-center gap-2" aria-label="الصفحة الرئيسية">
        <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
          <rect width="36" height="36" rx="8" fill="#0B436E"/>
          <path d="M18 8 5 14l13 6 13-6z" fill="#fff"/>
          <path d="M10 18v6c0 2 4 4 8 4s8-2 8-4v-6l-8 4z" fill="#E66E14"/>
        </svg>
        <div class="leading-tight">
          <div class="fh font-bold text-p">CourseHub</div>
          <div class="text-[11px] text-mu">منصة الموارد الدراسية</div>
        </div>
      </a>
      <nav class="order-3 md:order-none w-full md:w-auto flex gap-1 overflow-x-auto" aria-label="التنقل الرئيسي">${navHtml}</nav>
      <div class="flex gap-2">${actions}</div>
    `;
  }

  return { optionsHtml, field, pillsHtml, header };
})();
