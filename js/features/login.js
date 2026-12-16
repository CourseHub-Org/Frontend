/**
 * Feature: Login — Production sign-in form
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.login = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const { icon } = utils;

  function render() {
    return `
      <form class="q-panel q-form-grid" onsubmit="App.submitLogin(event)">
        ${ui.field(
          "البريد الإلكتروني",
          `<input class="q-input" type="email" name="email" autocomplete="email" required placeholder="أدخل بريدك الجامعي" />`
        )}
        ${ui.field(
          "كلمة المرور",
          `<input class="q-input" type="password" name="password" autocomplete="current-password" required placeholder="أدخل كلمة المرور" />`
        )}
        <button class="q-btn q-btn--primary q-btn--full" type="submit">
          ${icon("login", "q-icon--sm")}
          <span>تسجيل الدخول</span>
        </button>
      </form>
    `;
  }

  async function submitLogin(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    utils.setLoading(button, true, "جارٍ تسجيل الدخول...");

    try {
      const formData = Object.fromEntries(new FormData(form));
      const result = await api.login({
        email: String(formData.email || "").trim(),
        password: String(formData.password || ""),
      });
      store.setGuestMode(false);
      if (result?.user) store.setCurrentUser(result.user);
      await window.CourseHub.data.loadAllData();
      utils.resetResourceFiltersFromUser();
      utils.toast("تم تسجيل الدخول بنجاح", "ok");
      if (location.hash === "#home") utils.refresh();
      else location.hash = "home";
    } catch (error) {
      utils.toast(error.message || "تعذر تسجيل الدخول", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return { render, actions: { submitLogin } };
})();
