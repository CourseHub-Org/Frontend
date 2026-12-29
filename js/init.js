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
    const syncStartupView = (catalogReady = false) => {
      const route = router.currentRoute();
      if (route === "home") {
        features.home.refreshStartup();
      } else if (route === "subjects") {
        features.subjects.refreshStartup(catalogReady);
      } else if (!catalogReady) {
        refreshWhenIdle();
      }
    };
    const notice = document.createElement("div");
    notice.className = "card mb-4";
    notice.setAttribute("role", "status");
    notice.hidden = true;
    notice.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-3 p-4">
      <span>تعذر تحميل بعض البيانات. تقدر تحاول تاني.</span>
      <button type="button" class="btn">إعادة المحاولة</button>
    </div>`;
    document.getElementById("app").before(notice);
    if (data.isLocalPreview) {
      const previewLabel = document.createElement("div");
      previewLabel.className = "text-xs text-mu mb-2";
      previewLabel.textContent = "معاينة محلية ببيانات تجريبية";
      notice.before(previewLabel);
    }
    const retryButton = notice.querySelector("button");
    let loading = false;
    let needsRetry = false;
    let notificationsStarted = false;

    async function loadViewData() {
      if (loading) return;
      loading = true;
      retryButton.disabled = true;
      try {
        const result = await data.loadAllData(() => syncStartupView(true));
        needsRetry = Boolean(result?.incomplete);
        if (!notificationsStarted && !data.isLocalPreview) {
          features.notifications.start();
          notificationsStarted = true;
        }
      } catch (_) {
        needsRetry = true;
      } finally {
        loading = false;
        retryButton.disabled = false;
        notice.hidden = !needsRetry;
        syncStartupView();
      }
    }

    retryButton.addEventListener("click", loadViewData);
    window.addEventListener("hashchange", () => {
      if (router.currentRoute() === "home" && needsRetry) loadViewData();
    });
    window.addEventListener("online", () => {
      if (needsRetry) loadViewData();
    });
    loadViewData();
  });
})();
