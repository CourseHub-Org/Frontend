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

  function passwordInput(name, { autocomplete = "current-password", placeholder = "", required = true, minLength = null, dir = "ltr", pattern = null, title = "" } = {}) {
    const minLengthAttribute = minLength ? ` minlength="${Number(minLength)}"` : "";
    const patternAttribute = pattern ? ` pattern="${e(pattern)}"` : "";
    const titleAttribute = title ? ` title="${e(title)}"` : "";
    return `<div class="password-field" dir="${e(dir)}">
      <input class="input" type="password" name="${e(name)}" autocomplete="${e(autocomplete)}"${required ? " required" : ""}${minLengthAttribute}${patternAttribute}${titleAttribute}${placeholder ? ` placeholder="${e(placeholder)}"` : ""} dir="${e(dir)}">
      <button class="password-toggle" type="button" onclick="App.togglePasswordVisibility(this)" aria-label="إظهار كلمة المرور" aria-pressed="false">${icon("visibility")}</button>
    </div>`;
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
      ["home", "الرئيسية", "home"],
      ["subjects", "المواد", "menu_book"],
      ["resources", "الملفات", "folder_open"],
      ["tools", "أدوات الطلاب", "construction"],
      ["ai", "مساعد AI", "auto_awesome"],
      ["leaderboard", "ترتيب الطلاب", "leaderboard"],
      ["upload", "رفع ملف", "upload_file"],
      ...(store.isAdmin() ? [["admin", "لوحة الأدمن", "admin_panel_settings"]] : []),
      ["offline", "ملفاتي أوفلاين", "offline_pin"],
      ["contact", "تواصل معانا", "contact_page"],
    ];

    const navHtml = navItems
      .map(([route, label, symbol]) => {
        const active = route === activeRoute || (route === "contact" && activeRoute === "about") ||
          (route === "resources" && activeRoute === "file") ||
          (route === "subjects" && activeRoute === "subject");
        const href = route === "offline" ? "offline.html" : "#" + route;
        return `<a href="${href}" class="nav-link${active ? " is-active" : ""}" ${active ? 'aria-current="page"' : ""} onclick="CourseHub.ui.closeMobileNav()">${icon(symbol)}<span>${label}</span></a>`;
      })
      .join("");

    const mobileNavItems = [
      ["home", "الرئيسية", "home"],
      ["subjects", "المواد", "menu_book"],
      ["resources", "الملفات", "folder_open"],
      ["ai", "مساعد AI", "auto_awesome"],
    ];
    const mobileBottomNavHtml = mobileNavItems.map(([route, label, symbol]) => {
      const active = route === activeRoute || (route === "resources" && activeRoute === "file") || (route === "subjects" && activeRoute === "subject");
      return `<a class="mobile-bottom-nav__link${active ? " is-active" : ""}" href="#${route}" ${active ? 'aria-current="page"' : ""}>${icon(symbol)}<span>${label}</span></a>`;
    }).join("");
    const drawerRoot = document.getElementById("mobile-nav-root");
    if (drawerRoot) drawerRoot.innerHTML = `<div class="site-nav-shell mobile-nav-drawer" onclick="if(event.target===this)CourseHub.ui.closeMobileNav()">
      <button class="mobile-menu-close" type="button" onclick="CourseHub.ui.closeMobileNav()" aria-label="إغلاق القائمة">${icon("close")}</button>
      <nav id="site-navigation" class="site-nav" aria-label="التنقل الرئيسي">
        ${navHtml}
        <button class="mobile-install-button" type="button" data-pwa-install hidden onclick="CourseHub.ui.closeMobileNav()">${icon("install_mobile")} تثبيت CourseHub</button>
      </nav>
    </div>`;
    const bottomNavRoot = document.getElementById("mobile-bottom-nav");
    if (bottomNavRoot) bottomNavRoot.innerHTML = mobileBottomNavHtml;

    const actions = store.isGuest()
      ? `
        <span class="text-xs font-semibold text-mu">وضع الضيف</span>
        <button class="btn2 !py-1.5" onclick="App.logout()" aria-label="إنهاء وضع الضيف">إنهاء المعاينة</button>
      `
      : user
        ? `
          <a href="#profile" class="btn2 header-icon-action" aria-label="ملفي الشخصي" title="ملفي الشخصي">${icon("person")}</a>
          <button class="btn2 header-icon-action" onclick="App.logout()" aria-label="تسجيل الخروج" title="تسجيل الخروج">${icon("logout")}</button>
        `
        : `<a href="#auth" class="btn !py-1.5">${icon("login")}<span>تسجيل الدخول</span></a>`;
    const darkModeOn = document.documentElement.dataset.theme === "dark";

    return `
      <a href="#home" class="brand-lockup" aria-label="الصفحة الرئيسية — CourseHub">
        <span class="brand-icon">
          <img src="assets/coursehub-logo.webp?v=brand-3" alt="شعار CourseHub" width="38" height="38" />
        </span>
        <div class="leading-tight">
          <div class="fh font-extrabold text-p text-base">CourseHub</div>
          <div class="text-[11px] text-mu">مكتبتك الدراسية</div>
        </div>
      </a>
      <div class="site-nav-shell desktop-site-nav">
        <nav class="site-nav" aria-label="التنقل الرئيسي">${navHtml}</nav>
      </div>
      <div class="site-header__actions">
        <button class="btn2 theme-toggle header-icon-action" type="button" onclick="App.toggleTheme()"
          aria-pressed="${darkModeOn}" aria-label="${darkModeOn ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"}"
          title="${darkModeOn ? "الوضع الفاتح" : "الوضع الداكن"}">
          ${icon(darkModeOn ? "light_mode" : "dark_mode")}
        </button>
        ${actions}
        <button class="btn2 mobile-menu-toggle" type="button" onclick="CourseHub.ui.toggleMobileNav()"
          aria-expanded="false" aria-controls="site-navigation" aria-label="فتح القائمة الجانبية" title="القائمة">
          ${icon("menu")}
        </button>
      </div>
    `;
  }

  function scrollNav(direction) {
    const nav = document.querySelector(".site-nav");
    if (!nav) return;

    const navRect = nav.getBoundingClientRect();
    const links = [...nav.querySelectorAll(".nav-link")]
      .map((link) => ({ link, rect: link.getBoundingClientRect() }))
      .sort((a, b) => a.rect.left - b.rect.left);
    const visibleIndexes = links
      .map(({ rect }, index) => rect.right > navRect.left + 4 && rect.left < navRect.right - 4 ? index : -1)
      .filter((index) => index >= 0);
    if (!visibleIndexes.length) return;

    const edgeIndex = direction === "left" ? visibleIndexes[0] : visibleIndexes[visibleIndexes.length - 1];
    const targetIndex = direction === "left" ? Math.max(0, edgeIndex - 2) : Math.min(links.length - 1, edgeIndex + 2);
    const target = links[targetIndex]?.link;
    if (targetIndex === edgeIndex) return;
    if (target) target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }

  function toggleMobileNav() {
    const shell = document.querySelector(".mobile-nav-drawer");
    const toggle = document.querySelector(".mobile-menu-toggle");
    if (!shell || !toggle) return;
    const isOpen = shell.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.setAttribute("aria-label", isOpen ? "إغلاق القائمة الجانبية" : "فتح القائمة الجانبية");
    document.body.classList.toggle("mobile-nav-open", isOpen);
  }

  function closeMobileNav() {
    const shell = document.querySelector(".mobile-nav-drawer");
    const toggle = document.querySelector(".mobile-menu-toggle");
    if (!shell || !toggle || !shell.classList.contains("is-open")) return;
    shell.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "فتح القائمة الجانبية");
    document.body.classList.remove("mobile-nav-open");
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMobileNav();
  });

  function paginate(items, requestedPage, size = 12) {
    const totalPages = Math.max(1, Math.ceil(items.length / size));
    const page = Math.min(totalPages, Math.max(1, Number(requestedPage) || 1));
    return { items: items.slice((page - 1) * size, page * size), page, totalPages };
  }

  function paginationHtml(page, totalPages, action) {
    if (totalPages <= 1) return "";
    const pages = new Set([1, totalPages]);
    for (let n = Math.max(1, page - 2); n <= Math.min(totalPages, page + 2); n++) pages.add(n);
    const numbers = [...pages].sort((a, b) => a - b);
    let previous = 0;
    const buttons = numbers.map(n => {
      const gap = previous && n - previous > 1 ? `<span aria-hidden="true">…</span>` : "";
      previous = n;
      return `${gap}<button type="button" class="pill ${n === page ? "on" : ""}" ${n === page ? 'aria-current="page"' : `onclick="App.${action}(${n})"`}>${n}</button>`;
    }).join("");
    return `<nav class="flex flex-wrap items-center justify-center gap-2 mt-5" aria-label="صفحات النتائج">
      <button type="button" class="btn2" ${page === 1 ? "disabled" : `onclick="App.${action}(${page - 1})"`}>السابق</button>
      ${buttons}
      <button type="button" class="btn2" ${page === totalPages ? "disabled" : `onclick="App.${action}(${page + 1})"`}>التالي</button>
    </nav>`;
  }

  function pdfToolsHtml() {
    const tools = [
      { title: "ضغط ملف PDF", description: "قلّل حجم الملف قبل ما ترفعه للمكتبة.", icon: "compress", url: "https://www.ilovepdf.com/compress_pdf" },
      { title: "تجميع الصور في PDF", description: "حوّل صور JPG لملف PDF واحد.", icon: "picture_as_pdf", url: "https://www.ilovepdf.com/jpg_to_pdf" },
      { title: "دمج ملفات PDF", description: "اجمع كذا ملف PDF في ملف واحد.", icon: "merge", url: "https://www.ilovepdf.com/merge_pdf" },
      { title: "تقسيم PDF", description: "قسّم الملف لأجزاء أو صفحات منفصلة.", icon: "call_split", url: "https://www.ilovepdf.com/split_pdf" },
      { title: "Word إلى PDF", description: "حوّل مستند Word لملف PDF.", icon: "description", url: "https://www.ilovepdf.com/word_to_pdf" },
      { title: "PDF إلى Word", description: "حوّل PDF لمستند Word قابل للتعديل.", icon: "article", url: "https://www.ilovepdf.com/pdf_to_word" },
      { title: "PDF إلى صور", description: "حوّل صفحات PDF لصور JPG.", icon: "image", url: "https://www.ilovepdf.com/pdf_to_jpg" },
      { title: "تدوير صفحات PDF", description: "عدّل اتجاه الصفحات المقلوبة.", icon: "rotate_right", url: "https://www.ilovepdf.com/rotate_pdf" },
    ];
    return `
      <section class="pdf-tools" aria-label="أدوات PDF">
        <h1 class="pdf-tools__title">أدوات تساعدك</h1>
        <p class="pdf-tools__intro">الأدوات بتفتح على موقع iLovePDF في تبويب جديد.</p>
        <div class="pdf-tools__grid">
          ${tools.map(tool => `
            <a class="card pdf-tool" href="${tool.url}" target="_blank" rel="noopener noreferrer">
              <span class="pdf-tool__icon" aria-hidden="true">${icon(tool.icon)}</span>
              <span class="pdf-tool__body">
                <strong>${tool.title}</strong>
                <span>${tool.description}</span>
                <span class="pdf-tool__link">افتح iLovePDF ${icon("open_in_new")}</span>
              </span>
              <span class="sr-only">يفتح في تبويب جديد</span>
            </a>`).join("")}
        </div>
      </section>`;
  }

  return { optionsHtml, field, passwordInput, pillsHtml, header, scrollNav, toggleMobileNav, closeMobileNav, paginate, paginationHtml, pdfToolsHtml };
})();
