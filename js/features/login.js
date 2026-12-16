/**
 * Feature: Login
 * Sign-in form + submit handler.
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
      <form class="card grid gap-3" onsubmit="App.submitLogin(event)">
        ${ui.field("البريد الإلكتروني", `<input class="input" type="email" name="email" autocomplete="email" required placeholder="ex@example.com" dir="ltr">`)}
        ${ui.field("كلمة المرور", `<input class="input" type="password" name="password" autocomplete="current-password" required dir="ltr">`)}
        <button class="btn login-submit justify-center" type="submit">${icon("login")} تسجيل الدخول</button>
        <button class="btn2 justify-center" type="button" onclick="App.loginAsGuest()">${icon("visibility")} معاينة كضيف</button>
      </form>
    `;
  }

  async function loginAsGuest() {
    // Guest is an anonymous read-only access mode, not a Demo API session.
    api.setAccessToken(null);
    store.setCurrentUser(null);
    store.setGuestMode(true);

    try {
      await window.CourseHub.data.loadAllData();
      store.resetResourceFilters();
      utils.toast("أنت تتصفح كضيف باستخدام بيانات الخادم المباشر", "info");
      if (location.hash === "#home") utils.refresh();
      else location.hash = "home";
    } catch (error) {
      utils.toast(error?.message || "تعذر تحميل المحتوى من الخادم", "err");
    }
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
      utils.toast(error.message || "فشل تسجيل الدخول", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return { render, actions: { submitLogin, loginAsGuest } };
})();
