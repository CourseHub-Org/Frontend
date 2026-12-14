/**
 * Feature: Profile
 * Current user's account summary.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.profile = (() => {
  const store = window.CourseHub.store;
  const { escapeHtml: e } = window.CourseHub.utils;

  function render() {
    const user = store.getCurrentUser();
    if (!user) {
      return `<div class="card">سجّل الدخول لعرض ملفك الشخصي. <a href="#auth" class="text-p underline">تسجيل الدخول</a></div>`;
    }

    const specialization = store.getSpecializationById(user.specialization?.id);
    const uploaded = store
      .getState()
      .resources.filter((resource) => String(resource.uploader?.id) === String(user.id));

    return `
      <div class="max-w-3xl mx-auto">
        <div class="flex items-center justify-between gap-3 mb-5">
          <div>
            <h1 class="text-2xl font-extrabold text-p">ملفي الشخصي</h1>
            <p class="text-xs text-mu mt-0.5">جامعة 6 أكتوبر · O6U</p>
          </div>
          <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" class="w-11 h-9 object-contain" />
        </div>
        <div class="profile-grid card grid sm:grid-cols-2">
          <div><div class="text-xs text-mu">الاسم</div><div class="font-semibold">${e(user.fullName)}</div></div>
          <div><div class="text-xs text-mu">البريد الإلكتروني</div><div class="font-semibold" dir="ltr">${e(user.email)}</div></div>
          <div><div class="text-xs text-mu">الرقم الجامعي</div><div class="font-semibold mono" dir="ltr">${e(user.studentCode || "—")}</div></div>
          <div><div class="text-xs text-mu">الدور</div><div class="font-semibold">${e(user.role)}</div></div>
          <div><div class="text-xs text-mu">التخصص</div><div class="font-semibold">${e(specialization?.name || user.specialization?.name || "—")}</div></div>
          <div><div class="text-xs text-mu">سنة القبول</div><div class="font-semibold">${e(user.enrollmentYear || "—")}</div></div>
          ${user.suggestedLevel ? `<div><div class="text-xs text-mu">المستوى المقترح</div><div class="font-semibold">Year ${e(user.suggestedLevel)}</div></div>` : ""}
          <div><div class="text-xs text-mu">عدد الملفات التي رفعتها</div><div class="font-semibold">${uploaded.length}</div></div>
        </div>
      </div>
    `;
  }

  return { render, actions: {} };
})();
