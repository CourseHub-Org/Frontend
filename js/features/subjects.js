/**
 * Feature: Subjects — Clean Course List & Course Hub
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.subjects = (() => {
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const config = window.CourseHub.config;
  const { escapeHtml: e, icon } = utils;

  function renderSubjectRow(subject) {
    const count = store.countResourcesForSubject(subject.id);
    const pinned = store.isPinnedSubject(subject.id);

    return `
      <div class="q-course-row">
        <a href="#subject/${e(subject.id)}" class="q-course-row__main">
          <div class="q-course-row__top">
            <span class="academic-code">${e(subject.code || "مقرر")}</span>
            <span class="q-resource-row__title">${e(subject.name)}</span>
            ${subject.isActive === false ? `<span class="q-chip q-chip--err">غير نشط</span>` : ""}
          </div>
          <div class="meta-line">
            <span>${e(store.subjectYear(subject))}</span>
            <span class="meta-dot">·</span>
            <span>${e(store.subjectTerm(subject))}</span>
            <span class="meta-dot">·</span>
            <span class="q-nums">${count} مورد</span>
          </div>
        </a>

        <button
          type="button"
          class="q-btn q-btn--icon ${pinned ? "q-bookmark-btn is-saved" : ""}"
          title="${pinned ? "إلغاء التثبيت" : "تثبيت"}"
          aria-label="${pinned ? "إلغاء التثبيت" : "تثبيت"}"
          onclick="App.togglePinSubject('${e(subject.id)}')"
        >
          ${icon("push_pin", "q-icon--sm")}
        </button>
      </div>
    `;
  }

  function renderSubjectsListHtml(list) {
    if (!list.length) {
      return ui.emptyState({
        iconName: "menu_book",
        title: "لا توجد مقررات مطابقة",
      });
    }
    return `<div class="q-list q-list--framed">${list.map(renderSubjectRow).join("")}</div>`;
  }

  function render() {
    const state = store.getState();
    const canUpload = store.canUpload();
    const list = store.getFilteredSubjects();
    const activeDept = store.subjectFilters.dept;

    const deptPills = [
      { value: "all", label: "الكل" },
      ...state.specializations.map((sp) => ({ value: String(sp.id), label: sp.name })),
      ...(store.isAdmin() ? [{ value: "rem", label: "غير النشطة" }] : []),
    ];

    return `
      <div>
        <div class="q-page-head">
          <div class="q-page-head__title-row">
            <h1 class="q-page-head__title">المقررات</h1>
            <span id="subjects-count" class="q-page-head__count">${list.length}</span>
          </div>
          ${canUpload ? `<a href="#upload" class="q-btn q-btn--primary">
            ${icon("add", "q-icon--sm")}
            <span>رفع مورد</span>
          </a>` : ""}
        </div>

        <div class="q-filter-bar">
          <div class="q-search-input">
            <span class="q-search-input__icon">${icon("search", "q-icon--sm")}</span>
            <input
              type="search"
              class="q-input"
              value="${e(store.subjectFilters.query)}"
              placeholder="ابحث بمقرر أو رمز..."
              oninput="App.setSubjectQuery(this.value)"
            />
          </div>
        </div>

        <div class="q-filter-pills">
          ${deptPills
            .map(
              (p) => `
                <button
                  type="button"
                  class="q-pill ${String(activeDept) === String(p.value) ? "is-active" : ""}"
                  onclick="App.setSubjectDept('${e(p.value)}')"
                >
                  ${e(p.label)}
                </button>
              `
            )
            .join("")}
        </div>

        <div id="subjects-list">${renderSubjectsListHtml(list)}</div>
      </div>
    `;
  }

  function renderDetail(subjectId) {
    const subject = store.getSubjectById(subjectId);
    if (!subject) {
      return ui.emptyState({
        iconName: "menu_book",
        title: "المقرر غير موجود",
        actionHtml: `<a href="#subjects" class="q-btn q-btn--primary q-btn--sm">المقررات</a>`,
      });
    }

    const allResources = store
      .getState()
      .resources.filter((r) => String(r.subject?.id ?? r.subjectId) === String(subject.id));

    const activeTab = store.subjectDetailTab.get();
    const activeSort = store.subjectDetailSort.get();
    const visible = store.sortResources(
      activeTab === "all"
        ? allResources
        : allResources.filter((r) => String(r.category) === String(activeTab)),
      activeSort
    );

    const pinned = store.isPinnedSubject(subject.id);

    const tabs = [
      { value: "all", label: "الكل", count: allResources.length },
      ...config.CATEGORIES.map((c) => ({
        value: c.value,
        label: c.pluralLabel,
        count: allResources.filter((r) => r.category === c.value).length,
      })),
    ];

    return `
      <div>
        <div class="q-page-head">
          <div>
            <div class="q-page-head__title-row">
              <span class="academic-code">${e(subject.code || "مقرر")}</span>
              <h1 class="q-page-head__title">${e(subject.name)}</h1>
            </div>
            <div class="meta-line" style="margin-block-start: 6px;">
              <span>${e(store.subjectYear(subject))}</span>
              <span class="meta-dot">·</span>
              <span>${e(store.subjectTerm(subject))}</span>
              <span class="meta-dot">·</span>
              <span class="q-nums">${allResources.length} مورد</span>
            </div>
          </div>

          <div class="q-page-head__actions">
            <button type="button" class="q-btn q-btn--secondary" onclick="App.togglePinSubject('${e(subject.id)}')">
              ${icon("push_pin", "q-icon--sm")}
              <span>${pinned ? "مثبّت" : "تثبيت"}</span>
            </button>
            ${canUpload ? `<a href="#upload/${e(subject.id)}" class="q-btn q-btn--primary">
              ${icon("add", "q-icon--sm")}
              <span>رفع ملف</span>
            </a>` : ""}
          </div>
        </div>

        <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; border-block-end: 1px solid var(--outline-subtle); margin-block-end: 16px;">
          <div class="q-tabs" role="tablist" style="border-block-end: 0; margin-block-end: 0;">
            ${tabs
              .map(
                (t) => `
                  <button
                    type="button"
                    role="tab"
                    aria-selected="${activeTab === t.value ? "true" : "false"}"
                    class="q-tab ${activeTab === t.value ? "is-active" : ""}"
                    onclick="App.setSubjectDetailTab('${e(t.value)}')"
                  >
                    <span>${e(t.label)}</span>
                    <span class="q-tab__count">${t.count}</span>
                  </button>
                `
              )
              .join("")}
          </div>

          <select
            class="q-select q-select--compact"
            style="margin-block-end: 6px;"
            aria-label="الترتيب"
            onchange="App.setSubjectDetailSort(this.value)"
          >
            ${ui.optionsHtml(
              [
                ["newest", "الأحدث"],
                ["helpful", "الأكثر فائدة"],
                ["oldest", "الأقدم"],
              ],
              activeSort
            )}
          </select>
        </div>

        ${
          visible.length
            ? `<div class="q-list q-list--framed">${visible.map((r) => ui.renderResourceRow(r, { hideSubject: true })).join("")}</div>`
            : ui.emptyState({
                iconName: "folder_open",
                title: "لا توجد موارد هنا بعد",
                actionHtml: canUpload ? `<a href="#upload/${e(subject.id)}" class="q-btn q-btn--primary q-btn--sm">كن أول من يرفع ملفاً</a>` : "",
              })
        }
      </div>
    `;
  }

  function setSubjectDept(dept) {
    store.subjectFilters.dept = dept;
    utils.refresh();
  }

  function setSubjectQuery(query) {
    store.subjectFilters.query = query;
    const list = store.getFilteredSubjects();
    const container = document.getElementById("subjects-list");
    const countEl = document.getElementById("subjects-count");
    if (container) container.innerHTML = renderSubjectsListHtml(list);
    if (countEl) countEl.textContent = String(list.length);
  }

  function setSubjectDetailTab(tab) {
    store.subjectDetailTab.set(tab);
    utils.refresh();
  }

  function setSubjectDetailSort(sort) {
    store.subjectDetailSort.set(sort);
    utils.refresh();
  }

  return {
    render,
    renderDetail,
    actions: {
      setSubjectDept,
      setSubjectQuery,
      setSubjectDetailTab,
      setSubjectDetailSort,
    },
  };
})();
