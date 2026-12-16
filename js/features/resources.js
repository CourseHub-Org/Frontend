/**
 * Feature: Resources — Public Resource Directory, Saved (المحفوظات), & My Uploads (مساهماتي)
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.resources = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const config = window.CourseHub.config;
  const data = window.CourseHub.data;
  const { escapeHtml: e, icon } = utils;
  let searchTimer = null;
  let searchSequence = 0;

  function renderResourcesListHtml(list) {
    if (!list.length) {
      return ui.emptyState({
        iconName: "folder_open",
        title: "لا توجد موارد مطابقة",
        actionHtml: `
          <div style="display: flex; gap: 8px; justify-content: center;">
            <button type="button" class="q-btn q-btn--secondary q-btn--sm" onclick="App.clearResourceFilters()">مسح التصفية</button>
            ${store.canUpload() ? `<a href="#upload" class="q-btn q-btn--primary q-btn--sm">رفع ملف</a>` : ""}
          </div>
        `,
      });
    }

    return `<div class="q-list q-list--framed">${list.map((r) => ui.renderResourceRow(r)).join("")}</div>`;
  }

  function render() {
    const state = store.getState();
    const f = store.resourceFilters;
    const list = store.getFilteredResources();

    const tabs = [
      { value: "all", label: "الكل" },
      ...config.CATEGORIES.map((c) => ({ value: c.value, label: c.pluralLabel })),
    ];

    const hasActiveFilters =
      f.dept !== "all" ||
      f.year !== "all" ||
      f.term !== "all" ||
      f.subjectId !== "all" ||
      f.category !== "all" ||
      Boolean(f.query.trim());

    return `
      <div>
        <div class="q-page-head">
          <div class="q-page-head__title-row">
            <h1 class="q-page-head__title">الموارد</h1>
            <span id="resources-count" class="q-page-head__count">${list.length}</span>
          </div>
          ${store.canUpload() ? `<a href="#upload" class="q-btn q-btn--primary">
            ${icon("add", "q-icon--sm")}
            <span>رفع مورد</span>
          </a>` : ""}
        </div>

        <div class="q-tabs" role="tablist">
          ${tabs
            .map(
              (t) => `
                <button
                  type="button"
                  role="tab"
                  aria-selected="${f.category === t.value ? "true" : "false"}"
                  class="q-tab ${f.category === t.value ? "is-active" : ""}"
                  onclick="App.setResourceFilter('category','${e(t.value)}')"
                >
                  ${e(t.label)}
                </button>
              `
            )
            .join("")}
        </div>

        <div class="q-filter-bar">
          <div class="q-search-input">
            <span class="q-search-input__icon">${icon("search", "q-icon--sm")}</span>
            <input
              type="search"
              class="q-input"
              value="${e(f.query)}"
              placeholder="ابحث بمقرر أو عنوان..."
              oninput="App.setResourceQuery(this.value)"
            />
          </div>

          <select class="q-select q-select--compact" aria-label="المقرر" onchange="App.setResourceFilter('subjectId',this.value)">
            ${ui.optionsHtml(
              [
                ["all", "كل المقررات"],
                ...state.subjects.map((s) => [s.id, `${s.code ? s.code + " · " : ""}${s.name}`]),
              ],
              f.subjectId
            )}
          </select>

          <select class="q-select q-select--compact" aria-label="التخصص" onchange="App.setResourceFilter('dept',this.value)">
            ${ui.optionsHtml([["all", "التخصص"], ...state.specializations.map((sp) => [sp.id, sp.name])], f.dept)}
          </select>

          <select class="q-select q-select--compact" aria-label="المستوى" onchange="App.setResourceFilter('year',this.value)">
            ${ui.optionsHtml([["all", "المستوى"], ...config.YEARS], f.year)}
          </select>

          <select class="q-select q-select--compact" aria-label="الترتيب" onchange="App.setResourceFilter('sort',this.value)">
            ${ui.optionsHtml(
              [
                ["newest", "الأحدث"],
                ["helpful", "الأكثر فائدة"],
                ["oldest", "الأقدم"],
              ],
              f.sort
            )}
          </select>

          ${
            hasActiveFilters
              ? `<button type="button" class="q-btn q-btn--ghost q-btn--sm" onclick="App.clearResourceFilters()">مسح</button>`
              : ""
          }
        </div>

        <div id="resources-list">${renderResourcesListHtml(list)}</div>
      </div>
    `;
  }

  function renderSaved() {
    const saved = store.sortResources(store.getBookmarkedResources(), "newest");

    return `
      <div>
        <div class="q-page-head">
          <div class="q-page-head__title-row">
            <h1 class="q-page-head__title">المحفوظات</h1>
            <span class="q-page-head__count">${saved.length}</span>
          </div>
        </div>

        ${
          saved.length
            ? `<div class="q-list q-list--framed">${saved.map((r) => ui.renderResourceRow(r)).join("")}</div>`
            : ui.emptyState({
                iconName: "bookmark_border",
                title: "لا توجد محفوظات بعد",
                actionHtml: `<a href="#resources" class="q-btn q-btn--secondary q-btn--sm">تصفح الموارد</a>`,
              })
        }
      </div>
    `;
  }

  function renderMyUploads() {
    const user = store.getCurrentUser();
    if (!user) {
      return ui.emptyState({
        iconName: "lock",
        title: "سجّل الدخول لعرض مساهماتك",
        actionHtml: `<a href="#auth" class="q-btn q-btn--primary q-btn--sm">دخول</a>`,
      });
    }

    const mine = store.sortResources(store.getMyUploadedResources(), "newest");

    return `
      <div>
        <div class="q-page-head">
          <div class="q-page-head__title-row">
            <h1 class="q-page-head__title">مساهماتي</h1>
            <span class="q-page-head__count">${mine.length}</span>
          </div>
          <a href="#upload" class="q-btn q-btn--primary">
            ${icon("add", "q-icon--sm")}
            <span>رفع مورد</span>
          </a>
        </div>

        ${
          mine.length
            ? `<div class="q-list q-list--framed">${mine.map((r) => ui.renderResourceRow(r)).join("")}</div>`
            : ui.emptyState({
                iconName: "history_edu",
                title: "لم ترفع موارد بعد",
                actionHtml: `<a href="#upload" class="q-btn q-btn--primary q-btn--sm">رفع مورد</a>`,
              })
        }
      </div>
    `;
  }

  function setResourceFilter(key, value) {
    store.resourceFilters[key] = value;
    if (["query", "subjectId", "category"].includes(key)) {
      scheduleLiveSearch(key === "query" ? 300 : 0);
      return;
    }
    utils.refresh();
  }

  function setResourceQuery(query) {
    store.resourceFilters.query = query;
    scheduleLiveSearch(300);
  }

  function scheduleLiveSearch(delay) {
    if (searchTimer) clearTimeout(searchTimer);
    const requestId = ++searchSequence;
    searchTimer = setTimeout(async () => {
      const filters = store.resourceFilters;
      try {
        let resources;
        if (!filters.query.trim() && filters.subjectId === "all" && filters.category === "all") {
          resources = await data.loadResources();
        } else {
          const result = await api.searchResources({
            query: filters.query,
            subjectId: filters.subjectId === "all" ? undefined : filters.subjectId,
            category: filters.category === "all" ? undefined : filters.category,
            page: 1,
            pageSize: 50,
            order: "desc",
          });
          resources = Array.isArray(result) ? result : result?.items || [];
          if (requestId !== searchSequence) return;
          store.patchState({ resources });
        }
        if (requestId !== searchSequence) return;
        const filtered = store.getFilteredResources();
        const container = document.getElementById("resources-list");
        const countEl = document.getElementById("resources-count");
        if (container) container.innerHTML = renderResourcesListHtml(filtered);
        if (countEl) countEl.textContent = String(filtered.length);
      } catch (error) {
        if (requestId === searchSequence) utils.toast(error?.message || "تعذر البحث في الموارد", "err");
      }
    }, delay);
  }

  async function clearResourceFilters() {
    if (searchTimer) clearTimeout(searchTimer);
    searchSequence += 1;
    store.resetResourceFilters();
    utils.refresh();
    try {
      await data.loadResources();
      utils.refresh();
    } catch (error) {
      utils.toast(error?.message || "تعذر تحميل الملفات", "err");
    }
  }

  async function openFile(id) {
    try {
      const resource = store.getResourceById(id);
      const { blob, filename } = await api.downloadResource(id, true);
      const resolvedName = filename || resource?.fileName || "مستند-دراسي.pdf";
      if (utils.fileExtension(resolvedName) === "html") {
        ui.openPreview(id);
        return;
      }
      utils.downloadBlob(blob, resolvedName, true);
    } catch (error) {
      utils.toast(error.message || "تعذر فتح المستند", "err");
    }
  }

  async function downloadFile(id) {
    try {
      const { blob, filename } = await api.downloadResource(id, false);
      const resource = store.getResourceById(id);
      utils.downloadBlob(blob, filename || resource?.fileName || "مستند-دراسي.pdf", false);
      utils.toast("بدأ التحميل", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر التحميل", "err");
    }
  }

  return {
    render,
    renderSaved,
    renderMyUploads,
    actions: {
      setResourceFilter,
      setResourceQuery,
      clearResourceFilters,
      openFile,
      downloadFile,
    },
  };
})();
