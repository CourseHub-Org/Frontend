/**
 * Feature: Resources
 * Library view, resource card, filters and file preview/download.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.resources = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const config = window.CourseHub.config;
  const data = window.CourseHub.data;
  const { escapeHtml: e, icon } = utils;
  let searchTimer = null;
  let searchSequence = 0;
  let resourcePage = 1;
  let searchResults = null;
  let resourceSubjectMatches = [];
  let previewUrl = null;
  let fileSequence = 0;
  let openResourceFilterMenu = null;
  let resourceSubjectSearchQuery = "";

  function closeResourceFilterMenus(restoreFocus = false) {
    if (!openResourceFilterMenu) return;
    const prevKey = openResourceFilterMenu;
    openResourceFilterMenu = null;
    document.querySelectorAll(".subject-filter[data-filter-menu]").forEach((wrap) => {
      const key = wrap.getAttribute("data-filter-menu");
      const trigger = wrap.querySelector(".subject-filter__trigger");
      const menu = wrap.querySelector(".subject-filter__menu");
      wrap.classList.remove("is-open", "is-align-end");
      if (trigger) trigger.setAttribute("aria-expanded", "false");
      if (menu) menu.hidden = true;
      if (restoreFocus && key === prevKey) (trigger || wrap.querySelector("#resource-subject-search"))?.focus();
    });
  }

  document.addEventListener("click", (event) => {
    if (openResourceFilterMenu && !event.target.closest?.(".subject-filter[data-filter-menu]")) {
      closeResourceFilterMenus();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && openResourceFilterMenu) {
      event.preventDefault();
      closeResourceFilterMenus(true);
    }
  });

  window.addEventListener("hashchange", () => {
    fileSequence++;
    openResourceFilterMenu = null;
    resourceSubjectSearchQuery = "";
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  });

  async function shareFile(id) {
    const link = new URL(location.href);
    link.hash = `file/${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(link.href);
      utils.toast("تم نسخ رابط الملف", "ok");
    } catch (_) {
      window.prompt("انسخ رابط الملف", link.href);
    }
  }

  async function showResourceInfo(id) {
    try {
      const resource = await api.getResource(id);
      const dialog = document.createElement("dialog");
      dialog.className = "resource-info-dialog card";
      dialog.dir = "rtl";
      dialog.innerHTML = `<h2 class="text-xl font-bold">معلومات الملف</h2>
        <p><strong>${e(resource.title)}</strong></p>
        <p>المادة · ${e(resource.subject?.name || "—")}</p>
        <p>الرافع · ${e(resource.uploader?.fullName || "—")}</p>
        <p>الاسم · ${e(resource.fileName || "—")}</p>
        <p>التاريخ · ${e((resource.uploadedAt || "").slice(0, 10))}</p>
        <button type="button" class="btn2">إغلاق</button>`;
      dialog.querySelector("button").onclick = () => dialog.close();
      dialog.addEventListener("close", () => dialog.remove(), { once: true });
      document.body.appendChild(dialog);
      dialog.showModal();
    } catch (error) { utils.toast(error.message || "تعذر عرض معلومات الملف", "err"); }
  }

  function renderFile(id, mode) {
    window.CourseHub.pdfPreview?.dispose();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    const sequence = ++fileSequence;
    queueMicrotask(() => loadFilePage(id, sequence, mode));
    return `<div id="file-detail" class="card text-center py-10">جارٍ تحميل الملف...</div>`;
  }

  function canManage(resource) {
    const user = store.getCurrentUser();
    return Boolean(user && (String(user.id) === String(resource.uploader?.id) || store.isAdmin()));
  }

  function resourceEditor(resource, mode) {
    if (!canManage(resource)) return "";
    return `<details class="card grid gap-3" ${mode === "edit" ? "open" : ""}><summary class="btn2">تعديل بيانات الملف</summary>
      <form class="grid gap-3 mt-3" onsubmit="App.saveOwnResource(event, '${resource.id}')">
        <input type="hidden" name="subjectId" value="${resource.subject.id}">
        <label>العنوان <input class="input" name="title" required maxlength="55" value="${e(resource.title)}"></label>
        <label>الوصف <textarea class="input" name="description" maxlength="1000">${e(resource.description || "")}</textarea></label>
        <label>النوع <select class="input" name="category">${ui.optionsHtml(config.CATEGORIES, resource.category)}</select></label>
        <label>السنة <input class="input" type="number" name="academicYear" min="2000" max="${new Date().getFullYear() + 1}" value="${e(resource.academicYear || "")}"></label>
        ${resource.externalUrl ? `<label>رابط Google Drive <input class="input" type="url" name="externalUrl" required value="${e(resource.externalUrl)}"></label>
          <p class="text-mu">اتأكد إن المشاركة متاحة لأي شخص لديه الرابط.</p>` : ""}
        <button class="btn" type="submit">حفظ التعديلات</button>
      </form></details>
      <button class="btn2 !text-er" onclick="App.deleteOwnResource('${resource.id}', '${resource.parentResourceId || ""}', this)">حذف الملف</button>`;
  }

  async function saveOwnResource(event, id) {
    event.preventDefault();
    const form = event.target;
    const values = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"]');
    utils.setLoading(button, true, "جارٍ الحفظ...");
    try {
      await api.updateResourceMetadata(id, { title: values.title.trim(), description: values.description.trim() || null,
        category: values.category, subjectId: Number(values.subjectId), academicYear: values.academicYear ? Number(values.academicYear) : null,
        externalUrl: values.externalUrl || null });
      await data.loadResources();
      utils.toast("تم تحديث بيانات الملف", "ok");
      utils.refresh();
    } catch (error) { utils.toast(error.message || "تعذر حفظ التعديلات", "err"); }
    finally { utils.setLoading(button, false); }
  }

  async function deleteOwnResource(id, parentId, button) {
    if (!confirm("تبعت طلب حذف الملف للأدمن؟ هيفضل موجود لحد الموافقة.")) return;
    utils.setLoading(button, true, "جارٍ إرسال الطلب...");
    try {
      await api.deleteResource(id);
      utils.toast("اترسل طلب الحذف للمراجعة", "ok");
      utils.refresh();
    } catch (error) { utils.toast(error.message || "تعذر حذف الملف", "err"); }
    finally { utils.setLoading(button, false); }
  }

  async function loadFilePage(id, sequence, mode) {
    const host = document.getElementById("file-detail");
    if (!host || sequence !== fileSequence) return;
    try {
      const resource = await api.getResource(id);
      const isRelated = resource.parentResourceId != null || mode === "related";
      const related = isRelated ? [] : await api.listRelatedFiles(id);
      if (sequence !== fileSequence || !host.isConnected) return;
      const files = Array.isArray(related) ? related : [];
      const fileMeta = [
        resource.subject?.name,
        resource.uploader?.fullName,
        resource.externalUrl ? "Google Drive" : utils.formatFileSize(resource.fileSize),
        (resource.uploadedAt || "").slice(0, 10),
      ].filter(Boolean).join(" · ");

      host.className = "grid gap-4";
      host.innerHTML = `
        <section class="card file-hero-card grid gap-3">
          ${resource.parentResourceId ? `<div><a class="btn2" href="#file/${resource.parentResourceId}">الرجوع للملف الأصلي</a></div>` : ""}
          <div class="flex flex-wrap justify-between items-start gap-3">
            <div>
              <h1 class="text-2xl font-bold">${e(resource.title)}</h1>
              <p class="text-mu mt-1">${e(fileMeta)}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button class="btn2" onclick="App.shareFile('${resource.id}')">${icon("share")} نسخ الرابط</button>
              <button type="button" class="btn2" data-resource-id="${e(resource.id)}" data-resource-title="${e(resource.title)}"
                onclick="CourseHub.reports.open(this.dataset.resourceId,this.dataset.resourceTitle)">${icon("flag")} إبلاغ عن الملف</button>
            </div>
          </div>
          ${resource.description ? `<p>${e(resource.description)}</p>` : ""}
          ${resource.externalUrl ? `<div class="text-mu">المحتوى متاح على Google Drive.</div>
            <div><a class="btn" href="${e(resource.externalUrl)}" target="_blank" rel="noopener noreferrer">${icon("open_in_new")} فتح Google Drive</a></div>` : `
          <div class="flex flex-wrap gap-2">
            <button class="btn" onclick="App.downloadFilePage('${resource.id}')">${icon("download")} تحميل</button>
            <button class="btn2" data-offline-id="${e(resource.id)}" onclick="CourseHub.offline.save(this.dataset.offlineId, this)">${icon("bookmark_add")} حفظ أوفلاين</button>
          </div>`}
        </section>

        ${resource.externalUrl ? "" : `
        <section class="card file-viewer-card grid gap-3" aria-label="معاينة الملف">
          <div class="file-viewer-card__header">
            <h2 class="text-lg font-bold flex items-center gap-2">${icon("picture_as_pdf")} <span>معاينة الملف</span></h2>
            <button type="button" class="btn2" id="file-preview-toggle" aria-expanded="true" aria-controls="file-preview">${icon("visibility_off")} إخفاء المعاينة</button>
          </div>
          <div id="file-preview" class="text-mu">جارٍ تجهيز المعاينة...</div>
        </section>`}

        <div class="file-community-grid">
          <section id="resource-questions" class="card file-community-card">جارٍ تحميل الأسئلة...</section>
          <section id="resource-feedback" class="card file-community-card" aria-label="اللايكات والتقييمات">جارٍ تحميل التقييمات...</section>
        </div>

        ${resourceEditor(resource, mode)}
        ${isRelated ? "" : `<section class="card grid gap-3"><h2 class="text-xl font-bold">Related Files · ملفات مرتبطة</h2>
          <p class="text-mu">حلول أو ملفات مكملة للملف ده.</p>
          ${files.length ? `<div class="grid sm:grid-cols-2 gap-3">${files.map(f => resourceCard(f, false, true)).join("")}</div>` : `<p class="text-mu">لسه مفيش ملفات مرتبطة.</p>`}
          ${store.canUpload() ? `<details><summary class="btn2">${icon("upload")} إضافة ملف مرتبط</summary>
            <form class="grid gap-3 mt-3" onsubmit="App.submitRelatedFile(event, '${resource.id}', '${resource.subject.id}', '${e(resource.category)}')">
              <label>عنوان الملف <input class="input" name="title" required maxlength="55"></label>
              <label>وصف اختياري <textarea class="input" name="description" maxlength="1000"></textarea></label>
              ${window.CourseHub.features.upload.sourceFields()}
              <button class="btn" type="submit">إضافة المحتوى المرتبط</button>
            </form></details>` : `<p class="text-mu">سجّل الدخول عشان تضيف ملف مرتبط.</p>`}
        </section>`}`;
      window.CourseHub.questions?.mount(host.querySelector("#resource-questions"), resource.id);
      window.CourseHub.feedback?.mount(host.querySelector("#resource-feedback"), resource.id);
      if (resource.externalUrl) return;
      const preview = document.getElementById("file-preview");
      const previewToggle = document.getElementById("file-preview-toggle");
      if (preview && previewToggle) {
        previewToggle.onclick = () => {
          const nextOpen = preview.hidden;
          preview.hidden = !nextOpen;
          previewToggle.setAttribute("aria-expanded", String(nextOpen));
          previewToggle.innerHTML = `${icon(nextOpen ? "visibility_off" : "visibility")} ${nextOpen ? "إخفاء المعاينة" : "عرض المعاينة"}`;
        };
      }
      const ext = utils.fileExtension(resource.fileName);
      if (["html", "htm"].includes(ext)) {
        window.CourseHub.offline?.rememberViewed(resource).catch(() => {});
        preview.innerHTML = `<button class="btn2" onclick="App.openFile('${resource.id}')">فتح المعاينة</button>`;
        return;
      }
      try {
        const { blob } = await api.downloadResource(resource.id, true);
        if (sequence !== fileSequence || !preview.isConnected) return;
        window.CourseHub.offline?.rememberViewed(resource, blob).catch(() => {});
        if (ext === "pdf") {
          await window.CourseHub.pdfPreview.mount(preview, blob);
          return;
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(utils.blobWithMime(blob, resource.fileName));
        const element = document.createElement(["jpg", "jpeg", "png", "webp"].includes(ext) ? "img" : "iframe");
        element.src = previewUrl;
        element.title = resource.title;
        element.style.cssText = element.tagName === "IMG" ? "max-width:100%;max-height:70vh" : "width:100%;height:70vh;border:0";
        preview.replaceChildren(element);
      } catch (_) { if (preview.isConnected) preview.textContent = "تعذر عرض المعاينة. تقدر تحمّل الملف."; }
    } catch (error) {
      if (host.isConnected && sequence === fileSequence) host.textContent = error.message || "تعذر تحميل الملف";
    }
  }

  async function downloadFilePage(id) {
    try {
      const { blob, filename } = await api.downloadResource(id);
      utils.downloadBlob(blob, filename || `resource-${id}`);
    } catch (error) { utils.toast(error.message || "تعذر تحميل الملف", "err"); }
  }

  async function submitRelatedFile(event, parentId, subjectId, category) {
    event.preventDefault();
    const form = event.target;
    if (form.elements.sourceType.value === "drive") {
      const button = form.querySelector('button[type="submit"]');
      utils.setLoading(button, true, "جارٍ الحفظ...");
      try {
        await api.addDriveLink({ title: form.title.value.trim(), description: form.description.value.trim(),
          parentResourceId: Number(parentId), subjectId: Number(subjectId), category, url: form.driveUrl.value.trim() });
        utils.toast(store.isAdmin() ? "تم نشر رابط الملف المرتبط مباشرة" : "اترسل طلب نشر الرابط المرتبط للمراجعة", "ok");
        utils.refresh();
      } catch (error) { utils.toast(error.message || "تعذر حفظ الرابط", "err"); }
      finally { utils.setLoading(button, false); }
      return;
    }
    const file = form.elements.file.files[0];
    if (!file || !file.size || file.size > config.MAX_FILE_SIZE || !config.ALLOWED_EXTENSIONS.includes(utils.fileExtension(file.name))) {
      utils.toast("اختار ملف مدعوم حجمه لحد 3 ميجابايت", "err");
      return;
    }
    const data = new FormData(form);
    data.append("parentResourceId", parentId);
    data.append("subjectId", subjectId);
    data.append("category", category);
    const button = form.querySelector('button[type="submit"]');
    utils.setLoading(button, true, "جارٍ الرفع...");
    try {
      const result = await api.uploadResource(data);
      const saved = await window.CourseHub.offline.rememberUpload(file, result, {
        title: form.title.value.trim(), subject: store.getSubjectName(subjectId)
      });
      const published = store.isAdmin();
      utils.toast(saved
        ? (published ? "تم نشر الملف المرتبط مباشرة واتحفظت نسخة أوفلاين" : "اترسل طلب النشر للمراجعة واتحفظت نسخة أوفلاين")
        : (published ? "تم نشر الملف المرتبط مباشرة، لكن النسخة الأوفلاين متحفظتش." : "اترسل طلب النشر للمراجعة، لكن النسخة الأوفلاين متحفظتش."), saved ? "ok" : "info");
      utils.refresh();
    } catch (error) { utils.toast(error.message || "تعذر رفع الملف", "err"); }
    finally { utils.setLoading(button, false); }
  }

  // Keep the same fuzzy matching used by the upload form so typos and partial
  // course names still surface the closest subject choices.
  function normalize(value) {
    return String(value ?? "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/\s+/g, " ")
      .trim();
  }

  function editDistance(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i++) {
      const current = [i];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      }
      previous = current;
    }
    return previous[b.length];
  }

  function windowScore(query, text) {
    if (!query.length || !text) return 1;
    if (text.includes(query)) return text.startsWith(query) ? -0.1 : 0;
    let best = Infinity;
    for (const size of [query.length - 1, query.length, query.length + 1]) {
      if (size < 1) continue;
      if (text.length <= size) {
        best = Math.min(best, editDistance(query, text));
        continue;
      }
      for (let index = 0; index + size <= text.length; index++) {
        best = Math.min(best, editDistance(query, text.slice(index, index + size)));
        if (best === 0) return 0;
      }
    }
    return best / query.length;
  }

  function smartSearch(query, subjects, getTexts, { limit = 50, threshold = 0.34 } = {}) {
    const normalizedQuery = normalize(query);
    if (!normalizedQuery) return [];
    const maxScore = normalizedQuery.length < 3 ? 0 : threshold;
    return subjects
      .map((subject) => ({
        subject,
        score: Math.min(...getTexts(subject).map((text) => windowScore(normalizedQuery, normalize(text)))),
      }))
      .filter((result) => result.score <= maxScore)
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)
      .map((result) => result.subject);
  }

  function resourceSubjectOptionsHtml(query = "") {
    const subjects = store.getState().subjects || [];
    const allOption = { id: "all", name: "كل المواد", code: "" };
    const matches = query.trim()
      ? smartSearch(query, subjects, (subject) => [subject.name, subject.code || ""])
      : [...subjects].sort((a, b) => String(a.name).localeCompare(String(b.name), "ar"));
    resourceSubjectMatches = [allOption, ...matches];
    if (!matches.length && query.trim()) {
      return `<li class="smart-item" role="option" data-index="0" onmousedown="event.preventDefault();App.selectResourceSubject(0)">كل المواد</li><li class="smart-empty" role="option">لا توجد مادة مطابقة</li>`;
    }
    return resourceSubjectMatches.map((subject, index) => {
      const label = subject.code ? `${subject.code} · ${subject.name}` : subject.name;
      return `<li class="smart-item" role="option" data-index="${index}" onmousedown="event.preventDefault();App.selectResourceSubject(${index})">${e(label)}</li>`;
    }).join("");
  }

  function showResourceSubjectOptions(input, query = input.value) {
    const list = input.closest(".resource-subject-picker")?.querySelector(".smart-list");
    if (!list) return;
    list.innerHTML = resourceSubjectOptionsHtml(query);
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function suggestResourceSubject(input, query) {
    showResourceSubjectOptions(input, query);
  }

  function toggleResourceSubjectOptions() {
    const input = document.getElementById("resource-subject-search");
    const list = input?.closest(".resource-subject-picker")?.querySelector(".smart-list");
    if (!input || !list) return;
    if (list.hidden) showResourceSubjectOptions(input);
    else {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
    }
  }

  function selectResourceSubject(index) {
    const subject = resourceSubjectMatches[index];
    const input = document.getElementById("resource-subject-search");
    const list = input?.closest(".resource-subject-picker")?.querySelector(".smart-list");
    if (!subject || !input || !list) return;
    const subjectId = String(subject.id);
    input.value = subjectId === "all" ? "" : `${subject.code ? subject.code + " · " : ""}${subject.name}`;
    input.placeholder = subjectId === "all" ? "كل المواد — ابحث باسم المادة" : "ابحث عن مادة أخرى...";
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    setResourceFilter("subjectId", subjectId);
  }

  function categoryLabel(category) {
    const match = config.CATEGORIES.find((item) => item.value === category);
    return match ? match.label : category || "PDF";
  }

  function categoryTagClass(category) {
    if (category === "PreviousExam") return "tag tag--orange";
    if (category === "Summary" || category === "UserCreatedExam") return "tag tag--blue";
    return "tag tag--navy";
  }

  function uploaderTag(resource) {
    const name = resource.uploader?.fullName || "Unknown";
    const id = resource.uploader?.id;
    if (!id) return `<span class="tag">${e(name)}</span>`;
    return `<a class="tag tag--uploader" href="#profile/${encodeURIComponent(id)}">${e(name)}</a>`;
  }

  function cardTitleText(value) {
    const title = String(value || "").trim().replace(/\s+/g, " ");
    const chars = typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter("ar", { granularity: "grapheme" }).segment(title), part => part.segment)
      : Array.from(title);
    if (chars.length <= 55) return title;
    let end = 54;
    for (let i = 54; i >= 35; i--) {
      if (chars[i] === " ") { end = i; break; }
    }
    return chars.slice(0, end).join("").trimEnd() + "…";
  }

  function resourceCard(resource, showAdminActions = false, isRelated = false) {
    const fileName = resource.fileName || "file.pdf";
    const extension = resource.externalUrl ? "DRIVE" : (fileName.split(".").pop() || "PDF").toUpperCase();
    const academicYear = utils.formatAcademicYear(resource.academicYear);
    const user = store.getCurrentUser();
    const isOwner = Boolean(user?.id && resource.uploader?.id && String(user.id) === String(resource.uploader.id));
    const showManage = isOwner || (showAdminActions && store.isAdmin());
    const detailPath = `#file/${resource.id}${isRelated ? "/related" : ""}`;
    const displayTitle = cardTitleText(resource.title);

    return `
      <article class="resource-card card" data-feedback-card="${e(resource.id)}">
        <div class="resource-card__top">
          <header class="resource-card__header">
            <div class="resource-card__heading">
              <h3 class="resource-title font-bold" title="${e(resource.title)}" aria-label="${e(resource.title)}">${e(displayTitle)}</h3>
            </div>
            <div class="resource-card__quick">
              <button type="button" class="resource-icon-button" data-tooltip="إبلاغ عن الملف" aria-label="إبلاغ عن الملف"
                data-resource-id="${e(resource.id)}" data-resource-title="${e(resource.title)}"
                onclick="CourseHub.reports.open(this.dataset.resourceId,this.dataset.resourceTitle)">${icon("flag")}</button>
              ${resource.externalUrl ? "" : `<button type="button" class="resource-icon-button" data-offline-icon data-offline-id="${e(resource.id)}" data-tooltip="حفظ أوفلاين" aria-label="حفظ أوفلاين" onclick="CourseHub.offline.save(this.dataset.offlineId, this)">${icon("bookmark_add")}</button>`}
              <div class="resource-like" data-tooltip="لايك · 0">
                ${isOwner ? `<span class="resource-icon-button resource-like__readonly" aria-hidden="true">${icon("favorite")}</span>` :
                  `<button type="button" class="resource-icon-button card-feedback-like" data-card-like aria-pressed="false" aria-label="لايك">${icon("favorite")}</button>`}
                <span class="resource-like__count" data-like-count>0</span>
              </div>
              <span class="resource-card__format mono">${e(extension)}</span>
            </div>
          </header>
          <p class="resource-card__subject text-mu">${e(resource.subject?.name || store.getSubjectName(resource.subject?.id))}</p>
        </div>

        <div class="resource-card__tags">
          ${resource.parentResourceId ? `<span class="resource-card__relationship">${icon("link")} ملف مرتبط</span>` : ""}
          <span class="${categoryTagClass(resource.category)}">${e(categoryLabel(resource.category))}</span>
          ${academicYear ? `<span class="tag">${e(academicYear)}</span>` : ""}
        </div>

        <div class="resource-card__meta">
          <div class="grid gap-1">
            ${resource.uploader?.id ? `<a class="resource-card__author" href="#profile/${encodeURIComponent(resource.uploader.id)}">${icon("person")} <span>${e(resource.uploader.fullName)}</span></a>` : `<span></span>`}
            ${resource.approvedBy?.id ? `<a class="resource-card__author text-xs" href="#profile/${encodeURIComponent(resource.approvedBy.id)}">${icon("verified")} <span>وافق: ${e(resource.approvedBy.fullName || "الأدمن")}</span></a>` : ""}
          </div>
          <span class="resource-card__filemeta mono" dir="ltr">${resource.externalUrl ? "Google Drive" : utils.formatFileSize(resource.fileSize)} · ${e((resource.uploadedAt || "").slice(0, 10))}</span>
        </div>
        <footer class="resource-card__footer">
          <div class="resource-card__actions">
            <div class="resource-card__primary">
              ${resource.externalUrl ? "" : `<button class="btn" onclick="App.openFile('${resource.id}', true)">${icon("download")} تحميل</button>`}
              <a class="btn2" href="${detailPath}">${icon("open_in_new")} فتح</a>
              <button type="button" class="btn2" data-card-review="${e(resource.id)}" data-tooltip="اكتب أو شوف التقييمات">${icon("rate_review")} تقييم</button>
            </div>
            <div class="resource-card__tools">
              <button class="resource-icon-button" data-tooltip="معلومات الملف" aria-label="معلومات الملف" onclick="App.showResourceInfo('${resource.id}')">${icon("info")}</button>
              <button class="resource-icon-button" data-tooltip="مشاركة" aria-label="مشاركة" onclick="App.shareFile('${resource.id}')">${icon("share")}</button>
              ${showManage ? `<a class="resource-icon-button" data-tooltip="تعديل" aria-label="تعديل" href="#file/${resource.id}/edit">${icon("edit")}</a>
                <button class="resource-icon-button resource-icon-button--delete" data-tooltip="حذف" aria-label="حذف" onclick="App.deleteOwnResource('${resource.id}', '${resource.parentResourceId || ""}', this)">${icon("delete")}</button>` : ""}
            </div>
          </div>
        </footer>
      </article>
    `;
  }

  function resourceFilterDropdownHtml(key, label, allLabel, options, currentValue, iconName = "") {
    const items = [{ value: "all", label: allLabel }, ...options];
    const selected = items.find((item) => String(item.value) === String(currentValue)) || items[0];
    const isFiltered = String(currentValue) !== "all";
    const isOpen = openResourceFilterMenu === key;
    const menuId = `resource-filter-menu-${key}`;

    return `
      <div class="subject-filter ${isOpen ? "is-open" : ""}" data-filter-menu="${e(key)}">
        <button type="button"
          class="subject-filter__trigger ${isFiltered ? "is-active" : ""}"
          aria-expanded="${isOpen ? "true" : "false"}"
          aria-haspopup="listbox"
          aria-controls="${menuId}"
          onclick="App.toggleResourceFilterMenu('${e(key)}')">
          <span class="subject-filter__label">${iconName ? `<span class="subject-filter__icon" aria-hidden="true">${icon(iconName)}</span>` : ""}${e(label)}${isFiltered ? `<span class="subject-filter__selected">${e(selected.badge || selected.label)}</span>` : ""}</span>
          <span class="subject-filter__chevron" aria-hidden="true">${icon("expand_more")}</span>
        </button>
        <div id="${menuId}" class="subject-filter__menu" role="listbox" aria-label="${e(label)}" ${isOpen ? "" : "hidden"}>
          ${items.map((item) => {
            const active = String(currentValue) === String(item.value);
            return `
              <button type="button"
                class="subject-filter__option ${active ? "is-active" : ""}"
                role="option"
                aria-selected="${active ? "true" : "false"}"
                onclick="App.selectResourceFilter('${e(key)}','${e(item.value)}')">
                <span class="subject-filter__option-text">
                  <span class="subject-filter__option-label">${e(item.label)}</span>
                  ${item.subtitle ? `<span class="subject-filter__option-sub">${e(item.subtitle)}</span>` : ""}
                </span>
                ${active ? `<span class="subject-filter__check" aria-hidden="true">${icon("check")}</span>` : ""}
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function resourceSubjectDropdownOptionsHtml(query = "") {
    const subjects = store.getState().subjects || [];
    const currentId = String(store.resourceFilters.subjectId || "all");
    const matches = query.trim()
      ? smartSearch(query, subjects, (subject) => [subject.name, subject.code || ""])
      : [...subjects].sort((a, b) => String(a.name).localeCompare(String(b.name), "ar"));

    const allActive = currentId === "all";
    const allButton = `
      <button type="button"
        class="subject-filter__option ${allActive ? "is-active" : ""}"
        role="option"
        aria-selected="${allActive ? "true" : "false"}"
        onclick="App.selectResourceFilter('subjectId','all')">
        <span class="subject-filter__option-text">
          <span class="subject-filter__option-label">كل المواد</span>
        </span>
        ${allActive ? `<span class="subject-filter__check" aria-hidden="true">${icon("check")}</span>` : ""}
      </button>
    `;

    if (!matches.length && query.trim()) {
      return `${allButton}<div class="subject-filter__empty">لا توجد مادة مطابقة</div>`;
    }

    return allButton + matches.map((subject) => {
      const active = String(subject.id) === currentId;
      return `
        <button type="button"
          class="subject-filter__option ${active ? "is-active" : ""}"
          role="option"
          aria-selected="${active ? "true" : "false"}"
          onclick="App.selectResourceFilter('subjectId','${e(subject.id)}')">
          <span class="subject-filter__option-text">
            <span class="subject-filter__option-label">${e(subject.name)}</span>
            ${subject.code ? `<span class="subject-filter__option-sub">${e(subject.code)}</span>` : ""}
          </span>
          ${active ? `<span class="subject-filter__check" aria-hidden="true">${icon("check")}</span>` : ""}
        </button>
      `;
    }).join("");
  }

  function resourceSubjectSearchHtml() {
    const state = store.getState();
    const currentId = String(store.resourceFilters.subjectId || "all");
    const selectedSubject = currentId === "all"
      ? null
      : state.subjects.find((subject) => String(subject.id) === currentId);
    const isOpen = openResourceFilterMenu === "subjectId";
    const menuId = "resource-filter-menu-subjectId";

    return `
      <div class="subject-filter resource-subject-search ${isOpen ? "is-open" : ""}" data-filter-menu="subjectId">
        <label class="page-search page-search--compact resource-subject-search__field">
          <span class="page-search__icon" aria-hidden="true">${icon("menu_book")}</span>
          <input id="resource-subject-search"
            class="page-search__input"
            type="search"
            autocomplete="off"
            aria-label="ابحث باسم المادة أو كودها"
            aria-haspopup="listbox"
            aria-expanded="${isOpen ? "true" : "false"}"
            aria-controls="${menuId}"
            placeholder="ابحث باسم المادة..."
            value="${e(selectedSubject?.name || "")}"
            onfocus="App.openResourceSubjectSearch()"
            oninput="App.filterResourceSubjectMenu(this.value)">
        </label>
        <div id="${menuId}" class="subject-filter__menu subject-filter__menu--searchable" role="listbox" aria-label="المادة" ${isOpen ? "" : "hidden"}>
          <div id="resource-filter-subject-options" class="subject-filter__options">
            ${resourceSubjectDropdownOptionsHtml(resourceSubjectSearchQuery)}
          </div>
        </div>
      </div>
    `;
  }

  function renderResourceFiltersBar() {
    const filters = store.resourceFilters;
    const deptItems = store.getUniqueSpecializations().map((sp) => ({
      value: sp.id,
      label: sp.code,
      subtitle: sp.name && sp.name !== sp.code ? sp.name : "",
    }));
    const yearItems = config.YEARS.map((value) => ({ value, label: value }));
    const termItems = config.TERMS.map((value) => ({ value, label: value }));
    const categoryItems = config.CATEGORIES.map((item) => ({ value: item.value, label: item.label }));
    return `
      ${resourceFilterDropdownHtml("dept", "تخصصات", "كل التخصصات", deptItems, filters.dept, "school")}
      ${resourceFilterDropdownHtml("year", "السنة الدراسية", "كل السنوات", yearItems, filters.year, "calendar_today")}
      ${resourceFilterDropdownHtml("term", "الفصل الدراسي", "كل الفصول", termItems, filters.term, "date_range")}
      ${resourceFilterDropdownHtml("category", "النوع", "كل الأنواع", categoryItems, filters.category, "category")}
    `;
  }

  function localizedAcademicFilter(value) {
    return String(value || "")
      .replace(/^Year (\d+)$/, "السنة $1")
      .replace(/^Semester (\d+)$/, "الفصل $1");
  }

  function renderActiveResourceFilters() {
    const filters = store.resourceFilters;
    const active = [];
    const specializations = store.getUniqueSpecializations();
    const selectedSpecialization = specializations.find((item) => String(item.id) === String(filters.dept));
    const selectedSubject = store.getState().subjects.find((item) => String(item.id) === String(filters.subjectId));
    const selectedCategory = config.CATEGORIES.find((item) => String(item.value) === String(filters.category));
    const chip = (key, label, value) => `
      <button type="button" class="resource-active-chip" aria-label="إزالة فلتر ${e(label)}" onclick="App.clearResourceFilter('${e(key)}')">
        <span class="resource-active-chip__label">${e(label)}</span>
        <strong>${e(value)}</strong>
        <span class="resource-active-chip__remove" aria-hidden="true">${icon("close")}</span>
      </button>`;

    if (filters.dept !== "all") active.push(chip("dept", "التخصص", selectedSpecialization?.name || selectedSpecialization?.code || "التخصص"));
    if (filters.year !== "all") active.push(chip("year", "السنة", localizedAcademicFilter(filters.year)));
    if (filters.term !== "all") active.push(chip("term", "الفصل", localizedAcademicFilter(filters.term)));
    if (filters.subjectId !== "all") active.push(chip("subjectId", "المادة", selectedSubject?.name || "المادة"));
    if (filters.category !== "all") active.push(chip("category", "النوع", selectedCategory?.label || filters.category));
    if (String(filters.query || "").trim()) active.push(chip("query", "بحث الملف", filters.query.trim()));

    if (!active.length) return `<p class="resource-active-filters__hint">استخدم البحث أو الفلاتر للوصول لملفك بسرعة.</p>`;
    return `<div class="resource-active-filters__chips">${active.join("")}
      <button type="button" class="resource-active-filters__clear" onclick="App.resetResourceFilters()">مسح الكل</button>
    </div>`;
  }

  function resourceEmptyStateHtml() {
    const filters = store.resourceFilters;
    const hasActive = Boolean(String(filters.query || "").trim()) || ["dept", "year", "term", "subjectId", "category"].some((key) => filters[key] !== "all");
    return `
      <section class="resource-empty-state card col-span-full" aria-live="polite">
        <span class="resource-empty-state__icon" aria-hidden="true">${icon(hasActive ? "search_off" : "folder_open")}</span>
        <h2>${hasActive ? "مفيش ملفات مطابقة" : "مفيش ملفات متاحة حاليًا"}</h2>
        <p>${hasActive ? "جرّب تغيّر البحث أو شيل فلتر من الفلاتر المختارة." : "لما ملفات المواد تتضاف، هتلاقيها هنا."}</p>
        ${hasActive ? `<button type="button" class="btn2" onclick="App.resetResourceFilters()">${icon("restart_alt")} عرض كل الملفات</button>` : ""}
      </section>`;
  }

  function toggleResourceFilterMenu(key) {
    const nextOpen = openResourceFilterMenu === key ? null : key;
    openResourceFilterMenu = nextOpen;
    document.querySelectorAll(".subject-filter[data-filter-menu]").forEach((wrap) => {
      const isCurrent = wrap.getAttribute("data-filter-menu") === nextOpen;
      const trigger = wrap.querySelector(".subject-filter__trigger");
      const subjectInput = wrap.querySelector("#resource-subject-search");
      const menu = wrap.querySelector(".subject-filter__menu");
      wrap.classList.toggle("is-open", isCurrent);
      wrap.classList.remove("is-align-end");
      if (trigger) trigger.setAttribute("aria-expanded", String(isCurrent));
      if (subjectInput) subjectInput.setAttribute("aria-expanded", String(isCurrent));
      if (menu) {
        menu.hidden = !isCurrent;
        menu.style.left = "";
        menu.style.right = "";
        menu.style.insetInlineStart = "";
        menu.style.insetInlineEnd = "";
        if (isCurrent) {
          const viewportW = document.documentElement.clientWidth || window.innerWidth;
          const edgeGap = 12;
          const wrapRect = wrap.getBoundingClientRect();
          const menuWidth = menu.offsetWidth;
          let desiredLeft = wrapRect.right - menuWidth;
          if (desiredLeft < edgeGap) desiredLeft = wrapRect.left;
          if (desiredLeft + menuWidth > viewportW - edgeGap) {
            desiredLeft = viewportW - menuWidth - edgeGap;
          }
          if (desiredLeft < edgeGap) desiredLeft = edgeGap;
          menu.style.right = "auto";
          menu.style.left = `${Math.round(desiredLeft - wrapRect.left)}px`;
        }
      }
    });
  }

  function filterResourceSubjectMenu(query) {
    resourceSubjectSearchQuery = String(query ?? "");
    const list = document.getElementById("resource-filter-subject-options");
    if (list) list.innerHTML = resourceSubjectDropdownOptionsHtml(resourceSubjectSearchQuery);
  }

  function openResourceSubjectSearch() {
    if (openResourceFilterMenu !== "subjectId") toggleResourceFilterMenu("subjectId");
  }

  function selectResourceFilter(key, value) {
    openResourceFilterMenu = null;
    if (key === "subjectId") resourceSubjectSearchQuery = "";
    setResourceFilter(key, value);
    if (key === "subjectId") {
      const selected = value === "all" ? null : store.getState().subjects.find((subject) => String(subject.id) === String(value));
      const input = document.getElementById("resource-subject-search");
      const list = document.getElementById("resource-filter-subject-options");
      const menu = document.getElementById("resource-filter-menu-subjectId");
      if (input) {
        input.value = selected?.name || "";
        input.setAttribute("aria-expanded", "false");
      }
      if (list) list.innerHTML = resourceSubjectDropdownOptionsHtml("");
      if (menu) menu.hidden = true;
      document.querySelector('.resource-subject-search[data-filter-menu="subjectId"]')?.classList.remove("is-open");
    }
    const bar = document.getElementById("resources-filters");
    if (bar) bar.innerHTML = renderResourceFiltersBar();
  }

  function render() {
    const filters = store.resourceFilters;
    const filtered = store.getFilteredResources(searchResults ?? undefined);
    const result = ui.paginate(filtered, resourcePage);
    resourcePage = result.page;

    return `
      <div class="resource-library">
        <header class="resource-library__header">
          <div class="resource-library__intro">
            <span class="resource-library__eyebrow">${icon("auto_stories")} CourseHub Library</span>
            <h1>مكتبة الملفات</h1>
            <p>كل اللي تحتاجه لمذاكرتك، مرتب وسهل تلاقيه.</p>
          </div>
          <div id="resources-count" class="resource-library__count" aria-live="polite">
            <span class="resource-library__count-icon" aria-hidden="true">${icon("folder_open")}</span>
            <span><strong>${filtered.length}</strong><small>ملف متاح</small></span>
          </div>
        </header>

        <section class="resource-explorer" aria-label="البحث والتصفية">
          <div id="resources-filters" class="resource-explorer__filters subjects-filters" role="group" aria-label="تصفية الملفات">
            ${renderResourceFiltersBar()}
          </div>
          <div class="resource-search-stack" role="group" aria-label="البحث عن الملفات">
            <label class="resource-search-field-label" for="resource-subject-search">البحث بالمادة</label>
            ${resourceSubjectSearchHtml()}
            <label class="resource-search-field-label" for="resource-title-search">البحث باسم الملف</label>
            <label class="page-search page-search--compact resource-search-field">
              <span class="page-search__icon" aria-hidden="true">${icon("search")}</span>
              <input id="resource-title-search" class="page-search__input" type="search" autocomplete="off"
                placeholder="مثال: ملخص المحاضرة..."
                aria-label="ابحث باسم الملف"
                value="${e(filters.query)}"
                oninput="App.setResourceFilter('query',this.value)">
            </label>
          </div>
        </section>

        <section class="resource-results" aria-label="نتائج الملفات">
          <div id="resources-active-filters" class="resource-active-filters">${renderActiveResourceFilters()}</div>
          <div id="resources-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${filtered.length ? result.items.map((resource) => resourceCard(resource, true)).join("") : resourceEmptyStateHtml()}
          </div>
          <div id="resources-pagination">${ui.paginationHtml(result.page, result.totalPages, "setResourcePage")}</div>
        </section>
      </div>
    `;
  }

  function refreshResourceResults() {
    const filtered = store.getFilteredResources(searchResults ?? undefined);
    const result = ui.paginate(filtered, resourcePage);
    resourcePage = result.page;
    const grid = document.getElementById("resources-grid");
    if (grid) grid.innerHTML = result.items.length
      ? result.items.map(resource => resourceCard(resource, true)).join("")
      : resourceEmptyStateHtml();
    const counter = document.getElementById("resources-count");
    if (counter) counter.innerHTML = `<span class="resource-library__count-icon" aria-hidden="true">${icon("folder_open")}</span><span><strong>${filtered.length}</strong><small>ملف متاح</small></span>`;
    const activeFilters = document.getElementById("resources-active-filters");
    if (activeFilters) activeFilters.innerHTML = renderActiveResourceFilters();
    const nav = document.getElementById("resources-pagination");
    if (nav) nav.innerHTML = ui.paginationHtml(result.page, result.totalPages, "setResourcePage");
    window.CourseHub.offline?.updateButtons();
  }

  function setResourcePage(page) {
    resourcePage = page;
    refreshResourceResults();
    document.getElementById("resources-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setResourceFilter(key, value) {
    store.resourceFilters[key] = value;
    resourcePage = 1;
    if (["query", "subjectId", "category"].includes(key)) searchResults = null;
    refreshResourceResults();

    // Searchable filters are sent to the Live API instead of relying only
    // on a local demo/search dataset. Other academic filters remain local.
    if (["query", "subjectId", "category"].includes(key)) {
      if (location.hash.startsWith("#resources")) {
        searchSequence += 1; // Invalidate any in-flight search using older filters.
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(runLiveSearch, key === "query" ? 300 : 0);
        return;
      }
    }

  }

  function clearResourceFilter(key) {
    const value = key === "query" ? "" : "all";
    if (key === "query") {
      const input = document.getElementById("resource-title-search");
      if (input) input.value = "";
      setResourceFilter(key, value);
      return;
    }
    selectResourceFilter(key, value);
  }

  async function runLiveSearch() {
    const requestId = ++searchSequence;
    const filters = store.resourceFilters;
    const query = String(filters.query || "").trim();
    const subjectId = filters.subjectId !== "all" ? filters.subjectId : undefined;
    const category = filters.category !== "all" ? filters.category : undefined;

    try {
      if (!query && !subjectId && !category) {
        if (requestId !== searchSequence) return;
        searchResults = null;
        refreshResourceResults();
        return;
      }
      const resources = [];
      let page = 1;
      let totalPages = 1;
      do {
        const result = await api.searchResources({ query, subjectId, category, page, pageSize: 50, order: "desc" });
        if (requestId !== searchSequence) return;
        resources.push(...(Array.isArray(result) ? result : result?.items || []));
        totalPages = Number(result?.totalPages) || 1;
        page++;
      } while (page <= totalPages);
      searchResults = resources;
      refreshResourceResults();
    } catch (error) {
      if (requestId === searchSequence) {
        utils.toast(error?.message || "تعذر البحث في الملفات", "err");
      }
    }
  }

  async function resetResourceFilters() {
    if (searchTimer) clearTimeout(searchTimer);
    searchSequence += 1;
    resourcePage = 1;
    searchResults = null;
    openResourceFilterMenu = null;
    resourceSubjectSearchQuery = "";
    store.resetResourceFilters();
    utils.refresh();
    try {
      await data.loadResources();
      utils.refresh();
    } catch (error) {
      utils.toast(error?.message || "تعذر تحميل الملفات", "err");
    }
  }

  async function openFile(id, download = false) {
    try {
      utils.toast("جارٍ تجهيز الملف...", "info");
      const { blob, filename, contentType } = await api.downloadResource(id, !download);
      const resource = store.getState().resources.find((item) => String(item.id) === String(id));
      const candidates = [filename, resource?.fileName]
        .filter(Boolean)
        .map((name) => String(name).trim());
      const resolvedName =
        candidates.find((name) => /\.[a-z0-9]+$/i.test(name)) ||
        candidates[0] ||
        `resource-${id}`;
      const metadata = {
        fileName: resolvedName,
        contentType: resource?.contentType || contentType,
      };

      if (!download) {
        if (utils.fileExtension(resolvedName) === "pdf" || metadata.contentType?.includes("application/pdf")) {
          location.hash = `file/${encodeURIComponent(id)}`;
          return;
        }
        utils.openFilePreview(blob, resolvedName, metadata);
        return;
      }

      utils.downloadBlob(
        utils.blobWithMime(blob, resolvedName),
        resolvedName,
        false
      );
    } catch (error) {
      utils.toast(error.message || "تعذر فتح الملف", "err");
    }
  }

  return {
    render,
    renderFile,
    resourceCard,
    actions: {
      setResourceFilter,
      clearResourceFilter,
      toggleResourceFilterMenu,
      openResourceSubjectSearch,
      selectResourceFilter,
      filterResourceSubjectMenu,
      setResourcePage,
      resetResourceFilters,
      openFile,
      shareFile,
      showResourceInfo,
      downloadFilePage,
      submitRelatedFile,
      saveOwnResource,
      deleteOwnResource,
      suggestResourceSubject,
      toggleResourceSubjectOptions,
      selectResourceSubject,
    },
  };
})();
