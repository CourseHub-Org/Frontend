window.CourseHub = window.CourseHub || {};
window.CourseHub.offline = (() => {
  const local = window.CourseHubOfflineStore;
  async function prepare() {
    if (!("serviceWorker" in navigator) || !("indexedDB" in window)) {
      throw new Error("الحفظ أوفلاين مش متاح في المتصفح ده.");
    }
    const registration = await navigator.serviceWorker.register("offline-sw.js");
    const expectedUrl = new URL("offline-sw.js", location.href).href;
    if (registration.active?.scriptURL === expectedUrl && !registration.installing && !registration.waiting) return;
    let worker = registration.installing || registration.waiting;
    if (!worker && registration.active?.scriptURL !== expectedUrl) {
      try { await registration.update(); } catch (_) {}
      worker = registration.installing || registration.waiting;
    }
    if (!worker && registration.active?.scriptURL === expectedUrl) return;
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
  async function save(id, button) {
    const { utils, api } = window.CourseHub;
    if (!local.hasOwner() || !window.CourseHub.store.getCurrentUser()) {
      if (window.confirm("سجّل الدخول الأول عشان تحفظ الملف. بعد الحفظ تقدر تفتحه من «ملفاتي أوفلاين» حتى لو سجلت خروج. تسجّل الدخول دلوقتي؟")) {
        location.hash = "auth";
      }
      return;
    }
    const owner = local.owner();
    if (button) button.disabled = true;
    try {
      if (await local.get(id)) {
        location.href = "offline.html#" + encodeURIComponent(id);
        return;
      }
      if (button) {
        if (button.hasAttribute("data-offline-icon")) button.innerHTML = window.CourseHub.utils.icon("hourglass_top");
        else button.textContent = "جارٍ تجهيز الأوفلاين...";
      }
      const resource = await api.getResource(id);
      if (resource.externalUrl) throw new Error("رابط Drive لازم نت عشان يتفتح.");
      await prepare();
      const { blob, filename, contentType } = await api.downloadResource(id);
      if (owner !== local.owner()) throw new Error("الحساب اتغير. جرّب الحفظ تاني.");
      await local.put({ id: String(id), title: resource.title, subject: resource.subject?.name || "",
        fileName: resource.fileName || filename || "file.pdf", contentType: contentType || blob.type,
        blob, savedAt: new Date().toISOString() });
      utils.toast("اتحفظ الملف أوفلاين على الجهاز", "ok");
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
  async function updateButtons() {
    const buttons = document.querySelectorAll("[data-offline-id]");
    if (!buttons.length) return;
    const owner = local.owner();
    const keys = window.CourseHub.store.getCurrentUser() ? await local.keys().catch(() => []) : [];
    if (owner !== local.owner()) return;
    const saved = new Set(keys.map(key => String(key).slice(owner.length + 1)));
    buttons.forEach(button => {
      const exists = saved.has(button.dataset.offlineId);
      if (button.hasAttribute("data-offline-icon")) {
        const label = exists ? "فتح المحفوظ أوفلاين" : "حفظ أوفلاين";
        button.innerHTML = window.CourseHub.utils.icon(exists ? "bookmark" : "bookmark_add");
        button.dataset.tooltip = label;
        button.removeAttribute("title");
        button.setAttribute("aria-label", label);
        return;
      }
      button.innerHTML = window.CourseHub.utils.icon(exists ? "bookmark" : "bookmark_add") +
        (exists ? " فتح المحفوظ أوفلاين" : " حفظ أوفلاين");
    });
  }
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
    if (!user?.id || !resource?.id || resource.externalUrl || local.owner() !== `user:${user.id}`) return;
    if (await local.get(resource.id)) return;
    const content = blob || (await api.downloadResource(resource.id)).blob;
    await local.put({
      id: String(resource.id),
      title: resource.title,
      subject: resource.subject?.name || "",
      personal: resource.personal === true,
      description: resource.description || "",
      fileName: resource.fileName || "file.pdf",
      contentType: content.type,
      blob: content,
      savedAt: new Date().toISOString(),
    });
  }
  return { save, updateButtons, saveOwnUpload, rememberUpload, rememberViewed };
})();
