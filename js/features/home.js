/**
 * Feature: Home — Public courses & latest resources
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.home = (() => {
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const { escapeHtml: e, icon } = utils;

  function renderCourseCard(subject) {
    const count = store.countResourcesForSubject(subject.id);
    const pinned = store.isPinnedSubject(subject.id);

    return `
      <div class="q-course-card">
        <div class="q-course-card__top">
          <a href="#subject/${e(subject.id)}" class="academic-code">${e(subject.code || "مقرر")}</a>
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
        <a href="#subject/${e(subject.id)}" class="q-course-card__title">${e(subject.name)}</a>
        <div class="meta-line">
          <span>${e(store.subjectYear(subject))}</span>
          <span class="meta-dot">·</span>
          <span class="q-nums">${count} مورد</span>
        </div>
      </div>
    `;
  }

  function render() {
    const state = store.getState();
    const user = store.getCurrentUser();
    const pinned = store.getPinnedSubjects();
    const featuredCourses = (pinned.length ? pinned : state.subjects).slice(0, 4);
    const recentResources = store.sortResources(state.resources, "newest").slice(0, 6);

    return `
      <div>
        <div class="q-page-head">
          <h1 class="q-page-head__title">${user ? `مرحباً، ${e(user.fullName)}` : "الرئيسية"}</h1>
          <div class="q-page-head__actions">
            <a href="#upload" class="q-btn q-btn--primary">
              ${icon("add", "q-icon--sm")}
              <span>رفع مورد</span>
            </a>
          </div>
        </div>

        <section style="margin-block-end: 28px;">
          <div class="q-section-head">
            <h2 class="q-section-head__title">${pinned.length ? "المقررات المثبتة" : "المقررات"}</h2>
            <a href="#subjects" class="q-section-head__link">
              <span>الكل</span>
              ${icon("chevron_left", "q-icon--sm")}
            </a>
          </div>

          ${
            featuredCourses.length
              ? `<div class="q-course-grid">${featuredCourses.map(renderCourseCard).join("")}</div>`
              : ui.emptyState({
                  iconName: "menu_book",
                  title: "لا توجد مقررات بعد",
                })
          }
        </section>

        <section>
          <div class="q-section-head">
            <h2 class="q-section-head__title">أحدث الموارد</h2>
            <a href="#resources" class="q-section-head__link">
              <span>الكل</span>
              ${icon("chevron_left", "q-icon--sm")}
            </a>
          </div>

          ${
            recentResources.length
              ? `<div class="q-list q-list--framed">${recentResources.map((r) => ui.renderResourceRow(r)).join("")}</div>`
              : ui.emptyState({
                  iconName: "folder_open",
                  title: "لا توجد موارد بعد",
                  actionHtml: `<a href="#upload" class="q-btn q-btn--primary q-btn--sm">رفع مورد جديد</a>`,
                })
          }
        </section>
      </div>
    `;
  }

  return { render, actions: {} };
})();
