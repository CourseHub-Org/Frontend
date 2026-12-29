window.CourseHub = window.CourseHub || {};
window.CourseHub.pwa = (() => {
  let installPrompt = null;
  const openingStartedAt = performance.now();

  function dismissOpening() {
    const opening = document.getElementById("app-opening");
    if (!opening || opening.dataset.dismissScheduled) return;
    opening.dataset.dismissScheduled = "true";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minimumTime = reduceMotion ? 0 : 180;
    const wait = Math.max(0, minimumTime - (performance.now() - openingStartedAt));
    window.setTimeout(() => {
      opening.classList.add("is-leaving");
      window.setTimeout(() => opening.remove(), reduceMotion ? 100 : 200);
    }, wait);
  }

  window.addEventListener("DOMContentLoaded", dismissOpening, { once: true });
  window.setTimeout(dismissOpening, 1200);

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

  const observer = new MutationObserver(mutations => {
    if (mutations.some(mutation => [...mutation.addedNodes].some(node =>
      node.nodeType === 1 && (node.matches("[data-pwa-install]") || node.querySelector("[data-pwa-install]"))
    ))) updateInstallButtons();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("pwa-sw.js").catch(error => {
      console.warn("CourseHub install support could not register its service worker.", error);
    });
  }

  return { updateInstallButtons, dismissOpening };
})();
