/**
 * ==========================================================
 * UI shell & shared QADS components (Minimal & Quiet)
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.ui = (() => {
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const api = window.CourseHub.api;
  const { escapeHtml: e, icon } = utils;

  const previewCache = new Map();
  let previewLoadingId = null;
  let previewError = "";
  let previewNeedsAuth = false;
  let commandQuery = "";
  let commandIndex = 0;

  function field(label, controlHtml, hint = "") {
    return `
      <div class="q-field">
        <span class="q-field__label">${label}</span>
        ${controlHtml}
        ${hint ? `<span class="q-field__hint">${hint}</span>` : ""}
      </div>
    `;
  }

  function optionsHtml(items, selectedValue) {
    return items
      .map((item) => {
        const value = Array.isArray(item)
          ? item[0]
          : typeof item === "object" && item !== null
            ? item.value
            : item;
        const label = Array.isArray(item)
          ? item[1]
          : typeof item === "object" && item !== null
            ? item.label
            : item;
        const isSelected = String(value) === String(selectedValue);
        return `<option value="${e(value)}" ${isSelected ? "selected" : ""}>${e(label)}</option>`;
      })
      .join("");
  }

  function emptyState({ iconName = "folder_open", title, desc = "", actionHtml = "" }) {
    return `
      <div class="q-empty">
        <div class="q-empty__icon">${icon(iconName, "q-icon--lg")}</div>
        <div class="q-empty__title">${e(title)}</div>
        ${desc ? `<p class="q-empty__desc">${e(desc)}</p>` : ""}
        ${actionHtml ? `<div style="margin-block-start: 4px;">${actionHtml}</div>` : ""}
      </div>
    `;
  }

  /** صف المورد الدراسي الكثيف والنظيف (Linear-style) */
  function renderResourceRow(resource, { hideSubject = false } = {}) {
    const cat = utils.categoryMeta(resource.category);
    const subjectId = resource.subject?.id ?? resource.subjectId;
    const fullSubject = subjectId ? store.getSubjectById(subjectId) : null;
    const code = resource.subject?.code || fullSubject?.code || "";
    const subjectName = resource.subject?.name || fullSubject?.name || "";
    const sizeText = utils.formatFileSize(resource.fileSize);
    const dateText = utils.formatDate(resource.uploadedAt);
    const isSelected = String(store.selectedResourceId.get()) === String(resource.id);
    const isSaved = store.isBookmarked(resource.id);
    const isVoted = store.isUpvoted(resource.id);

    const metaParts = [];
    if (!hideSubject && (code || subjectName)) {
      metaParts.push(`<span class="academic-code">${e(code || subjectName)}</span>`);
    }
    metaParts.push(`<span class="q-chip q-chip--${e(cat.tone)}">${e(cat.label)}</span>`);
    if (sizeText && sizeText !== "—") metaParts.push(`<span class="q-nums">${e(sizeText)}</span>`);
    if (dateText && dateText !== "—") metaParts.push(`<span>${e(dateText)}</span>`);

    return `
      <article
        class="q-resource-row ${isSelected ? "is-selected" : ""}"
        role="button"
        tabindex="0"
        data-resource-id="${e(resource.id)}"
        onclick="App.openPreview('${e(resource.id)}')"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();App.openPreview('${e(resource.id)}');}"
      >
        <div class="q-resource-row__start">
          <div class="q-resource-row__icon q-resource-row__icon--${e(cat.tone)}">
            ${icon(cat.icon)}
          </div>
          <div class="q-resource-row__body">
            <div class="q-resource-row__title">${e(resource.title)}</div>
            <div class="meta-line">
              ${metaParts.join('<span class="meta-dot">·</span>')}
            </div>
          </div>
        </div>

        <div class="q-resource-row__end" onclick="event.stopPropagation()">
          <div class="q-resource-row__hover-actions">
            <button
              type="button"
              class="q-btn q-btn--icon q-bookmark-btn ${isSaved ? "is-saved" : ""}"
              title="${isSaved ? "إزالة من المحفوظات" : "حفظ"}"
              aria-label="${isSaved ? "إزالة من المحفوظات" : "حفظ"}"
              onclick="App.toggleBookmark('${e(resource.id)}')"
            >
              ${icon(isSaved ? "bookmark" : "bookmark_border")}
            </button>
            <button
              type="button"
              class="q-btn q-btn--icon"
              title="تحميل"
              aria-label="تحميل"
              onclick="App.downloadFile('${e(resource.id)}')"
            >
              ${icon("download")}
            </button>
          </div>

          <button
            type="button"
            class="q-upvote ${isVoted ? "is-voted" : ""}"
            title="مفيد"
            aria-label="مفيد"
            aria-pressed="${isVoted ? "true" : "false"}"
            onclick="App.toggleUpvote('${e(resource.id)}')"
          >
            <span aria-hidden="true">▲</span>
            ${isVoted ? `<span>1</span>` : ""}
          </button>
        </div>
      </article>
    `;
  }

  /** العمود الأيمن: الشريط الجانبي الثابت مع شعار جامعة 6 أكتوبر */
  function renderSidebar(route, arg) {
    const user = store.getCurrentUser();
    const isAdmin = store.isAdmin();
    const isDark = store.getTheme() === "dark";
    const pinned = store.getPinnedSubjects();
    const savedCount = store.getBookmarkedResources().length;
    const myCount = store.getMyUploadedResources().length;
    const state = store.getState();

    const navLink = (target, label, iconName, count = null) => {
      const active =
        route === target ||
        (target === "subjects" && route === "subject" && !pinned.some((s) => String(s.id) === String(arg)));
      return `
        <a href="#${target}" class="q-nav-item ${active ? "is-active" : ""}" onclick="App.closeMobileNav()">
          <span class="q-nav-item__main">
            ${icon(iconName)}
            <span class="q-nav-item__text">${label}</span>
          </span>
          ${count !== null && count > 0 ? `<span class="q-nav-item__count">${count}</span>` : ""}
        </a>
      `;
    };

    const pinnedSectionHtml = pinned.length
      ? `
        <div class="q-nav-section">
          <div class="q-nav-section__title"><span>المثبتة</span></div>
          ${pinned
            .slice(0, 6)
            .map((sub) => {
              const active = route === "subject" && String(arg) === String(sub.id);
              return `
                <a href="#subject/${e(sub.id)}" class="q-nav-item ${active ? "is-active" : ""}" onclick="App.closeMobileNav()">
                  <span class="q-nav-item__main">
                    <span class="academic-code">${e(sub.code || "مقرر")}</span>
                    <span class="q-nav-item__text">${e(sub.name)}</span>
                  </span>
                </a>
              `;
            })
            .join("")}
        </div>
      `
      : "";

    return `
      <div class="q-sidebar__inner">
        <div class="q-brand">
          <a href="#home" class="q-brand__link" onclick="App.closeMobileNav()">
            <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" class="q-brand__logo" />
            <span class="q-brand__text">
              <span class="q-brand__name">CourseHub</span>
              <span class="q-brand__sub">جامعة 6 أكتوبر</span>
            </span>
          </a>
          <button
            type="button"
            class="q-btn q-btn--icon"
            title="طي الشريط الجانبي"
            aria-label="طي الشريط الجانبي"
            onclick="App.toggleSidebar()"
          >
            ${icon("dock_to_right")}
          </button>
        </div>

        <button type="button" class="q-sidebar__search" onclick="App.openCommandPalette()">
          <span class="q-sidebar__search-label">
            ${icon("search", "q-icon--sm")}
            <span>بحث...</span>
          </span>
          <span class="q-kbd">/</span>
        </button>

        <nav class="q-nav-section" aria-label="التنقل الأساسي">
          ${navLink("home", "الرئيسية", "home")}
          ${navLink("subjects", "المقررات", "menu_book", state.subjects.length)}
          ${navLink("resources", "الموارد", "folder_open", state.resources.length)}
          ${navLink("saved", "المحفوظات", "bookmark", savedCount)}
          ${user ? navLink("my-uploads", "مساهماتي", "history_edu", myCount) : ""}
          ${isAdmin ? navLink("admin", "الإدارة", "tune") : ""}
        </nav>

        ${pinnedSectionHtml}

        <div class="q-sidebar__spacer"></div>

        <div class="q-sidebar__footer">
          ${store.canUpload() ? `<a href="#upload" class="q-btn q-btn--primary q-btn--full" onclick="App.closeMobileNav()">
            ${icon("add", "q-icon--sm")}
            <span>رفع مورد</span>
          </a>` : ""}

          <button type="button" class="q-nav-item" onclick="App.toggleTheme()">
            <span class="q-nav-item__main">
              ${icon(isDark ? "light_mode" : "dark_mode")}
              <span class="q-nav-item__text">${isDark ? "الوضع النهاري" : "الوضع الليلي"}</span>
            </span>
          </button>

          ${
            user
              ? `
                <div class="q-account-row">
                  <a href="#profile" class="q-account-row__info" onclick="App.closeMobileNav()">
                    <span class="q-avatar">${e(utils.userInitials(user.fullName))}</span>
                    <span class="q-account-row__meta">
                      <span class="q-account-row__name">${e(user.fullName)}</span>
                      <span class="q-account-row__role">${e(utils.roleLabel(user.role))}</span>
                    </span>
                  </a>
                  <button
                    type="button"
                    class="q-btn q-btn--icon"
                    title="تسجيل الخروج"
                    aria-label="تسجيل الخروج"
                    onclick="App.logout()"
                  >
                    ${icon("logout", "q-icon--sm")}
                  </button>
                </div>
              `
              : `
                <a href="#auth" class="q-btn q-btn--secondary q-btn--full" onclick="App.closeMobileNav()">
                  ${icon("login", "q-icon--sm")}
                  <span>تسجيل الدخول</span>
                </a>
              `
          }
        </div>
      </div>
    `;
  }

  /** الشريط العلوي الرفيع (52px) */
  function renderTopbar(route, arg) {
    const user = store.getCurrentUser();
    const crumbs = [`<a href="#home">CourseHub</a>`];

    if (route === "subjects") {
      crumbs.push(`<span class="q-breadcrumbs__current">المقررات</span>`);
    } else if (route === "subject") {
      const subject = store.getSubjectById(arg);
      crumbs.push(`<a href="#subjects">المقررات</a>`);
      crumbs.push(`<span class="q-breadcrumbs__current">${e(subject ? (subject.code || subject.name) : "المقرر")}</span>`);
    } else if (route === "resources") {
      crumbs.push(`<span class="q-breadcrumbs__current">الموارد</span>`);
    } else if (route === "saved") {
      crumbs.push(`<span class="q-breadcrumbs__current">المحفوظات</span>`);
    } else if (route === "my-uploads") {
      crumbs.push(`<span class="q-breadcrumbs__current">مساهماتي</span>`);
    } else if (route === "upload") {
      crumbs.push(`<span class="q-breadcrumbs__current">رفع مورد</span>`);
    } else if (route === "profile") {
      crumbs.push(`<span class="q-breadcrumbs__current">حسابي</span>`);
    } else if (route === "admin") {
      crumbs.push(`<span class="q-breadcrumbs__current">الإدارة</span>`);
    } else if (route === "auth") {
      crumbs.push(`<span class="q-breadcrumbs__current">دخول</span>`);
    } else {
      crumbs.push(`<span class="q-breadcrumbs__current">الرئيسية</span>`);
    }

    const breadcrumbHtml = crumbs.join(`<span class="q-breadcrumbs__sep" aria-hidden="true">‹</span>`);

    return `
      <div class="q-topbar__start">
        <button
          type="button"
          class="q-btn q-btn--icon"
          aria-label="تبديل الشريط الجانبي"
          onclick="App.toggleSidebar()"
        >
          ${icon("menu")}
        </button>
        <nav class="q-breadcrumbs" aria-label="المسار التنقلي">
          ${breadcrumbHtml}
        </nav>
      </div>

      <div class="q-topbar__end">
        <button
          type="button"
          class="q-btn q-btn--icon"
          title="بحث سريع (/)"
          aria-label="بحث سريع"
          onclick="App.openCommandPalette()"
        >
          ${icon("search")}
        </button>
        ${
          !user
            ? `<a href="#auth" class="q-btn q-btn--primary q-btn--sm">دخول</a>`
            : ""
        }
      </div>
    `;
  }

  /** العمود الأيسر: لوح المعاينة الفورية */
  function renderPreviewPane() {
    const pane = document.getElementById("preview-pane");
    if (!pane) return;

    const id = store.selectedResourceId.get();
    const resource = id ? store.getResourceById(id) : null;

    if (!resource) {
      pane.hidden = true;
      pane.classList.remove("is-fullscreen");
      pane.innerHTML = "";
      return;
    }

    pane.hidden = false;
    pane.classList.toggle("is-fullscreen", store.previewFullscreen.get());

    const cat = utils.categoryMeta(resource.category);
    const subjectId = resource.subject?.id ?? resource.subjectId;
    const fullSubject = subjectId ? store.getSubjectById(subjectId) : null;
    const code = resource.subject?.code || fullSubject?.code || "";
    const subjectName = resource.subject?.name || fullSubject?.name || "—";
    const yearText = utils.academicYearLabel(resource.academicYear) || "—";
    const isSaved = store.isBookmarked(resource.id);
    const isVoted = store.isUpvoted(resource.id);
    const canDeleteResource = store.isSystemAdmin() || (store.isCohortAdmin() && fullSubject?.specializations?.some((link) => Number(link.level) === Number(store.getCurrentUser()?.suggestedLevel)));
    const isFullscreen = store.previewFullscreen.get();
    const cached = previewCache.get(String(resource.id));
    const isLoading = String(previewLoadingId) === String(resource.id);

    let viewerHtml = "";
    if (cached && cached.isPdf) {
      viewerHtml = `<iframe class="q-preview__iframe" src="${e(cached.url)}#toolbar=1" title="${e(resource.title)}"></iframe>`;
    } else if (cached && cached.isHtml) {
      viewerHtml = `<iframe class="q-preview__iframe" sandbox="allow-scripts" referrerpolicy="no-referrer" srcdoc="${e(cached.html)}" title="${e(resource.title)}"></iframe>`;
    } else if (cached) {
      viewerHtml = `
        <div class="q-preview__placeholder">
          ${icon("description", "q-icon--lg")}
          <div style="font-size: var(--text-label); color: var(--ink-primary); font-weight: 500;">${e(cached.filename || resource.fileName || "ملف")}</div>
          <button type="button" class="q-btn q-btn--primary q-btn--sm" onclick="App.downloadFile('${e(resource.id)}')">تحميل الملف</button>
        </div>
      `;
    } else if (isLoading) {
      viewerHtml = `
        <div class="q-preview__placeholder">
          ${icon("hourglass_top", "q-icon--lg")}
          <div style="font-size: var(--text-label); color: var(--ink-secondary);">جارٍ تحميل المعاينة...</div>
        </div>
      `;
    } else if (previewNeedsAuth) {
      viewerHtml = `
        <div class="q-preview__placeholder">
          ${icon("lock", "q-icon--lg")}
          <div style="font-size: var(--text-label); color: var(--ink-primary); font-weight: 500;">سجّل الدخول لمعاينة وتحميل الملف</div>
          <a href="#auth" class="q-btn q-btn--primary q-btn--sm" onclick="App.closePreview()">تسجيل الدخول</a>
        </div>
      `;
    } else if (previewError) {
      viewerHtml = `
        <div class="q-preview__placeholder">
          ${icon("description", "q-icon--lg")}
          <div style="font-size: var(--text-label); color: var(--ink-secondary);">${e(previewError)}</div>
          <button type="button" class="q-btn q-btn--secondary q-btn--sm" onclick="App.reloadPreview('${e(resource.id)}')">إعادة المحاولة</button>
        </div>
      `;
    } else {
      viewerHtml = `
        <div class="q-preview__placeholder">
          <button type="button" class="q-btn q-btn--secondary q-btn--sm" onclick="App.reloadPreview('${e(resource.id)}')">تحميل المعاينة</button>
        </div>
      `;
    }

    pane.innerHTML = `
      <div class="q-preview__bar">
        <div class="q-preview__bar-group">
          <button type="button" class="q-btn q-btn--icon" title="إغلاق" aria-label="إغلاق" onclick="App.closePreview()">
            ${icon("close")}
          </button>
          <button
            type="button"
            class="q-btn q-btn--icon"
            title="${isFullscreen ? "تصغير" : "ملء الشاشة"}"
            aria-label="${isFullscreen ? "تصغير" : "ملء الشاشة"}"
            onclick="App.togglePreviewFullscreen()"
          >
            ${icon(isFullscreen ? "close_fullscreen" : "open_in_full", "q-icon--sm")}
          </button>
          <button
            type="button"
            class="q-btn q-btn--icon q-bookmark-btn ${isSaved ? "is-saved" : ""}"
            title="${isSaved ? "إزالة من المحفوظات" : "حفظ"}"
            aria-label="${isSaved ? "إزالة من المحفوظات" : "حفظ"}"
            onclick="App.toggleBookmark('${e(resource.id)}')"
          >
            ${icon(isSaved ? "bookmark" : "bookmark_border")}
          </button>
          <button type="button" class="q-btn q-btn--icon" title="فتح في نافذة مستقلة" aria-label="فتح في نافذة مستقلة" onclick="App.openFile('${e(resource.id)}')">
            ${icon("open_in_new", "q-icon--sm")}
          </button>
        </div>

        <button type="button" class="q-btn q-btn--primary q-btn--sm" onclick="App.downloadFile('${e(resource.id)}')">
          ${icon("download", "q-icon--sm")}
          <span>تحميل</span>
        </button>
      </div>

      <div class="q-preview__scroll">
        <div class="q-preview__head">
          <div class="meta-line">
            ${code ? `<a href="#subject/${e(subjectId)}" class="academic-code">${e(code)}</a>` : ""}
            <span class="q-chip q-chip--${e(cat.tone)}">${e(cat.label)}</span>
            <span class="meta-dot">·</span>
            <span class="q-nums">${e(utils.formatFileSize(resource.fileSize))}</span>
          </div>
          <h2 class="q-preview__title">${e(resource.title)}</h2>
        </div>

        <div class="q-preview__viewer">${viewerHtml}</div>

        <div class="q-preview__meta">
          ${resource.description ? `<p class="q-prose" style="font-size: var(--text-ui);">${e(resource.description)}</p>` : ""}

          <div class="q-kv-list">
            <div class="q-kv">
              <span class="q-kv__label">المقرر</span>
              <span class="q-kv__value">${subjectId ? `<a href="#subject/${e(subjectId)}">${e(subjectName)}</a>` : e(subjectName)}</span>
            </div>
            <div class="q-kv">
              <span class="q-kv__label">المساهم</span>
              <span class="q-kv__value">${e(resource.uploader?.fullName || "—")}</span>
            </div>
            <div class="q-kv">
              <span class="q-kv__label">السنة</span>
              <span class="q-kv__value q-nums">${e(yearText)}</span>
            </div>
            <div class="q-kv">
              <span class="q-kv__label">التاريخ</span>
              <span class="q-kv__value q-nums">${e(utils.formatDate(resource.uploadedAt))}</span>
            </div>
          </div>

          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-block-start: 10px; border-block-start: 1px solid var(--outline-subtle);">
            <button
              type="button"
              class="q-upvote ${isVoted ? "is-voted" : ""}"
              onclick="App.toggleUpvote('${e(resource.id)}')"
            >
              <span aria-hidden="true">▲</span>
              <span>${isVoted ? "مفيد · 1" : "مفيد"}</span>
            </button>

            ${
              canDeleteResource
                ? `<button type="button" class="q-btn q-btn--danger q-btn--sm" onclick="App.confirmDelete('resource','${e(resource.id)}',this)">حذف</button>`
                : ""
            }
          </div>
        </div>
      </div>
    `;
  }

  async function ensurePreviewLoaded(id, force = false) {
    const key = String(id);
    if (!force && previewCache.has(key)) {
      previewError = "";
      previewNeedsAuth = false;
      renderPreviewPane();
      return;
    }

    previewLoadingId = key;
    previewError = "";
    previewNeedsAuth = false;
    renderPreviewPane();

    try {
      const { blob, filename, contentType } = await api.downloadResource(id, true);
      if (previewCache.has(key)) {
        try {
          URL.revokeObjectURL(previewCache.get(key).url);
        } catch (_) {}
      }
      const resource = store.getResourceById(id);
      const resolvedName = filename || resource?.fileName || "";
      const ext = utils.fileExtension(resolvedName);
      const mime = String(contentType || blob?.type || "").toLowerCase();
      const isPdf = mime.includes("pdf") || ext === "pdf";
      const isHtml = mime.includes("html") || ext === "html";
      const typedBlob = utils.blobWithMime(blob, resolvedName);
      const htmlText = isHtml ? await typedBlob.text() : "";
      previewCache.set(key, {
        url: isHtml ? "" : URL.createObjectURL(typedBlob),
        filename: resolvedName,
        isPdf,
        isHtml,
        html: htmlText,
      });
    } catch (error) {
      if (error?.status === 401 && !store.getCurrentUser()) {
        previewNeedsAuth = true;
      } else {
        previewError = error?.message || "تعذر تحميل المعاينة.";
      }
    } finally {
      if (String(previewLoadingId) === key) previewLoadingId = null;
      renderPreviewPane();
    }
  }

  function openPreview(id) {
    store.selectedResourceId.set(id);
    previewError = "";
    previewNeedsAuth = false;
    syncShellClasses();
    updateSelectedRowStyles();
    ensurePreviewLoaded(id, false);
  }

  function reloadPreview(id) {
    ensurePreviewLoaded(id, true);
  }

  function closePreview() {
    store.selectedResourceId.set(null);
    store.previewFullscreen.set(false);
    previewError = "";
    previewNeedsAuth = false;
    renderPreviewPane();
    updateSelectedRowStyles();
  }

  function togglePreviewFullscreen() {
    store.previewFullscreen.set(!store.previewFullscreen.get());
    renderPreviewPane();
  }

  function updateSelectedRowStyles() {
    const activeId = store.selectedResourceId.get();
    document.querySelectorAll(".q-resource-row[data-resource-id]").forEach((row) => {
      row.classList.toggle("is-selected", activeId !== null && row.dataset.resourceId === String(activeId));
    });
  }

  /** نافذة البحث السريع */
  function buildCommandItems(query) {
    const q = String(query || "").trim().toLowerCase();
    const state = store.getState();

    const subjects = state.subjects
      .filter((s) => !q || `${s.code || ""} ${s.name || ""}`.toLowerCase().includes(q))
      .slice(0, 6)
      .map((s) => ({
        group: "المقررات",
        kind: "subject",
        id: s.id,
        code: s.code || "",
        title: s.name,
        sub: `${store.countResourcesForSubject(s.id)}`,
        iconName: "menu_book",
      }));

    const resources = state.resources
      .filter((r) =>
        !q ||
        `${r.title || ""} ${r.subject?.code || ""} ${r.subject?.name || ""}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 8)
      .map((r) => {
        const cat = utils.categoryMeta(r.category);
        return {
          group: "الموارد",
          kind: "resource",
          id: r.id,
          code: r.subject?.code || "",
          title: r.title,
          sub: cat.label,
          iconName: cat.icon,
        };
      });

    const actions = [
      { group: "إجراءات", kind: "nav", target: "upload", title: "رفع مورد جديد", sub: "", iconName: "add" },
      { group: "إجراءات", kind: "nav", target: "saved", title: "المحفوظات", sub: "", iconName: "bookmark" },
      { group: "إجراءات", kind: "theme", title: store.getTheme() === "dark" ? "الوضع النهاري" : "الوضع الليلي", sub: "", iconName: store.getTheme() === "dark" ? "light_mode" : "dark_mode" },
    ].filter((a) => !q || a.title.toLowerCase().includes(q));

    return [...subjects, ...resources, ...actions];
  }

  function renderCommandPalette() {
    const overlay = document.getElementById("command-palette");
    if (!overlay) return;

    if (!store.commandPaletteOpen.get()) {
      overlay.hidden = true;
      overlay.innerHTML = "";
      return;
    }

    overlay.hidden = false;
    const items = buildCommandItems(commandQuery);
    if (commandIndex >= items.length) commandIndex = 0;

    let htmlGroups = "";
    let lastGroup = "";
    items.forEach((item, idx) => {
      if (item.group !== lastGroup) {
        htmlGroups += `<div class="q-cmd__group-title">${e(item.group)}</div>`;
        lastGroup = item.group;
      }
      htmlGroups += `
        <button
          type="button"
          class="q-cmd__item ${idx === commandIndex ? "is-active" : ""}"
          onclick="App.runCommandItem(${idx})"
          onmouseenter="App.setCommandIndex(${idx})"
        >
          <span class="q-cmd__item-main">
            ${icon(item.iconName, "q-icon--sm")}
            ${item.code ? `<span class="academic-code">${e(item.code)}</span>` : ""}
            <span class="q-cmd__item-title">${e(item.title)}</span>
          </span>
          ${item.sub ? `<span class="q-cmd__item-sub q-nums">${e(item.sub)}</span>` : ""}
        </button>
      `;
    });

    if (!items.length) {
      htmlGroups = `<div style="padding: 24px; text-align: center; font-size: var(--text-label); color: var(--ink-muted);">لا توجد نتائج</div>`;
    }

    const existingInput = overlay.querySelector("#q-cmd-input");
    if (existingInput) {
      const resultsBox = overlay.querySelector("#q-cmd-results");
      if (resultsBox) resultsBox.innerHTML = htmlGroups;
      return;
    }

    overlay.innerHTML = `
      <div class="q-cmd" role="dialog" aria-modal="true" aria-label="البحث السريع">
        <div class="q-cmd__input-row">
          ${icon("search")}
          <input
            id="q-cmd-input"
            class="q-cmd__input"
            type="search"
            value="${e(commandQuery)}"
            placeholder="ابحث بمقرر أو عنوان..."
            oninput="App.onCommandInput(this.value)"
            onkeydown="App.onCommandKeydown(event)"
          />
          <button type="button" class="q-btn q-btn--icon" aria-label="إغلاق" onclick="App.closeCommandPalette()">
            ${icon("close", "q-icon--sm")}
          </button>
        </div>
        <div id="q-cmd-results" class="q-cmd__results">${htmlGroups}</div>
        <div class="q-cmd__footer">
          <span>الأسهم للتنقل · إدخال للفتح · هروب للإغلاق</span>
        </div>
      </div>
    `;

    const input = overlay.querySelector("#q-cmd-input");
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  function openCommandPalette() {
    commandQuery = "";
    commandIndex = 0;
    store.commandPaletteOpen.set(true);
    renderCommandPalette();
  }

  function closeCommandPalette() {
    store.commandPaletteOpen.set(false);
    renderCommandPalette();
  }

  function onCommandInput(value) {
    commandQuery = value;
    commandIndex = 0;
    renderCommandPalette();
  }

  function setCommandIndex(index) {
    commandIndex = index;
    const overlay = document.getElementById("command-palette");
    if (!overlay) return;
    overlay.querySelectorAll(".q-cmd__item").forEach((el, idx) => {
      el.classList.toggle("is-active", idx === commandIndex);
    });
  }

  function runCommandItem(index) {
    const items = buildCommandItems(commandQuery);
    const item = items[index];
    if (!item) return;
    closeCommandPalette();
    if (item.kind === "subject") location.hash = `subject/${item.id}`;
    else if (item.kind === "resource") openPreview(item.id);
    else if (item.kind === "nav") location.hash = item.target;
    else if (item.kind === "theme") toggleTheme();
  }

  function onCommandKeydown(event) {
    const items = buildCommandItems(commandQuery);
    if (event.key === "Escape") {
      event.preventDefault();
      closeCommandPalette();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (items.length) setCommandIndex((commandIndex + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (items.length) setCommandIndex((commandIndex - 1 + items.length) % items.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      runCommandItem(commandIndex);
    }
  }

  function syncShellClasses() {
    const shell = document.getElementById("shell");
    const backdrop = document.getElementById("mobile-backdrop");
    if (!shell) return;
    shell.classList.toggle("is-sidebar-collapsed", store.sidebarCollapsed.get());
    shell.classList.toggle("is-mobile-nav-open", store.mobileNavOpen.get());
    if (backdrop) backdrop.hidden = !store.mobileNavOpen.get();
  }

  function toggleSidebar() {
    const isMobile = typeof window !== "undefined" && window.innerWidth <= 900;
    if (isMobile) store.mobileNavOpen.set(!store.mobileNavOpen.get());
    else store.sidebarCollapsed.set(!store.sidebarCollapsed.get());
    syncShellClasses();
  }

  function closeMobileNav() {
    if (!store.mobileNavOpen.get()) return;
    store.mobileNavOpen.set(false);
    syncShellClasses();
  }

  function toggleTheme() {
    const next = store.toggleTheme();
    utils.toast(next === "dark" ? "الوضع الليلي" : "الوضع النهاري", "info");
    utils.refresh();
  }

  function toggleBookmark(id) {
    const saved = store.toggleBookmark(id);
    utils.toast(saved ? "تم الحفظ" : "تمت الإزالة", "ok");
    utils.refresh();
    renderPreviewPane();
  }

  function toggleUpvote(id) {
    store.toggleUpvote(id);
    utils.refresh();
    renderPreviewPane();
  }

  function togglePinSubject(id) {
    const pinned = store.togglePinnedSubject(id);
    utils.toast(pinned ? "تم التثبيت" : "تم إلغاء التثبيت", "ok");
    utils.refresh();
  }

  /* ---------- القوائم المنسدلة المخصّصة (Custom QADS Dropdowns) ---------- */
  let dropdownGlobalsBound = false;

  function closeAllDropdowns(except = null) {
    document.querySelectorAll(".q-dd.is-open").forEach((dd) => {
      if (dd === except) return;
      dd.classList.remove("is-open", "is-above", "is-align-end");
      const menu = dd.querySelector(".q-dd__menu");
      const trigger = dd.querySelector(".q-dd__trigger");
      if (menu) menu.hidden = true;
      if (trigger) trigger.setAttribute("aria-expanded", "false");
    });
  }

  function bindDropdownGlobals() {
    if (dropdownGlobalsBound) return;
    dropdownGlobalsBound = true;
    document.addEventListener("click", (event) => {
      if (!event.target?.closest?.(".q-dd")) {
        closeAllDropdowns();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        const openDd = document.querySelector(".q-dd.is-open");
        if (openDd) {
          closeAllDropdowns();
          openDd.querySelector(".q-dd__trigger")?.focus();
        }
      }
    });
  }

  function syncDropdownWrapper(wrapper) {
    const select = wrapper.querySelector("select.q-select");
    const trigger = wrapper.querySelector(".q-dd__trigger");
    const valueEl = wrapper.querySelector(".q-dd__value");
    const listEl = wrapper.querySelector(".q-dd__list");
    const searchInput = wrapper.querySelector(".q-dd__search");
    if (!select || !trigger || !valueEl || !listEl) return;

    const options = Array.from(select.options || []);
    const selectedOpt = options[select.selectedIndex] || options[0] || null;
    const isPlaceholder = !selectedOpt || selectedOpt.disabled || selectedOpt.value === "";

    valueEl.textContent = selectedOpt ? selectedOpt.textContent : "اختر...";
    valueEl.classList.toggle("is-placeholder", isPlaceholder);
    trigger.disabled = Boolean(select.disabled);

    const isCompact = wrapper.classList.contains("q-dd--compact");
    const isFilterSelect = isCompact && select.getAttribute("aria-label") !== "الترتيب";
    const hasActiveFilter = isFilterSelect && selectedOpt && selectedOpt.value !== "all" && selectedOpt.value !== "";
    wrapper.classList.toggle("has-active-filter", Boolean(hasActiveFilter));

    const query = String(searchInput?.value || "").trim().toLowerCase();
    const visibleOptions = options.filter((opt) => {
      if (opt.disabled) return false;
      if (!query) return true;
      return String(opt.textContent || "").toLowerCase().includes(query);
    });

    if (!visibleOptions.length) {
      listEl.innerHTML = `<div class="q-dd__empty">لا توجد نتائج</div>`;
      return;
    }

    listEl.innerHTML = visibleOptions
      .map((opt) => {
        const isSelected = String(opt.value) === String(select.value) && !selectedOpt?.disabled;
        return `
          <button
            type="button"
            role="option"
            aria-selected="${isSelected ? "true" : "false"}"
            class="q-dd__opt ${isSelected ? "is-selected" : ""}"
            data-val="${e(opt.value)}"
          >
            <span class="q-dd__opt-text">${e(opt.textContent)}</span>
            ${isSelected ? icon("check", "q-icon--sm") : ""}
          </button>
        `;
      })
      .join("");
  }

  function positionDropdownMenu(wrapper, menu) {
    wrapper.classList.remove("is-above", "is-align-end");
    if (typeof window === "undefined" || !wrapper.getBoundingClientRect) return;
    const triggerRect = wrapper.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const spaceBelow = window.innerHeight - triggerRect.bottom;
    if (spaceBelow < Math.min(menuRect.height + 12, 260) && triggerRect.top > spaceBelow) {
      wrapper.classList.add("is-above");
    }
    if (menuRect.left < 8 || menuRect.right > window.innerWidth - 8) {
      wrapper.classList.add("is-align-end");
    }
  }

  function enhanceDropdowns(root = document) {
    if (!root || typeof root.querySelectorAll !== "function") return;
    bindDropdownGlobals();

    const selects = root.querySelectorAll("select.q-select");
    selects.forEach((select) => {
      const existing = select.closest?.(".q-dd");
      if (existing) {
        // Refresh searchable box visibility & options if options changed dynamically
        const enabledCount = Array.from(select.options || []).filter((o) => !o.disabled).length;
        const searchWrap = existing.querySelector(".q-dd__search-wrap");
        if (searchWrap) searchWrap.hidden = enabledCount <= 7;
        syncDropdownWrapper(existing);
        return;
      }

      const isCompact = select.classList.contains("q-select--compact");
      const wrapper = document.createElement("div");
      wrapper.className = `q-dd ${isCompact ? "q-dd--compact" : ""}`.trim();

      if (select.parentNode) {
        select.parentNode.insertBefore(wrapper, select);
      }
      select.classList.add("q-dd__native");
      select.tabIndex = -1;
      wrapper.appendChild(select);

      const enabledCount = Array.from(select.options || []).filter((o) => !o.disabled).length;
      const ariaLabel = select.getAttribute("aria-label") || "";

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "q-dd__trigger";
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-expanded", "false");
      if (ariaLabel) trigger.setAttribute("aria-label", ariaLabel);
      trigger.innerHTML = `<span class="q-dd__value"></span><span class="q-dd__chevron">${icon("expand_more", "q-icon--sm")}</span>`;

      const menu = document.createElement("div");
      menu.className = "q-dd__menu";
      menu.setAttribute("role", "listbox");
      menu.hidden = true;
      menu.innerHTML = `
        <div class="q-dd__search-wrap" ${enabledCount <= 7 ? "hidden" : ""}>
          <span class="q-dd__search-icon">${icon("search", "q-icon--sm")}</span>
          <input type="search" class="q-dd__search" placeholder="ابحث..." autocomplete="off" />
        </div>
        <div class="q-dd__list"></div>
      `;

      wrapper.appendChild(trigger);
      wrapper.appendChild(menu);

      const searchInput = menu.querySelector(".q-dd__search");
      const listEl = menu.querySelector(".q-dd__list");

      const selectOption = (value) => {
        select.value = value;
        closeAllDropdowns();
        syncDropdownWrapper(wrapper);
        select.dispatchEvent(new Event("change", { bubbles: true }));
        trigger.focus();
      };

      const openMenu = () => {
        if (select.disabled) return;
        closeAllDropdowns(wrapper);
        if (searchInput) searchInput.value = "";
        syncDropdownWrapper(wrapper);
        wrapper.classList.add("is-open");
        menu.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
        positionDropdownMenu(wrapper, menu);
        const searchWrap = menu.querySelector(".q-dd__search-wrap");
        if (searchInput && searchWrap && !searchWrap.hidden) {
          searchInput.focus();
        }
      };

      trigger.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (wrapper.classList.contains("is-open")) closeAllDropdowns();
        else openMenu();
      });

      trigger.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openMenu();
        }
      });

      if (searchInput) {
        searchInput.addEventListener("input", () => syncDropdownWrapper(wrapper));
        searchInput.addEventListener("keydown", (event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            const first = listEl.querySelector(".q-dd__opt");
            if (first) selectOption(first.dataset.val);
          }
        });
      }

      listEl.addEventListener("click", (event) => {
        const btn = event.target?.closest?.(".q-dd__opt");
        if (!btn) return;
        event.preventDefault();
        event.stopPropagation();
        selectOption(btn.dataset.val);
      });

      syncDropdownWrapper(wrapper);
    });
  }

  function syncDropdowns(root = document) {
    if (!root || typeof root.querySelectorAll !== "function") return;
    root.querySelectorAll(".q-dd").forEach(syncDropdownWrapper);
  }

  return {
    field,
    optionsHtml,
    emptyState,
    renderResourceRow,
    renderSidebar,
    renderTopbar,
    renderPreviewPane,
    renderCommandPalette,
    syncShellClasses,
    enhanceDropdowns,
    syncDropdowns,
    openPreview,
    reloadPreview,
    closePreview,
    actions: {
      openPreview,
      reloadPreview,
      closePreview,
      togglePreviewFullscreen,
      openCommandPalette,
      closeCommandPalette,
      onCommandInput,
      onCommandKeydown,
      setCommandIndex,
      runCommandItem,
      toggleSidebar,
      closeMobileNav,
      toggleTheme,
      toggleBookmark,
      toggleUpvote,
      togglePinSubject,
    },
  };
})();
