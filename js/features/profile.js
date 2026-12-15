/**
 * Feature: Profile — Calm Arabic Account Overview
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.profile = (() => {
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const { escapeHtml: e, icon } = utils;

  function render() {
    const user = store.getCurrentUser();
    if (!user) {
      return ui.emptyState({
        iconName: "person_outline",
        title: "لم تسجل الدخول بعد",
        desc: "سجّل الدخول لعرض بياناتك الأكاديمية ومساهماتك في المكتبة.",
        actionHtml: `<a href="#auth" class="q-btn q-btn--primary q-btn--sm">تسجيل الدخول</a>`,
      });
    }

    const specialization = store.getSpecializationById(user.specialization?.id);
    const uploaded = store.getMyUploadedResources();
    const saved = store.getBookmarkedResources();

    return `
      <div class="q-content__inner--narrow">
        <div class="q-page-head">
          <div style="display: flex; align-items: center; gap: 12px;">
            <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" class="q-brand__logo" style="inline-size: 42px; block-size: 42px;" />
            <div>
              <h1 class="q-page-head__title">${e(user.fullName)}</h1>
              <p class="meta-line" style="margin-block-start: 2px;">
                <span>${e(utils.roleLabel(user.role))}</span>
                <span class="meta-dot">·</span>
                <span>${e(specialization?.name || user.specialization?.name || "—")}</span>
              </p>
            </div>
          </div>

          <div class="q-page-head__actions">
            <button type="button" class="q-btn q-btn--secondary" onclick="App.logout()">
              ${icon("logout", "q-icon--sm")}
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>

        <div class="q-panel" style="margin-block-end: 24px;">
          <div class="q-kv-list">
            <div class="q-kv">
              <span class="q-kv__label">الاسم الكامل</span>
              <span class="q-kv__value">${e(user.fullName)}</span>
            </div>
            <div class="q-kv">
              <span class="q-kv__label">البريد الإلكتروني</span>
              <span class="q-kv__value">${e(user.email)}</span>
            </div>
            <div class="q-kv">
              <span class="q-kv__label">الرقم الجامعي</span>
              <span class="q-kv__value q-nums">${e(user.studentCode || "—")}</span>
            </div>
            <div class="q-kv">
              <span class="q-kv__label">الصفة</span>
              <span class="q-kv__value">${e(utils.roleLabel(user.role))}</span>
            </div>
            <div class="q-kv">
              <span class="q-kv__label">التخصص</span>
              <span class="q-kv__value">${e(specialization?.name || user.specialization?.name || "—")}</span>
            </div>
            <div class="q-kv">
              <span class="q-kv__label">سنة القبول</span>
              <span class="q-kv__value q-nums">${e(user.enrollmentYear || "—")}</span>
            </div>
            ${
              user.suggestedLevel
                ? `
                  <div class="q-kv">
                    <span class="q-kv__label">المستوى المقترح</span>
                    <span class="q-kv__value q-nums">${e(utils.levelLabel(user.suggestedLevel))}</span>
                  </div>
                `
                : ""
            }
            <div class="q-kv">
              <span class="q-kv__label">المساهمات والمحفوظات</span>
              <span class="q-kv__value q-nums">${uploaded.length} مرفوع · ${saved.length} محفوظ</span>
            </div>
          </div>
        </div>

        <section>
          <div class="q-section-head">
            <h2 class="q-section-head__title">أحدث مساهماتك</h2>
            <a href="#upload" class="q-section-head__link">
              ${icon("add", "q-icon--sm")}
              <span>رفع مورد جديد</span>
            </a>
          </div>
          ${
            uploaded.length
              ? `<div class="q-list q-list--framed">${uploaded.slice(0, 6).map((r) => ui.renderResourceRow(r)).join("")}</div>`
              : ui.emptyState({
                  iconName: "history_edu",
                  title: "لا توجد مساهمات بعد",
                  desc: "شارك ملخصاتك أو اختباراتك السابقة مع زملائك.",
                  actionHtml: `<a href="#upload" class="q-btn q-btn--primary q-btn--sm">رفع مورد جديد</a>`,
                })
          }
        </section>
      </div>
    `;
  }

  return { render, actions: {} };
})();
