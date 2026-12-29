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

  const englishDigits = (value) => String(value ?? "").replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code - (code >= 0x6f0 ? 0x6f0 : 0x660));
  });

  function formatNumber(value, options = {}) {
    const number = Number(value);
    return Number.isFinite(number) ? new Intl.NumberFormat("en-US", options).format(number) : englishDigits(value);
  }

  function formatDateTime(value, options = {}) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return englishDigits(value);
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short", ...options,
    }).format(date);
  }

  function formatDate(value, options = {}) {
    if (value === null || value === undefined || value === "") return "";
    const raw = String(value ?? "");
    const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const date = dateOnly
      ? new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 12))
      : new Date(value);
    if (Number.isNaN(date.getTime())) return englishDigits(value);
    const dateOptions = { timeZone: "UTC", dateStyle: "medium", ...options };
    if (options.month || options.day || options.year) delete dateOptions.dateStyle;
    return new Intl.DateTimeFormat("en-US", dateOptions).format(date);
  }

  function formatTime(value, options = {}) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return englishDigits(value);
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo", hour: "numeric", minute: "2-digit", ...options,
    }).format(date);
  }

  /** Format bytes as a human-friendly size (KB/MB). */
  function formatFileSize(bytes) {
    if (!bytes && bytes !== 0) return "—";
    if (bytes > 1024 * 1024) return formatNumber(bytes / (1024 * 1024), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " MB";
    return formatNumber(Math.max(1, Math.round(bytes / 1024))) + " KB";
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
    host.textContent = type === "err" ? window.CourseHub.errorMessages.localMessage(message) : message;
    host.className = `toast show ${type}`;
    clearTimeout(host._timer);
    host._timer = setTimeout(() => {
      host.className = "toast";
    }, 3000);
  }

  function confirm(message, options = {}) {
    return window.CourseHub.dialogs.confirm(message, options);
  }

  function prompt(message, options = {}) {
    return window.CourseHub.dialogs.prompt(message, options);
  }

  /** Show a temporary busy state on a button. */
  function setLoading(button, loading, loadingText = "جارٍ المعالجة...") {
    if (!button) return;
    if (loading) {
      if (button.dataset.originalText === undefined) button.dataset.originalText = button.innerHTML;
      button.disabled = true;
      button.classList.add("is-loading");
      button.setAttribute("aria-busy", "true");
      const spinner = document.createElement("span");
      spinner.className = "button-loading-spinner";
      spinner.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.textContent = loadingText;
      button.replaceChildren(spinner, label);
    } else {
      button.disabled = false;
      button.classList.remove("is-loading");
      button.removeAttribute("aria-busy");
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

  const MIME_BY_EXTENSION = {
    pdf: "application/pdf",
    html: "text/html;charset=utf-8",
    htm: "text/html;charset=utf-8",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
  };

  function mimeForFilename(filename) {
    return MIME_BY_EXTENSION[fileExtension(filename)] || "";
  }

  /** Ensure the Blob has a browser-friendly MIME type for previewing/uploading. */
  function blobWithMime(blob, filename) {
    const mime = mimeForFilename(filename);
    if (!mime || String(blob?.type || "").toLowerCase() === mime.toLowerCase()) return blob;
    return new Blob([blob], { type: mime });
  }

  function fileKind(filename, blob, resource = null) {
    const ext = fileExtension(filename || resource?.fileName || "");
    const types = [blob?.type, resource?.contentType]
      .map((value) => String(value || "").toLowerCase())
      .filter(Boolean);
    const isType = (needle) => types.some((type) => type.includes(needle));

    if (ext === "html" || ext === "htm" || isType("text/html") || isType("xhtml")) {
      return "html";
    }
    if (ext === "pdf" || isType("application/pdf")) return "pdf";
    if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext) || isType("image/")) {
      return "image";
    }
    return null;
  }

  function createPreviewOverlay(filename, mountContent, onClose = null) {
    document.querySelectorAll(".file-preview-overlay").forEach((node) => node.remove());

    const overlay = document.createElement("div");
    overlay.className = "file-preview-overlay";

    const dialog = document.createElement("div");
    dialog.className = "file-preview card";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", filename);

    const bar = document.createElement("div");
    bar.className = "file-preview__bar";

    const title = document.createElement("span");
    title.className = "font-semibold truncate";
    title.textContent = filename;

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "btn2 !px-2 !py-1";
    closeButton.textContent = "إغلاق";

    const close = () => {
      overlay.remove();
      document.removeEventListener("keydown", onKeyDown);
      onClose?.();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };

    closeButton.addEventListener("click", close);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener("keydown", onKeyDown);

    bar.append(title, closeButton);
    dialog.append(bar);
    mountContent(dialog, close);
    overlay.append(dialog);
    document.body.appendChild(overlay);
    return overlay;
  }

  /** Preview a PDF in an in-page viewer (avoids popup blockers). */
  function openPdfPreview(blob, filename) {
    const url = URL.createObjectURL(blobWithMime(blob, filename || "preview.pdf"));
    createPreviewOverlay(filename || "preview.pdf", (dialog) => {
      const frame = document.createElement("iframe");
      frame.className = "file-preview__frame";
      frame.title = filename || "preview.pdf";
      frame.src = url;
      dialog.append(frame);
    });
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
  }

  /** Preview an image in an in-page viewer. */
  function openImagePreview(blob, filename) {
    const url = URL.createObjectURL(blobWithMime(blob, filename || "preview"));
    createPreviewOverlay(filename || "preview", (dialog) => {
      const image = document.createElement("img");
      image.className = "file-preview__image";
      image.alt = filename || "preview";
      image.src = url;
      dialog.append(image);
    });
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
  }

  /**
   * Keep links inside a standalone HTML preview from navigating to missing files.
   */
  function previewAnchorNavigation() {
    function handleLink(event) {
      const link = event.target?.closest?.("a[href], area[href]");
      if (!link) return;
      event.preventDefault();
      const href = (link.getAttribute("href") || "").trim();
      const hash = href.startsWith("#") ? href : href.startsWith("about:srcdoc#") ? href.slice("about:srcdoc".length) : "";
      if (hash.length <= 1 || event.type === "auxclick") return;
      let fragment = hash.slice(1);
      try { fragment = decodeURIComponent(fragment); } catch (_) { return; }
      const target = document.getElementById(fragment) || document.getElementsByName(fragment)[0];
      target?.scrollIntoView();
    }
    document.addEventListener("click", handleLink, true);
    document.addEventListener("auxclick", handleLink, true);
  }

  function htmlPreviewDocument(html) {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    // A srcdoc document otherwise resolves #links against the hosting website.
    parsed.querySelectorAll("a[href], area[href]").forEach(link => {
      const href = (link.getAttribute("href") || "").trim();
      if (!href.startsWith("#") || href.length === 1) return;
      let id = href.slice(1);
      try { id = decodeURIComponent(id); } catch (_) { return; }
      if (!parsed.getElementById(id) && !parsed.getElementsByName(id).length) return;
      link.setAttribute("href", `about:srcdoc#${encodeURIComponent(id)}`);
      link.removeAttribute("target");
      link.removeAttribute("download");
    });
    const script = parsed.createElement("script");
    script.textContent = `(${previewAnchorNavigation.toString()})();`;
    parsed.head.prepend(script);
    const doctype = parsed.doctype ? new XMLSerializer().serializeToString(parsed.doctype) : "";
    return doctype + parsed.documentElement.outerHTML;
  }

  /**
   * Preview an HTML file in an isolated sandboxed iframe.
   * Scripts may run but cannot access the CourseHub page, storage or token.
   */
  function openHtmlPreview(blob, filename, resource = null) {
    const displayName = filename || "preview.html";
    const reader = new FileReader();
    reader.onerror = () => toast("تعذر قراءة ملف HTML.", "err");
    reader.onload = () => {
      const html = htmlPreviewDocument(String(reader.result || ""));
      createPreviewOverlay(displayName, (dialog, close) => {
        const frame = document.createElement("iframe");
        frame.className = "file-preview__frame";
        frame.setAttribute(
          "sandbox",
          "allow-scripts allow-forms allow-modals allow-popups allow-downloads"
        );
        frame.setAttribute("referrerpolicy", "no-referrer");
        frame.title = displayName;
        frame.srcdoc = html;
        const navigation = document.createElement("nav");
        navigation.className = "flex flex-wrap items-center gap-2";
        navigation.setAttribute("aria-label", "التنقل في معاينة الملف");
        const reset = document.createElement("button");
        reset.type = "button";
        reset.className = "btn2";
        reset.textContent = "الرجوع لبداية الملف";
        reset.addEventListener("click", () => { frame.srcdoc = html; });
        const home = document.createElement("button");
        home.type = "button";
        home.className = "btn2";
        home.textContent = "الصفحة الرئيسية";
        home.addEventListener("click", () => {
          close();
          location.hash = "home";
        });
        navigation.append(reset, home);
        dialog.append(navigation);
        dialog.append(frame);
      }, () => window.CourseHub.notes?.unmount());
      window.CourseHub.notes?.mount(resource?.id || `html-${displayName}`, resource?.title || displayName);
      const notes = document.querySelector("body > .study-notes");
      if (notes) notes.style.zIndex = "70";
    };
    reader.readAsText(blob);
  }

  /** Open a resource inline using the best viewer for its type. */
  function openFilePreview(blob, filename, resource = null) {
    const kind = fileKind(filename, blob, resource);
    if (kind === "html") return openHtmlPreview(blob, filename, resource);
    if (kind === "pdf") return openPdfPreview(blob, filename);
    if (kind === "image") return openImagePreview(blob, filename);
    return downloadBlob(blobWithMime(blob, filename), null, true);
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
    englishDigits,
    formatNumber,
    formatDateTime,
    formatDate,
    formatTime,
    formatFileSize,
    formatAcademicYear,
    toast,
    confirm,
    prompt,
    setLoading,
    downloadBlob,
    fileExtension,
    mimeForFilename,
    blobWithMime,
    fileKind,
    openPdfPreview,
    openImagePreview,
    openHtmlPreview,
    openFilePreview,
    refresh,
    resetResourceFiltersFromUser,
  };
})();
