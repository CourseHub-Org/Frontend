/**
 * Feature: Auth shell
 * Tab switching, session loading (with HttpOnly refresh cookie restore), and logout.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.auth = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const { icon } = utils;

  function render() {
    const isRegister = store.authTab.get() === "register";
    const features = window.CourseHub.features;

    const markup = `
      <div class="max-w-md mx-auto">
        <div class="auth-o6u-header">
          <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" class="w-16 h-14 object-contain mx-auto" />
          <h1 class="text-xl font-extrabold text-p mt-2">CourseHub · جامعة 6 أكتوبر</h1>
          <p class="text-xs text-mu mt-0.5">بوابة الموارد الدراسية لطلاب O6U</p>
        </div>
        <div class="auth-tabs flex gap-1 mb-4 bg-lo rounded-xl p-1">
          <button class="flex-1 py-2 rounded-lg text-sm font-semibold ${!isRegister ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAuthTab('login')">تسجيل الدخول</button>
          <button class="flex-1 py-2 rounded-lg text-sm font-semibold ${isRegister ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAuthTab('register')">إنشاء حساب</button>
        </div>
        ${isRegister ? features.register.render() : features.login.render()}
        <div class="auth-social">
          <div class="auth-social-divider"><span>أو</span></div>
          <div id="google-signin-button" class="google-signin-button" dir="ltr" hidden></div>
          <p id="google-signin-config-note" class="text-xs text-mu text-center" hidden>تسجيل Google غير مفعّل بعد.</p>
        </div>
      </div>
    `;
    queueMicrotask(() => features.googleAuth?.renderButton());
    return markup;
  }

  function setAuthTab(tab) {
    store.authTab.set(tab);
    utils.refresh();
    if (tab === "register") {
      window.CourseHub.features.register?.ensureSpecializations?.(false);
    }
  }

  function togglePasswordVisibility(button) {
    const input = button.closest(".password-field")?.querySelector("input");
    if (!input) return;
    const showPassword = input.type === "password";
    input.type = showPassword ? "text" : "password";
    button.innerHTML = icon(showPassword ? "visibility_off" : "visibility");
    button.setAttribute("aria-label", showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
    button.setAttribute("aria-pressed", String(showPassword));
  }

  function updateHeader() {
    const header = document.getElementById("header-content");
    if (header && window.CourseHub.router) {
      header.innerHTML = ui.header(window.CourseHub.router.currentRoute());
    }
  }

  async function completeGoogleLogin(result, message = "تم تسجيل الدخول بحساب Google بنجاح.") {
    store.setGuestMode(false);
    if (result?.user) store.setCurrentUser(result.user);
    await window.CourseHub.data.loadAllData();
    utils.resetResourceFiltersFromUser();
    utils.toast(message, "ok");
    if (location.hash === "#home") utils.refresh();
    else location.hash = "home";
  }

  async function loadCurrentUser() {
    if (store.isGuest() || !api.getAccessToken()) {
      store.setCurrentUser(null);
      updateHeader();
      return null;
    }
    try {
      const user = await api.getCurrentUser();
      store.setCurrentUser(user);
      updateHeader();
      return user;
    } catch (_) {
      api.setAccessToken(null);
      store.setCurrentUser(null);
      updateHeader();
      return null;
    }
  }

  async function logout() {
    const confirmationMessage = store.isGuest()
      ? "هل تريد إنهاء معاينة الضيف؟"
      : "هل أنت متأكد أنك تريد تسجيل الخروج؟";
    if (!window.confirm(confirmationMessage)) return;

    try {
      await api.logout();
    } catch (_) {
      // Clear locally even if the backend call fails.
    }
    store.setGuestMode(false);
    store.setCurrentUser(null);
    store.patchState({ resources: [] });
    utils.resetResourceFiltersFromUser();

    // Reload public catalog so admin-only inactive records are removed.
    try {
      await Promise.allSettled([
        window.CourseHub.data.loadSpecializations(),
        window.CourseHub.data.loadSubjects(),
      ]);
    } catch (_) {
      /* Ignore reload errors during logout. */
    }

    utils.toast("تم تسجيل الخروج", "ok");
    if (location.hash === "#home" || location.hash === "") utils.refresh();
    else location.hash = "home";
  }

  return {
    render,
    loadCurrentUser,
    actions: { setAuthTab, logout, togglePasswordVisibility },
    completeGoogleLogin,
  };
})();
