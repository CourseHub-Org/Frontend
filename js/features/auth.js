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
        <div class="auth-brand-header">
          <img src="assets/coursehub-logo.webp?v=brand-3" alt="شعار CourseHub" class="w-16 h-16 object-contain mx-auto" />
          <h1 class="text-xl font-extrabold text-p mt-2">CourseHub</h1>
          <p class="text-xs text-mu mt-0.5">منصة مستقلة للموارد الدراسية</p>
        </div>
        <div class="auth-tabs flex gap-1 mb-4 bg-lo rounded-xl p-1">
          <button class="flex-1 py-2 rounded-lg text-sm font-semibold ${!isRegister ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAuthTab('login')">تسجيل الدخول</button>
          <button class="flex-1 py-2 rounded-lg text-sm font-semibold ${isRegister ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAuthTab('register')">إنشاء حساب</button>
        </div>
        ${isRegister ? features.register.render() : features.login.render()}
        <div class="auth-social">
          <div class="auth-social-divider"><span>أو</span></div>
          <div class="google-signin-shell">
            <div class="google-signin-face" aria-hidden="true">
              <span class="google-signin-logo">
                <svg viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
                </svg>
              </span>
              <span class="google-signin-label">${isRegister ? "إنشاء حساب باستخدام Google" : "تسجيل الدخول باستخدام Google"}</span>
            </div>
            <div id="google-signin-button" class="google-signin-button" dir="ltr" hidden></div>
          </div>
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
    } catch (error) {
      // Keep the last local account when the server cannot be reached.
      // Offline files remain readable without granting an online session.
      if (error?.code === "network_error" || error?.status === 0) {
        updateHeader();
        return null;
      }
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
    if (!await utils.confirm(confirmationMessage, { title: "تسجيل الخروج", confirmText: "تسجيل الخروج", danger: true })) return;

    try {
      await api.logout();
    } catch (_) {
      // Clear locally even if the backend call fails.
    }
    store.setGuestMode(false);
    store.setCurrentUser(null);
    utils.resetResourceFiltersFromUser();

    // Reload the public catalog so signed-out visitors still see every public
    // file, while admin-only inactive records are removed.
    await Promise.allSettled([
      window.CourseHub.data.loadSpecializations(),
      window.CourseHub.data.loadSubjects(),
      window.CourseHub.data.loadResources(),
    ]);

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
