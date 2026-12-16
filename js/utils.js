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

  /** Only display a complete calendar year, never legacy values like 4 or 66. */
  function formatAcademicYear(value) {
    if (value === null || value === undefined || value === "") return "";
    const year = Number(value);
    const maxYear = new Date().getFullYear() + 1;
    return Number.isInteger(year) && year >= 2000 && year <= maxYear ? String(year) : "";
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

  /** Lowercase file extension without the dot. */
  function fileExtension(filename) {
    return (String(filename || "").split(".").pop() || "").toLowerCase();
  }

  /** Ensure the Blob has a browser-friendly MIME type for previewing. */
  function blobWithMime(blob, filename) {
    const ext = fileExtension(filename);
    const mime =
      ext === "html" ? "text/html;charset=utf-8" : ext === "pdf" ? "application/pdf" : "";
    if (!mime || blob.type === mime) return blob;
    return new Blob([blob], { type: mime });
  }

  /**
   * Preview an HTML file in an isolated sandboxed iframe.
   * Scripts may run but cannot access the CourseHub page, storage or token.
   */
  function openHtmlPreview(blob, filename) {
    const reader = new FileReader();
    reader.onerror = () => toast("تعذر قراءة ملف HTML.", "err");
    reader.onload = () => {
      const html = String(reader.result || "");
      const safeName = escapeHtml(filename || "preview.html");
      const overlay = document.createElement("div");
      overlay.className = "file-preview-overlay";
      overlay.setAttribute("onclick", "if (event.target === this) this.remove()");
      overlay.innerHTML = `
        <div class="file-preview card" role="dialog" aria-modal="true" aria-label="${safeName}">
          <div class="file-preview__bar">
            <span class="font-semibold truncate">${safeName}</span>
            <button type="button" class="btn2 !px-2 !py-1" onclick="this.closest('.file-preview-overlay').remove()">إغلاق</button>
          </div>
          <iframe class="file-preview__frame" sandbox="allow-scripts" referrerpolicy="no-referrer"
            title="${safeName}" srcdoc="${escapeHtml(html)}"></iframe>
        </div>`;
      document.body.appendChild(overlay);
    };
    reader.readAsText(blob);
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
    formatAcademicYear,
    toast,
    setLoading,
    downloadBlob,
    fileExtension,
    blobWithMime,
    openHtmlPreview,
    refresh,
    resetResourceFiltersFromUser,
  };
})();
