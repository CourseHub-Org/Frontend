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
    ...features.home.actions,
    ...features.auth.actions,
    ...features.profile.actions,
    ...features.login.actions,
    ...features.register.actions,
    ...features.subjects.actions,
    ...features.resources.actions,
    ...features.upload.actions,
    ...features.contact.actions,
    ...features.admin?.actions,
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
    router.init();
    const refreshWhenIdle = () => {
      const active = document.activeElement;
      if (active?.matches("input, textarea, select, [contenteditable]")) {
        active.addEventListener("blur", () => queueMicrotask(refreshWhenIdle), { once: true });
        return;
      }
      const { scrollX, scrollY } = window;
      utils.refresh();
      window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
    };
    try {
      await data.loadAllData(() => {
        // Show the catalog without waiting for every resource page.
        if (["home", "subjects"].includes(router.currentRoute())) refreshWhenIdle();
      });
      features.notifications.start();
      refreshWhenIdle();
    } catch (error) {
      utils.toast(error?.message || "تعذر تحميل البيانات من الخادم", "err");
    }
  });
})();
