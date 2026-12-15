/**
 * ==========================================================
 * App bootstrap — المكتبة (Production)
 * ==========================================================
 */

(function () {
  const features = window.CourseHub.features;
  const ui = window.CourseHub.ui;
  const utils = window.CourseHub.utils;
  const store = window.CourseHub.store;
  const data = window.CourseHub.data;
  const router = window.CourseHub.router;

  window.App = {
    ...ui.actions,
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

  document.addEventListener("keydown", (event) => {
    const tag = String(event.target?.tagName || "").toLowerCase();
    const isTyping = tag === "input" || tag === "textarea" || tag === "select" || event.target?.isContentEditable;

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (store.commandPaletteOpen.get()) ui.actions.closeCommandPalette();
      else ui.actions.openCommandPalette();
      return;
    }

    if (event.key === "/" && !isTyping && !store.commandPaletteOpen.get()) {
      event.preventDefault();
      ui.actions.openCommandPalette();
      return;
    }

    if (event.key === "Escape") {
      if (store.commandPaletteOpen.get()) {
        ui.actions.closeCommandPalette();
      } else if (store.previewFullscreen.get()) {
        ui.actions.togglePreviewFullscreen();
      } else if (store.selectedResourceId.get()) {
        ui.actions.closePreview();
      }
    }
  });

  document.addEventListener("DOMContentLoaded", async () => {
    store.setTheme(store.getTheme());
    router.init();

    try {
      await data.loadAllData();
      utils.refresh();
    } catch (error) {
      utils.toast(error?.message || "تعذر تحميل البيانات من الخادم", "err");
    }
  });
})();
