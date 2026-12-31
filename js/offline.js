window.CourseHub = window.CourseHub || {};
window.CourseHub.offline = (() => {
  const local = window.CourseHubOfflineStore;
  let savedCount = 0;
  let updateSequence = 0;
  async function prepareWorker() {
    if (!("serviceWorker" in navigator) || !("indexedDB" in window)) {
      throw new Error("الحفظ أوفلاين مش متاح في المتصفح ده.");
    }
    const registration = await navigator.serviceWorker.register("offline-sw.js");
    if (registration.active) return;
    const worker = registration.installing || registration.waiting;
    if (!worker) throw new Error("تعذر تجهيز وضع الأوفلاين.");
    await new Promise((resolve, reject) => {
      const check = () => {
        if (worker.state === "activated") resolve();
        else if (worker.state === "redundant") reject(new Error("تعذر تجهيز وضع الأوفلاين. جرّب تاني والنت شغال."));
      };
      worker.addEventListener("statechange", check);
      check();
    });
  }
  async function prepare() {
    let timeout;
    try {
      await Promise.race([
        prepareWorker(),
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error("تأخر تجهيز وضع الأوفلاين.")), 10000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
  }
  async function save(id, button) {
    const { utils, api } = window.CourseHub;
    if (!local.hasOwner() || !window.CourseHub.store.getCurrentUser()) {
      if (await utils.confirm("سجّل الدخول الأول عشان تحفظ الملف. بعد الحفظ تقدر تفتحه من «ملفاتي أوفلاين» حتى لو سجلت خروج. تسجّل الدخول دلوقتي؟", {
        title: "الحفظ أوفلاين", confirmText: "تسجيل الدخول",
      })) {
        window.CourseHub.features?.auth?.rememberReturnHash?.(location.hash);
        location.hash = "auth";
      }
      return;
    }
    const owner = local.owner();
    if (button) button.disabled = true;
    try {
      const resource = await api.getResource(id);
      if (await local.get(id)) {
        location.href = "offline.html#" + encodeURIComponent(id);
        return;
      }
      if (button) {
        if (button.hasAttribute("data-offline-icon")) button.innerHTML = window.CourseHub.utils.icon("hourglass_top");
        else button.textContent = "جارٍ تجهيز الأوفلاين...";
      }
      if (resource.externalUrl) throw new Error("رابط Drive لازم نت عشان يتفتح.");
      await prepare();
      const { blob, filename, contentType } = await api.downloadResource(id, Boolean(resource.isWebOnly));
      if (owner !== local.owner()) throw new Error("الحساب اتغير. جرّب الحفظ تاني.");
      await local.put({ id: String(id), title: resource.title, subject: resource.subject?.name || "",
        fileName: resource.fileName || filename || "file.pdf", contentType: contentType || blob.type,
        isWebOnly: Boolean(resource.isWebOnly),
        blob, savedAt: new Date().toISOString() });
      utils.toast(resource.isWebOnly ? "اتحفظ الملف أوفلاين للعرض داخل الموقع فقط" : "اتحفظ الملف أوفلاين على الجهاز", "ok");
      await updateButtons();
    } catch (error) {
      const message = error?.name === "QuotaExceededError"
        ? "مساحة التخزين في المتصفح مش كفاية. امسح نسخة محفوظة وجرّب تاني."
        : error instanceof DOMException
          ? "تعذر تجهيز التخزين أوفلاين. اتأكد إن المتصفح بيسمح بالتخزين وجرّب تاني."
          : error?.message || "تعذر حفظ الملف أوفلاين";
      utils.toast(message, "err");
    } finally {
      if (button) button.disabled = false;
      await updateButtons();
    }
  }
  function count() {
    return savedCount;
  }
  function updateNavCounts(total) {
    savedCount = Math.max(0, Number(total) || 0);
    document.querySelectorAll("[data-offline-count]").forEach(node => {
      node.textContent = String(savedCount);
    });
  }
  function applyButtonState(button, exists) {
    if (button.hasAttribute("data-offline-icon")) {
      const label = exists ? "هذا الملف محفوظ بالفعل" : "حفظ في ملفاتي أوفلاين";
      button.innerHTML = window.CourseHub.utils.icon(exists ? "bookmark_added" : "bookmark_add");
      button.classList.toggle("is-saved", exists);
      button.dataset.tooltip = exists ? "هذا الملف محفوظ بالفعل في ملفاتي أوفلاين" : label;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(exists));
      button.removeAttribute("title");
      return;
    }
    button.innerHTML = window.CourseHub.utils.icon(exists ? "bookmark_added" : "bookmark_add") +
      (exists ? " فتح في ملفاتي أوفلاين" : " حفظ في ملفاتي أوفلاين");
    button.classList.toggle("is-saved", exists);
    button.setAttribute("aria-pressed", String(exists));
  }
  async function updateButtons() {
    const sequence = ++updateSequence;
    const owner = local.owner();
    const canRead = Boolean(window.CourseHub.store.getCurrentUser()) && local.hasOwner();
    const keys = canRead ? await local.keys().catch(() => []) : [];
    if (sequence !== updateSequence || owner !== local.owner()) return;
    const saved = new Set(keys.map(key => String(key).slice(owner.length + 1)));
    updateNavCounts(saved.size);
    document.querySelectorAll("[data-offline-id]").forEach(button => {
      applyButtonState(button, saved.has(String(button.dataset.offlineId)));
    });
  }
  window.addEventListener("pageshow", () => { void updateButtons(); });
  window.addEventListener("focus", () => { void updateButtons(); });
  window.addEventListener("coursehub:accountchange", () => { void updateButtons(); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void updateButtons();
  });
  // Refresh an existing offline shell when the site is opened online.
  if ("serviceWorker" in navigator && navigator.onLine) {
    navigator.serviceWorker.getRegistration().then(reg => reg?.update()).catch(() => {});
  }
  async function saveOwnUpload(file, resource) {
    const owner = local.owner();
    if (!local.hasOwner() || !window.CourseHub.store.getCurrentUser() || !resource.id) {
      throw new Error("تعذر تحديد الحساب أو الملف للحفظ أوفلاين.");
    }
    await prepare();
    if (owner !== local.owner() || !window.CourseHub.store.getCurrentUser()) {
      throw new Error("الحساب اتغير. جرّب تاني.");
    }
    await local.put({ id: String(resource.id), title: resource.title, subject: resource.subject || "",
      personal: resource.personal === true, subjectId: resource.subjectId, category: resource.category,
      pendingRequestId: resource.pendingRequestId,
      academicYear: resource.academicYear, description: resource.description || "",
      fileName: file.name || resource.fileName || "file.pdf", contentType: file.type, blob: file, savedAt: new Date().toISOString() });
    await updateButtons();
  }
  async function rememberUpload(file, response, details) {
    if (response?.requestId) {
      try {
        await saveOwnUpload(file, { ...details, id: "pending-" + response.requestId, pendingRequestId: response.requestId });
        return true;
      } catch (_) { return false; }
    }
    const id = response?.id ?? response?.resourceId ?? response?.resource?.id;
    try {
      await saveOwnUpload(file, { ...details, id });
      return true;
    } catch (_) {
      return false;
    }
  }
  async function rememberViewed(resource, blob) {
    const { store, api } = window.CourseHub;
    const user = store.getCurrentUser();
    if (!user?.id || String(user.id) !== String(resource.uploader?.id) || resource.externalUrl) return;
    if (await local.get(resource.id)) return;
    const content = blob || (await api.downloadResource(resource.id)).blob;
    await saveOwnUpload(content, { id: resource.id, title: resource.title,
      subject: resource.subject?.name || "", fileName: resource.fileName });
  }
  return { save, count, updateButtons, saveOwnUpload, rememberUpload, rememberViewed };
})();
