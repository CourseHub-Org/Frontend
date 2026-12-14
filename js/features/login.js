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
    const demo = window.CourseHub.demo;
    if (!demo) return;
    const session = demo.enterGuestMode();
    api.setAccessToken(session.accessToken);
    store.setCurrentUser(session.user);
    await window.CourseHub.data.loadAllData();
    store.resetResourceFilters();
    utils.toast("تتم المعاينة بحساب ضيف", "info");
    if (location.hash === "#home") utils.refresh();
    else location.hash = "home";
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
