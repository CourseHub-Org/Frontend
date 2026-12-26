/**
 * ==========================================================
 * App bootstrap
 * ----------------------------------------------------------
 * Builds the global App object from feature actions, loads
 * backend data, then starts the router.
 * ==========================================================
 */

(function () {
  const features = window.CourseHub.features;
  const utils = window.CourseHub.utils;
  const data = window.CourseHub.data;
  const router = window.CourseHub.router;

  /** Global used by inline handlers in feature templates. */
  window.App = {
    ...features.auth.actions,
    ...features.profile.actions,
    ...features.login.actions,
    ...features.register.actions,
    ...features.subjects.actions,
    ...features.resources.actions,
    ...features.upload.actions,
    ...features.contact.actions,
    ...features.aiAssistant.actions,
    ...features.admin.actions,
    refresh: () => utils.refresh(),
    toast: (message, type) => utils.toast(message, type),
    toggleTheme: () => {
      const root = document.documentElement;
      const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = nextTheme;
      root.style.colorScheme = nextTheme;
      try {
        localStorage.setItem("coursehub_theme", nextTheme);
      } catch (_) {
        // Theme changes still apply for the current page when storage is unavailable.
      }
      utils.refresh();
    },
  };

  document.addEventListener("DOMContentLoaded", async () => {
    navigator.storage?.persist?.().catch(() => {});
    if (!navigator.onLine) {
      await data.restoreCachedSnapshot();
    }
    router.init();
    try {
      await data.loadAllData();
      utils.refresh();
    } catch (error) {
      if (!navigator.onLine || error?.code === "network_error" || error?.status === 0) {
        utils.refresh();
        return;
      }
      utils.toast(error?.message || "تعذر تحميل البيانات من الخادم", "err");
    }
  });
})();
