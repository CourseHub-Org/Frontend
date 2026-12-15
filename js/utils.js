/**
 * ==========================================================
 * Utilities — Pure Arabic formatting & QADS icon directionality
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.utils = (() => {
  const $ = (selector) => document.querySelector(selector);

  /** أيقونات اتجاهية فقط تُعكس أفقياً في الواجهة العربية */
  const MIRROR_ICONS = new Set([
    "logout",
    "login",
    "chevron_right",
    "chevron_left",
    "arrow_back",
    "arrow_forward",
    "format_list_bulleted",
  ]);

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

  /** Render a Material Symbol icon honoring QADS RTL mirroring rules. */
  function icon(name, sizeClass = "") {
    const mirror = MIRROR_ICONS.has(name) ? " q-icon--mirror" : "";
    const size = sizeClass ? ` ${sizeClass}` : "";
    return `<span class="q-icon${mirror}${size}" aria-hidden="true">${name}</span>`;
  }

  /** Format bytes in pure Arabic units with tabular Western digits (QADS §3.4 & §7). */
  function formatFileSize(bytes) {
    if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes))) return "—";
    const num = Number(bytes);
    if (num >= 1024 * 1024) {
      return `${(num / (1024 * 1024)).toFixed(1)} م.ب`;
    }
    return `${Math.max(1, Math.round(num / 1024))} ك.ب`;
  }

  /** Format ISO dates in calm Arabic with standard digits (0-9). */
  function formatDate(iso) {
    if (!iso) return "—";
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return "—";
    const diffDays = Math.floor((Date.now() - ts) / 86_400_000);
    if (diffDays <= 0) return "اليوم";
    if (diffDays === 1) return "أمس";
    if (diffDays < 7) return `منذ ${diffDays} أيام`;
    try {
      return new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(ts));
    } catch (_) {
      return new Date(ts).toISOString().slice(0, 10);
    }
  }

  function categoryMeta(value) {
    const categories = window.CourseHub.config?.CATEGORIES || [];
    const found = categories.find((c) => c.value === value);
    if (found) return found;
    return {
      value: value || "",
      label: "مستند دراسي",
      pluralLabel: "مستندات",
      tone: "lecture",
      icon: "description",
    };
  }

  function roleLabel(role) {
    const normalized = String(role || "").toLowerCase();
    if (normalized === "admin") return "مشرف";
    if (normalized === "student") return "طالب";
    return "عضو";
  }

  function levelLabel(level) {
    const n = Number(level);
    return n >= 1 && n <= 4 ? `المستوى ${n}` : "—";
  }

  function semesterLabel(semester) {
    const n = Number(semester);
    if (n === 1) return "الفصل الأول";
    if (n === 2) return "الفصل الثاني";
    return "—";
  }

  function academicYearLabel(year) {
    const n = Number(year);
    if (!n) return "";
    if (n >= 2000) return `عام ${n}`;
    if (n >= 1 && n <= 4) return `المستوى ${n}`;
    return String(n);
  }

  function userInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "C";
    if (parts.length === 1) return parts[0].slice(0, 1);
    return parts[0].slice(0, 1) + parts[1].slice(0, 1);
  }

  function toast(message, type = "info") {
    const host = document.getElementById("toast") || (() => {
      const el = document.createElement("div");
      el.id = "toast";
      el.className = "q-toast";
      document.body.appendChild(el);
      return el;
    })();
    const toneClass = type === "ok" ? "is-ok" : type === "err" ? "is-err" : "";
    host.textContent = message;
    host.className = `q-toast is-show ${toneClass}`.trim();
    clearTimeout(host._timer);
    host._timer = setTimeout(() => {
      host.className = "q-toast";
    }, 3200);
  }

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

  function fileExtension(filename) {
    return (String(filename || "").split(".").pop() || "").toLowerCase();
  }

  function blobWithMime(blob, filename) {
    const ext = fileExtension(filename);
    const mime =
      ext === "html" ? "text/html;charset=utf-8" : ext === "pdf" ? "application/pdf" : "";
    if (!mime || blob.type === mime) return blob;
    return new Blob([blob], { type: mime });
  }

  function downloadBlob(blob, filename = null, inline = false) {
    const typed = filename ? blobWithMime(blob, filename) : blob;
    const url = URL.createObjectURL(typed);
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
      a.download = filename || "مستند-دراسي.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  function refresh() {
    window.CourseHub.router?.render();
  }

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
    formatDate,
    categoryMeta,
    roleLabel,
    levelLabel,
    semesterLabel,
    academicYearLabel,
    userInitials,
    toast,
    setLoading,
    fileExtension,
    blobWithMime,
    downloadBlob,
    refresh,
    resetResourceFiltersFromUser,
  };
})();
