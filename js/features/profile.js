/**
 * Feature: Profile
 * Student profile styled after the supplied O6U profile reference.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.profile = (() => {
  const store = window.CourseHub.store;
  const { escapeHtml: e, icon } = window.CourseHub.utils;

  function item(symbol, label, value, direction = "") {
    return `
      <div class="profile-item">
        <span class="profile-icon">${icon(symbol)}</span>
        <div class="profile-copy">
          <div class="profile-label">${label}</div>
          <div class="profile-value" ${direction ? `dir="${direction}"` : ""}>${value}</div>
        </div>
      </div>`;
  }

  function render() {
    const user = store.getCurrentUser();
    if (!user) {
      return `<div class="card">سجّل الدخول لعرض ملفك الشخصي. <a href="#auth" class="text-p underline">تسجيل الدخول</a></div>`;
    }

    const specialization = store.getSpecializationById(user.specialization?.id);
    const uploaded = store.getState().resources.filter(
      (resource) => String(resource.uploader?.id) === String(user.id)
    );
    const level = user.suggestedLevel ? `Year ${e(user.suggestedLevel)}` : "—";

    return `
      <section class="profile-page" dir="rtl">
        <header class="profile-banner">
          <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" class="profile-university-logo">
          <div class="profile-banner-copy">
            <h1>ملفي الشخصي</h1>
            <p>جامعة 6 أكتوبر · O6U</p>
          </div>
          <div class="profile-avatar" aria-hidden="true">${icon("school")}</div>
        </header>

        <div class="profile-card card">
          <div class="profile-row">
            ${item("person", "الاسم", e(user.fullName))}
            ${item("mail", "البريد الإلكتروني", e(user.email), "ltr")}
          </div>
          <div class="profile-row">
            ${item("code", "التخصص", e(specialization?.name || user.specialization?.name || "—"))}
            ${item("badge", "الرقم الجامعي", e(user.studentCode || "—"), "ltr")}
          </div>
          <div class="profile-row">
            ${item("calendar_month", "المستوى المقترح", level, "ltr")}
            ${item("school", "عدد الملفات التي رفعتها", String(uploaded.length), "ltr")}
          </div>
        </div>

        <footer class="profile-footer"><span class="material-symbols-rounded" aria-hidden="true">school</span><b>O6U</b></footer>
      </section>
    `;
  }

  return { render, actions: {} };
})();
