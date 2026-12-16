/**
 * Feature: Auth shell — Production sign-in / register switcher
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.auth = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;

  function render() {
    const isRegister = store.authTab.get() === "register";
    const features = window.CourseHub.features;

    return `
      <div class="q-auth-wrap">
        <div class="q-auth-head">
          <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" class="q-auth-logo" />
          <h1 class="q-auth-head__title">CourseHub · جامعة 6 أكتوبر</h1>
        </div>

        <div class="q-tabs" role="tablist" style="justify-content: center;">
          <button
            type="button"
            role="tab"
            aria-selected="${!isRegister ? "true" : "false"}"
            class="q-tab ${!isRegister ? "is-active" : ""}"
            onclick="App.setAuthTab('login')"
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            role="tab"
            aria-selected="${isRegister ? "true" : "false"}"
            class="q-tab ${isRegister ? "is-active" : ""}"
            onclick="App.setAuthTab('register')"
          >
            إنشاء حساب
          </button>
        </div>

        ${isRegister ? features.register.render() : features.login.render()}
      </div>
    `;
  }

  function setAuthTab(tab) {
    store.authTab.set(tab);
    utils.refresh();
    if (tab === "register") {
      window.CourseHub.features.register?.ensureSpecializations?.(false);
    }
  }

  async function loadCurrentUser() {
    if (!api.getAccessToken()) {
      store.setCurrentUser(null);
      return null;
    }
    try {
      const user = await api.getCurrentUser();
      store.setCurrentUser(user);
      return user;
    } catch (_) {
      api.setAccessToken(null);
      store.setCurrentUser(null);
      return null;
    }
  }

  async function logout() {
    try {
      await api.logout();
    } catch (_) {
      // Clear locally even if the backend call fails.
    }
    store.setGuestMode(false);
    store.setCurrentUser(null);
    store.selectedResourceId.set(null);
    store.resetResourceFilters();

    try {
      await Promise.allSettled([
        window.CourseHub.data.loadSpecializations(),
        window.CourseHub.data.loadSubjects(),
        window.CourseHub.data.loadResources(),
      ]);
    } catch (_) {}

    utils.toast("تم تسجيل الخروج", "ok");
    if (location.hash === "#home" || location.hash === "") utils.refresh();
    else location.hash = "home";
  }

  return {
    render,
    loadCurrentUser,
    actions: { setAuthTab, logout },
  };
})();
