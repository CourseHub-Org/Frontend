/**
 * ==========================================================
 * Utilities
 * ----------------------------------------------------------
 * Small pure helpers (DOM, formatting, escaping, toasts,
 * file download) shared across modules.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.utils = (() => {
  /** Shorthand query selector. */
  const $ = (selector) => document.querySelector(selector);

  /**
   * Escape user-provided text before injecting into HTML templates.
   * Prevents broken markup and basic XSS when rendering API data.
   */
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => {
      const map = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return map[ch];
    });
  }

  /** Render a Material Symbol icon. */
  function icon(name) {
    return `<span class="i" aria-hidden="true">${name}</span>`;
  }

  /** Format bytes as a human-friendly size (KB/MB). */
  function formatFileSize(bytes) {
    if (!bytes && bytes !== 0) return "—";
    if (bytes > 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  /** Toast notification types: ok | err | info. */
  function toast(message, type = "info") {
    const host = document.getElementById("toast") || (() => {
      const el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      document.body.appendChild(el);
      return el;
    })();
    host.textContent = message;
    host.className = `toast show ${type}`;
    clearTimeout(host._timer);
    host._timer = setTimeout(() => {
      host.className = "toast";
    }, 3000);
  }

  /** Show a temporary busy state on a button. */
  function setLoading(button, loading, loadingText = "جارٍ المعالجة...") {
    if (!button) return;
    if (loading) {
      button.dataset.originalText = button.innerHTML;
      button.disabled = true;
      button.innerHTML = loadingText;
    } else {
      button.disabled = false;
      if (button.dataset.originalText !== undefined) {
        button.innerHTML = button.dataset.originalText;
        delete button.dataset.originalText;
      }
    }
  }

  /** Open a Blob inline in a new tab, or force download with a filename. */
  function downloadBlob(blob, filename = null, inline = false) {
    const url = URL.createObjectURL(blob);
    if (inline) {
      const opened = window.open(url, "_blank", "noopener");
      if (!opened) {
        const a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } else {
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "download.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  /** Re-render the current route after data changes. */
  function refresh() {
    window.CourseHub.router?.render();
  }

  /** Apply the current user's specialization/level as default resource filters. */
  function resetResourceFiltersFromUser() {
    const store = window.CourseHub.store;
    if (!store) return;
    Object.assign(store.resourceFilters, store.defaultResourceFilters());
  }

  return {
    $,
    escapeHtml,
    icon,
    formatFileSize,
    toast,
    setLoading,
    downloadBlob,
    refresh,
    resetResourceFiltersFromUser,
  };
})();
