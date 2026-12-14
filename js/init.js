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
    ...features.login.actions,
    ...features.register.actions,
    ...features.subjects.actions,
    ...features.resources.actions,
    ...features.upload.actions,
    ...features.admin.actions,
    refresh: () => utils.refresh(),
    toast: (message, type) => utils.toast(message, type),
  };

  document.addEventListener("DOMContentLoaded", async () => {
    router.init();
    const demo = window.CourseHub.demo;
    if (demo?.needsBaseUrl?.() && !demo?.isGuestMode?.()) {
      utils.refresh();
      return;
    }
    try {
      await data.loadAllData();
      utils.refresh();
    } catch (error) {
      utils.toast(error?.message || "تعذر تحميل البيانات من الخادم", "err");
    }
  });
})();
