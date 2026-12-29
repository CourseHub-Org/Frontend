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
    const offlineCount = Math.max(0, Number(window.CourseHub.offline?.count?.()) || 0);
    const navItems = [
      ["home", "الرئيسية", "home"],
      ["subjects", "المواد", "menu_book"],
      ["resources", "الملفات", "folder_open"],
      ["tools", "أدوات الطلاب", "construction"],
      ["leaderboard", "ترتيب الطلاب", "leaderboard"],
      ["upload", "رفع ملف", "upload_file"],
      ...(store.isAdmin() ? [["admin", "لوحة الأدمن", "admin_panel_settings"]] : []),
      ["offline", "ملفاتي أوفلاين", "bookmarks"],
      ["contact", "تواصل معانا", "contact_page"],
    ];

    const navHtml = navItems
      .map(([route, label, symbol]) => {
        const active = route === activeRoute || (route === "contact" && activeRoute === "about") ||
          (route === "resources" && activeRoute === "file") ||
          (route === "subjects" && activeRoute === "subject");
        const href = route === "offline" ? "offline.html" : "#" + route;
        const badge = route === "offline" ? `<span class="nav-link__count" data-offline-count>${offlineCount}</span>` : "";
        return `<a href="${href}" class="nav-link${active ? " is-active" : ""}" ${active ? 'aria-current="page"' : ""} onclick="CourseHub.ui.closeMobileNav()">${icon(symbol)}<span>${label}</span>${badge}</a>`;
      })
      .join("");

    const mobileNavItems = [
      ["home", "الرئيسية", "home"],
      ["subjects", "المواد", "menu_book"],
      ["resources", "الملفات", "folder_open"],
      ["upload", "رفع ملف", "upload_file"],
    ];
    const mobileBottomNavHtml = mobileNavItems.map(([route, label, symbol]) => {
      const active = route === activeRoute || (route === "resources" && activeRoute === "file") || (route === "subjects" && activeRoute === "subject");
      return `<a class="mobile-bottom-nav__link${active ? " is-active" : ""}" href="#${route}" ${active ? 'aria-current="page"' : ""}>${icon(symbol)}<span>${label}</span></a>`;
    }).join("");
    const drawerRoot = document.getElementById("mobile-nav-root");
    if (drawerRoot) drawerRoot.innerHTML = `<div class="site-nav-shell mobile-nav-drawer" role="dialog" aria-modal="true" aria-label="قائمة CourseHub" onclick="if(event.target===this)CourseHub.ui.closeMobileNav()">
      <aside class="mobile-nav-panel">
        <div class="mobile-menu-head">
          <a class="mobile-menu-brand" href="#home" onclick="CourseHub.ui.closeMobileNav()">
            <span class="mobile-menu-brand__logo"><img src="assets/coursehub-logo.webp?v=brand-3" alt="" width="40" height="40"></span>
            <span><strong>CourseHub</strong><small>مكتبتك الدراسية</small></span>
          </a>
          <button class="mobile-menu-close" type="button" onclick="CourseHub.ui.closeMobileNav()" aria-label="إغلاق القائمة">${icon("close")}</button>
        </div>
        <nav id="site-navigation" class="site-nav" aria-label="التنقل الرئيسي">
          <span class="mobile-nav-section-label">استكشف المنصة</span>
          ${navHtml}
          <button class="mobile-install-button" type="button" data-pwa-install hidden onclick="CourseHub.ui.closeMobileNav()">${icon("install_mobile")} تثبيت CourseHub</button>
        </nav>
      </aside>
    </div>`;
    const bottomNavRoot = document.getElementById("mobile-bottom-nav");
    if (bottomNavRoot) bottomNavRoot.innerHTML = mobileBottomNavHtml;

    const actions = store.isGuest()
      ? `
        <span class="text-xs font-semibold text-mu">وضع الضيف</span>
        <button class="btn2 btn2--danger !py-1.5" onclick="App.logout()" aria-label="إنهاء وضع الضيف">إنهاء المعاينة</button>
      `
      : user
        ? `
          <a href="#profile" class="btn2 header-icon-action" aria-label="ملفي الشخصي" title="ملفي الشخصي">${icon("person")}</a>
          <button class="btn2 header-icon-action header-icon-action--primary" onclick="App.logout()" aria-label="تسجيل الخروج" title="تسجيل الخروج">${icon("logout")}</button>
        `
        : `<a href="#auth" class="btn !py-1.5" aria-label="تسجيل الدخول" title="تسجيل الدخول">${icon("login")}<span>تسجيل الدخول</span></a>`;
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
        <a href="#notifications" class="btn2 header-icon-action notification-bell" aria-haspopup="dialog" aria-expanded="false" aria-label="\u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a" title="\u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a">${icon("notifications")}<span class="notification-badge" data-notification-badge hidden>0</span></a>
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
    if (isOpen) shell.querySelector(".mobile-menu-close")?.focus({ preventScroll: true });
  }

  function closeMobileNav() {
    const shell = document.querySelector(".mobile-nav-drawer");
    const toggle = document.querySelector(".mobile-menu-toggle");
    if (!shell || !toggle || !shell.classList.contains("is-open")) return;
    shell.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "فتح القائمة الجانبية");
    document.body.classList.remove("mobile-nav-open");
    toggle.focus({ preventScroll: true });
  }

  function initMobileChromeScroll() {
    const mobileViewport = window.matchMedia("(max-width: 767px), (orientation: landscape) and (hover: none) and (pointer: coarse)");
    let lastY = window.scrollY;
    let direction = 0;
    let distance = 0;
    let framePending = false;

    const show = () => {
      document.querySelector(".site-header")?.classList.remove("is-scroll-hidden");
      document.querySelector(".mobile-bottom-nav")?.classList.remove("is-scroll-hidden");
    };

    const hide = () => {
      document.querySelector(".site-header")?.classList.add("is-scroll-hidden");
      document.querySelector(".mobile-bottom-nav")?.classList.add("is-scroll-hidden");
    };

    window.addEventListener("scroll", () => {
      if (framePending) return;
      framePending = true;
      requestAnimationFrame(() => {
        framePending = false;
        const y = Math.max(0, window.scrollY);
        const delta = y - lastY;
        lastY = y;

        if (!mobileViewport.matches || y < 48 || document.body.classList.contains("mobile-nav-open")) {
          direction = 0;
          distance = 0;
          show();
          return;
        }
        if (Math.abs(delta) < 1) return;

        const nextDirection = Math.sign(delta);
        if (nextDirection !== direction) {
          direction = nextDirection;
          distance = 0;
        }
        distance += Math.abs(delta);
        if (distance < 12) return;

        if (direction > 0) {
          hide();
        } else show();
        distance = 0;
      });
    }, { passive: true });

    const syncViewport = () => {
      lastY = window.scrollY;
      direction = 0;
      distance = 0;
      if (!mobileViewport.matches) show();
    };
    window.addEventListener("resize", syncViewport, { passive: true });
    mobileViewport.addEventListener?.("change", syncViewport);
    document.addEventListener("focusin", (event) => {
      const header = document.querySelector(".site-header");
      const bottomNav = document.querySelector(".mobile-bottom-nav");
      if (header?.contains(event.target) || bottomNav?.contains(event.target)) show();
    });
  }

  initMobileChromeScroll();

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

  let openDropdownWrap = null;
  let dropdownCounter = 0;

  function closeCustomDropdowns(restoreFocus = false) {
    if (!openDropdownWrap) return;
    const prev = openDropdownWrap;
    openDropdownWrap = null;
    prev.classList.remove("is-open");
    const trigger = prev.querySelector(".ch-dropdown__trigger");
    const menu = prev.querySelector(".ch-dropdown__menu");
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    if (menu) menu.hidden = true;
    if (restoreFocus) trigger?.focus();
  }

  function positionCustomDropdown(trigger, menu) {
    const rect = trigger.getBoundingClientRect();
    const edgeGap = 16;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const maxW = Math.max(180, viewportW - edgeGap * 2);
    const minWidth = Math.min(Math.max(rect.width, 190), maxW);
    const maxWidth = Math.min(Math.max(rect.width, 384), maxW);
    menu.style.minWidth = `${minWidth}px`;
    menu.style.maxWidth = `${maxWidth}px`;
    const maxAllowed = 280;
    const spaceBelow = viewportH - rect.bottom - edgeGap;
    const spaceAbove = rect.top - edgeGap;
    const openUp = spaceBelow < 260 && spaceAbove > spaceBelow;
    menu.style.maxHeight = `${maxAllowed}px`;
    const contentHeight = Math.min(menu.scrollHeight || maxAllowed, maxAllowed);
    const available = Math.max(140, Math.min(maxAllowed, openUp ? spaceAbove - 6 : spaceBelow - 6));
    menu.style.maxHeight = `${available}px`;
    const menuHeight = Math.min(contentHeight, available);
    menu.style.top = openUp
      ? `${Math.max(edgeGap, rect.top - menuHeight - 6)}px`
      : `${Math.min(viewportH - menuHeight - edgeGap, rect.bottom + 6)}px`;

    const width = Math.min(menu.offsetWidth || minWidth, maxW);
    let left = rect.right - width;
    if (left < edgeGap) left = rect.left;
    if (left + width > viewportW - edgeGap) left = viewportW - width - edgeGap;
    if (left < edgeGap) left = edgeGap;
    menu.style.left = `${left}px`;
  }

  function syncCustomDropdown(select) {
    const wrap = select?.closest?.(".ch-dropdown");
    if (!wrap) return;
    const trigger = wrap.querySelector(".ch-dropdown__trigger");
    const valueEl = wrap.querySelector(".ch-dropdown__value");
    const menu = wrap.querySelector(".ch-dropdown__menu");
    if (!trigger || !valueEl || !menu) return;

    const options = Array.from(select.options);
    const selectedOption = options[select.selectedIndex] || options.find((opt) => opt.selected) || options[0];
    const selectedIcon = selectedOption?.dataset.icon;
    valueEl.classList.toggle("has-icon", Boolean(selectedIcon));
    valueEl.innerHTML = selectedIcon
      ? `<span class="ch-dropdown__value-icon" aria-hidden="true">${icon(selectedIcon)}</span><span class="ch-dropdown__value-text">${e(selectedOption.textContent)}</span>`
      : e(selectedOption ? selectedOption.textContent : "—");
    trigger.disabled = Boolean(select.disabled);
    trigger.classList.toggle("is-placeholder", Boolean(selectedOption && selectedOption.value === "" && selectedOption.disabled));
    trigger.classList.toggle("is-invalid", false);

    if (!options.length) {
      menu.innerHTML = `<div class="ch-dropdown__empty">لا توجد اختيارات</div>`;
      return;
    }

    menu.innerHTML = options.map((opt, index) => {
      const active = index === select.selectedIndex;
      return `<button type="button" class="ch-dropdown__option${active ? " is-active" : ""}" role="option"
        data-option-index="${index}" aria-selected="${active ? "true" : "false"}"${opt.disabled ? " disabled" : ""}>
        ${opt.dataset.icon ? `<span class="ch-dropdown__option-icon" aria-hidden="true">${icon(opt.dataset.icon)}</span>` : ""}
        <span class="ch-dropdown__option-label">${e(opt.textContent)}</span>
        ${active ? `<span class="ch-dropdown__check" aria-hidden="true">${icon("check")}</span>` : ""}
      </button>`;
    }).join("");

    menu.querySelectorAll(".ch-dropdown__option").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        const index = Number(btn.getAttribute("data-option-index"));
        const target = select.options[index];
        if (!target || target.disabled) return;
        const changed = select.selectedIndex !== index;
        select.selectedIndex = index;
        closeCustomDropdowns(true);
        syncCustomDropdown(select);
        if (changed) select.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  }

  function enhanceSelect(select) {
    if (!select || select.dataset.chEnhanced === "1") return;
    if (select.multiple || Number(select.size) > 1 || select.hasAttribute("data-native-select")) return;
    if (!select.matches("select.input, select.inp")) return;

    select.dataset.chEnhanced = "1";
    const menuId = `ch-dropdown-menu-${++dropdownCounter}`;
    const wrap = document.createElement("div");
    wrap.className = "ch-dropdown";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "ch-dropdown__trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", menuId);
    trigger.innerHTML = `<span class="ch-dropdown__value"></span><span class="ch-dropdown__chevron" aria-hidden="true">${icon("expand_more")}</span>`;

    const menu = document.createElement("div");
    menu.id = menuId;
    menu.className = "ch-dropdown__menu";
    menu.setAttribute("role", "listbox");
    menu.hidden = true;

    const parent = select.parentNode;
    if (!parent) return;
    parent.insertBefore(wrap, select);
    wrap.appendChild(trigger);
    wrap.appendChild(select);
    wrap.appendChild(menu);

    select.classList.add("ch-dropdown__native");
    select.setAttribute("tabindex", "-1");
    select.setAttribute("aria-hidden", "true");

    syncCustomDropdown(select);

    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (select.disabled) return;
      if (openDropdownWrap === wrap) {
        closeCustomDropdowns();
        return;
      }
      closeCustomDropdowns();
      syncCustomDropdown(select);
      openDropdownWrap = wrap;
      wrap.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      menu.hidden = false;
      positionCustomDropdown(trigger, menu);
      const activeOption = menu.querySelector(".ch-dropdown__option.is-active:not(:disabled)");
      activeOption?.scrollIntoView({ block: "nearest" });
    });

    trigger.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (openDropdownWrap !== wrap) {
          trigger.click();
        }
        const enabled = Array.from(menu.querySelectorAll(".ch-dropdown__option:not(:disabled)"));
        if (!enabled.length) return;
        const target = event.key === "ArrowDown" ? enabled[0] : enabled[enabled.length - 1];
        target?.focus();
      }
    });

    menu.addEventListener("keydown", (event) => {
      const enabled = Array.from(menu.querySelectorAll(".ch-dropdown__option:not(:disabled)"));
      const currentIndex = enabled.indexOf(document.activeElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        enabled[(currentIndex + 1 + enabled.length) % enabled.length]?.focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        enabled[(currentIndex - 1 + enabled.length) % enabled.length]?.focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        enabled[0]?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        enabled[enabled.length - 1]?.focus();
      } else if (event.key === "Tab") {
        closeCustomDropdowns();
      }
    });

    select.addEventListener("change", () => syncCustomDropdown(select));
    select.addEventListener("invalid", () => {
      trigger.classList.add("is-invalid");
      trigger.focus();
    });
  }

  function enhanceSelects(root = document) {
    if (!root?.querySelectorAll) return;
    if (root.matches?.("select.input, select.inp")) enhanceSelect(root);
    root.querySelectorAll("select.input, select.inp").forEach(enhanceSelect);
  }

  if (typeof MutationObserver === "function" && typeof document.addEventListener === "function") {
    document.addEventListener("click", (event) => {
      if (openDropdownWrap && !event.target.closest?.(".ch-dropdown")) {
        closeCustomDropdowns();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && openDropdownWrap) {
        event.preventDefault();
        closeCustomDropdowns(true);
      }
    });
    document.addEventListener("reset", (event) => {
      const form = event.target;
      if (!form?.querySelectorAll) return;
      queueMicrotask(() => form.querySelectorAll("select[data-ch-enhanced='1']").forEach(syncCustomDropdown));
    });
    document.addEventListener("scroll", (event) => {
      if (openDropdownWrap && !event.target?.closest?.(".ch-dropdown__menu")) {
        closeCustomDropdowns();
      }
    }, true);
    window.addEventListener("resize", () => closeCustomDropdowns());
    window.addEventListener("hashchange", () => closeCustomDropdowns());

    const observer = new MutationObserver((mutations) => {
      const toSync = new Set();
      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          const target = mutation.target;
          if (target?.tagName === "SELECT" && target.dataset?.chEnhanced === "1") toSync.add(target);
          else if (target?.tagName === "OPTION" && target.parentElement?.dataset?.chEnhanced === "1") {
            toSync.add(target.parentElement);
          }
          continue;
        }
        const target = mutation.target;
        if (target?.tagName === "SELECT" && target.dataset?.chEnhanced === "1") {
          toSync.add(target);
          continue;
        }
        for (const node of mutation.addedNodes) {
          if (node.nodeType === 1) enhanceSelects(node);
        }
      }
      toSync.forEach(syncCustomDropdown);
    });

    const startObserver = () => {
      if (!document.body) return;
      enhanceSelects(document);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled"],
      });
    };
    if (document.body) startObserver();
    else document.addEventListener("DOMContentLoaded", startObserver, { once: true });
  }

  return { optionsHtml, field, passwordInput, pillsHtml, header, scrollNav, toggleMobileNav, closeMobileNav, paginate, paginationHtml, pdfToolsHtml, enhanceSelects, syncCustomDropdown };
})();
