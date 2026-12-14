/**
 * Feature: Registration
 * Student registration form + submit handler.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.register = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;

  function render() {
    const specializationOptions = ui.optionsHtml(
      [
        ["", "اختر التخصص"],
        ...store.getState().specializations.map((sp) => [sp.id, sp.name]),
      ],
      ""
    );
    const currentYear = new Date().getFullYear();

    return `
      <form class="card grid gap-3" onsubmit="App.submitRegister(event)">
        ${ui.field("الاسم الكامل", `<input class="input" name="fullName" required minlength="3" maxlength="150" autocomplete="name" placeholder="Ahmed Hassan">`)}
        ${ui.field("البريد الإلكتروني", `<input class="input" type="email" name="email" required autocomplete="email" placeholder="ahmed@example.com" dir="ltr">`)}
        ${ui.field("كلمة المرور", `<input class="input" type="password" name="password" required minlength="8" autocomplete="new-password" placeholder="8+ أحرف، كبيرة وصغيرة ورقم" dir="ltr">`)}
        ${ui.field("الرقم الجامعي (8 أرقام)", `<input class="input" name="studentCode" required pattern="[0-9]{8}" maxlength="8" inputmode="numeric" dir="ltr">`)}
        ${ui.field("سنة القبول", `<input class="input" type="number" name="enrollmentYear" required min="2015" max="${Math.max(2100, currentYear)}" value="${currentYear}">`)}
        ${ui.field("التخصص", `<select class="input" name="specializationId" required>${specializationOptions}</select>`)}
        <button class="btn justify-center mt-1" type="submit">إنشاء الحساب</button>
        <p class="register-note">الحسابات الجديدة تكون Student دائماً.</p>
      </form>
    `;
  }

  async function submitRegister(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    utils.setLoading(button, true, "جارٍ إنشاء الحساب...");

    try {
      const formData = Object.fromEntries(new FormData(form));
      await api.registerStudent({
        fullName: String(formData.fullName || "").trim(),
        email: String(formData.email || "").trim(),
        password: String(formData.password || ""),
        studentCode: String(formData.studentCode || "").trim(),
        enrollmentYear: Number(formData.enrollmentYear),
        specializationId: Number(formData.specializationId),
      });
      utils.toast("تم إنشاء الحساب. سجّل الدخول الآن.", "ok");
      store.authTab.set("login");
      utils.refresh();
    } catch (error) {
      utils.toast(error.message || "فشل إنشاء الحساب", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return { render, actions: { submitRegister } };
})();
