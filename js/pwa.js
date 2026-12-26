window.CourseHub = window.CourseHub || {};
window.CourseHub.pwa = (() => {
  let installPrompt = null;

  function updateInstallButtons() {
    const installed = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    document.querySelectorAll("[data-pwa-install]").forEach(button => {
      button.hidden = installed || !installPrompt;
    });
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    updateInstallButtons();
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    updateInstallButtons();
  });

  document.addEventListener("click", async event => {
    if (!event.target.closest("[data-pwa-install]") || !installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    updateInstallButtons();
    await prompt.prompt();
    await prompt.userChoice;
  });

  const observer = new MutationObserver(updateInstallButtons);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("pwa-sw.js").catch(error => {
      console.warn("CourseHub install support could not register its service worker.", error);
    });
  }

  return { updateInstallButtons };
})();
