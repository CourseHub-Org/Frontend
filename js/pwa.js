window.CourseHub = window.CourseHub || {};
window.CourseHub.pwa = (() => {
  let installPrompt = null;
  const openingStartedAt = performance.now();

  function dismissOpening() {
    const opening = document.getElementById("app-opening");
    if (!opening || opening.dataset.dismissScheduled) return;
    opening.dataset.dismissScheduled = "true";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minimumTime = reduceMotion ? 350 : 1250;
    const wait = Math.max(0, minimumTime - (performance.now() - openingStartedAt));
    window.setTimeout(() => {
      opening.classList.add("is-leaving");
      window.setTimeout(() => opening.remove(), reduceMotion ? 250 : 700);
    }, wait);
  }

  window.addEventListener("DOMContentLoaded", dismissOpening, { once: true });
  window.setTimeout(dismissOpening, 4500);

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

  return { updateInstallButtons, dismissOpening };
})();
