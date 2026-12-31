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

  const RETURN_HASH_KEY = "coursehub_auth_return_hash";
  let returnHash = "";

  function normalizeReturnHash(hash = location.hash) {
    const clean = String(hash || "").replace(/^#/, "").trim();
    if (!clean || clean === "auth" || clean.startsWith("auth/")) return "";
    return clean;
  }

  function rememberReturnHash(hash = location.hash) {
    const clean = normalizeReturnHash(hash);
    if (!clean) return;
    returnHash = clean;
    try {
      sessionStorage.setItem(RETURN_HASH_KEY, clean);
    } catch (_) {
      /* Storage may be unavailable. */
    }
  }

  function consumeReturnHash() {
    let target = returnHash;
    returnHash = "";
    try {
      if (!target) target = sessionStorage.getItem(RETURN_HASH_KEY) || "";
      sessionStorage.removeItem(RETURN_HASH_KEY);
    } catch (_) {
      /* Storage may be unavailable. */
    }
    return normalizeReturnHash(target);
  }

  function redirectAfterAuth() {
    const target = consumeReturnHash() || "home";
    const expectedHash = `#${target}`;
    if (location.hash === expectedHash) utils.refresh();
    else location.hash = target;
  }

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
    redirectAfterAuth();
  }

  async function loadCurrentUser() {
    if (store.isGuest()) {
      store.setCurrentUser(null);
      updateHeader();
      return null;
    }
    if (!api.getAccessToken()) {
      if (!api.hasRememberedSession?.()) {
        store.setCurrentUser(null);
        updateHeader();
        return null;
      }
      try {
        await api.refreshToken();
      } catch (error) {
        if (error?.code === "network_error" || error?.status === 0) {
          updateHeader();
          return null;
        }
        api.setAccessToken(null);
        api.setRememberedSession?.(false);
        store.setCurrentUser(null);
        updateHeader();
        return null;
      }
    }
    if (!api.getAccessToken()) {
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
    rememberReturnHash,
    consumeReturnHash,
    redirectAfterAuth,
  };
})();
