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
  window.addEventListener("hashchange", () => {
    fileSequence++;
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
        <label>العنوان <input class="input" name="title" required maxlength="50" value="${e(resource.title)}"></label>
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
      host.className = "grid gap-4";
      host.innerHTML = `
        <section class="card grid gap-3">
          ${resource.parentResourceId ? `<a class="btn2" href="#file/${resource.parentResourceId}">الرجوع للملف الأصلي</a>` : ""}
          <div class="flex flex-wrap justify-between gap-2"><h1 class="text-2xl font-bold">${e(resource.title)}</h1>
          <button class="btn2" onclick="App.shareFile('${resource.id}')">${icon("share")} نسخ الرابط</button></div>
          <p class="text-mu">${e(resource.subject?.name || "")} · ${e(resource.uploader?.fullName || "")}</p>
          ${resource.description ? `<p>${e(resource.description)}</p>` : ""}
          <div><button type="button" class="btn2" data-resource-id="${e(resource.id)}" data-resource-title="${e(resource.title)}"
            onclick="CourseHub.reports.open(this.dataset.resourceId,this.dataset.resourceTitle)">${icon("flag")} إبلاغ عن الملف</button></div>
          ${resource.externalUrl ? `<div class="text-mu">المحتوى متاح على Google Drive.</div>
            <a class="btn" href="${e(resource.externalUrl)}" target="_blank" rel="noopener noreferrer">${icon("open_in_new")} فتح Google Drive</a>` : `
          <div id="file-preview" class="text-mu">جارٍ تجهيز المعاينة...</div>
          <div class="flex flex-wrap gap-2"><button class="btn" onclick="App.downloadFilePage('${resource.id}')">${icon("download")} تحميل</button>
          <button class="btn2" data-offline-id="${e(resource.id)}" onclick="CourseHub.offline.save(this.dataset.offlineId, this)">${icon("bookmark_add")} حفظ أوفلاين</button></div>`}
        </section>
        ${resourceEditor(resource, mode)}
        <section id="resource-questions" class="card grid gap-3">جارٍ تحميل الأسئلة...</section>
        <section id="resource-feedback" class="card grid gap-3" aria-label="اللايكات والتقييمات">جارٍ تحميل التقييمات...</section>
        ${isRelated ? "" : `<section class="card grid gap-3"><h2 class="text-xl font-bold">Related Files · ملفات مرتبطة</h2>
          <p class="text-mu">حلول أو ملفات مكملة للملف ده.</p>
          ${files.length ? `<div class="grid sm:grid-cols-2 gap-3">${files.map(f => resourceCard(f, false, true)).join("")}</div>` : `<p class="text-mu">لسه مفيش ملفات مرتبطة.</p>`}
          ${store.canUpload() ? `<details><summary class="btn2">${icon("upload")} إضافة ملف مرتبط</summary>
            <form class="grid gap-3 mt-3" onsubmit="App.submitRelatedFile(event, '${resource.id}', '${resource.subject.id}', '${e(resource.category)}')">
              <label>عنوان الملف <input class="input" name="title" required maxlength="50"></label>
              <label>وصف اختياري <textarea class="input" name="description" maxlength="1000"></textarea></label>
              ${window.CourseHub.features.upload.sourceFields()}
              <button class="btn" type="submit">إضافة المحتوى المرتبط</button>
            </form></details>` : `<p class="text-mu">سجّل الدخول عشان تضيف ملف مرتبط.</p>`}
        </section>`}`;
      window.CourseHub.questions?.mount(host.querySelector("#resource-questions"), resource.id);
      window.CourseHub.feedback?.mount(host.querySelector("#resource-feedback"), resource.id);
      if (resource.externalUrl) return;
      const preview = document.getElementById("file-preview");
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
        utils.toast("اترسل طلب نشر الرابط المرتبط للمراجعة", "ok");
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
      utils.toast(saved ? "اترسل طلب النشر للمراجعة واتحفظت نسخة أوفلاين" : "اترسل طلب النشر للمراجعة، لكن النسخة الأوفلاين متحفظتش.", saved ? "ok" : "info");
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

  function cardTitleLines(value) {
    const title = String(value || "").trim().replace(/\s+/g, " ");
    const segment = text => typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter("ar", { granularity: "grapheme" }).segment(text), part => part.segment)
      : Array.from(text);
    const chars = segment(title);
    let split = Math.min(26, chars.length);
    if (chars.length > 26 && chars.length <= 52) {
      for (let i = 26; i >= Math.max(1, chars.length - 26); i--) {
        if (chars[i] === " ") { split = i; break; }
      }
    }
    const lines = [chars.slice(0, split).join("").trimEnd()];
    if (chars.length > 26) {
      const rest = chars.slice(split);
      while (rest[0] === " ") rest.shift();
      lines.push(rest.length > 26 ? rest.slice(0, 25).join("").trimEnd() + "…" : rest.join(""));
    }
    return lines.map(line => `<span class="resource-title__line">${e(line)}</span>`).join("");
  }

  function resourceCard(resource, showAdminActions = false, isRelated = false) {
    const fileName = resource.fileName || "file.pdf";
    const extension = resource.externalUrl ? "DRIVE" : (fileName.split(".").pop() || "PDF").toUpperCase();
    const academicYear = utils.formatAcademicYear(resource.academicYear);
    const user = store.getCurrentUser();
    const isOwner = Boolean(user?.id && resource.uploader?.id && String(user.id) === String(resource.uploader.id));
    const showManage = isOwner || (showAdminActions && store.isAdmin());
    const detailPath = `#file/${resource.id}${isRelated ? "/related" : ""}`;

    return `
      <article class="resource-card card" data-feedback-card="${e(resource.id)}">
        <header class="resource-card__header">
          <div class="resource-card__heading">
            <h3 class="resource-title font-bold text-p" title="${e(resource.title)}" aria-label="${e(resource.title)}">${cardTitleLines(resource.title)}</h3>
            <p class="resource-card__subject text-mu">${e(resource.subject?.name || store.getSubjectName(resource.subject?.id))}</p>
          </div>
          <div class="resource-card__quick">
            <div class="resource-like">
              ${isOwner ? `<span class="resource-icon-button resource-like__readonly" aria-hidden="true">${icon("favorite")}</span>` :
                `<button type="button" class="resource-icon-button card-feedback-like" data-card-like aria-pressed="false" title="لايك" aria-label="لايك">${icon("favorite")}</button>`}
              <span class="resource-like__count" data-like-count>0</span>
            </div>
            ${resource.externalUrl ? "" : `<button type="button" class="resource-icon-button" data-offline-icon data-offline-id="${e(resource.id)}" title="حفظ أوفلاين" aria-label="حفظ أوفلاين" onclick="CourseHub.offline.save(this.dataset.offlineId, this)">${icon("bookmark_add")}</button>`}
            <button type="button" class="resource-icon-button" title="إبلاغ عن الملف" aria-label="إبلاغ عن الملف"
              data-resource-id="${e(resource.id)}" data-resource-title="${e(resource.title)}"
              onclick="CourseHub.reports.open(this.dataset.resourceId,this.dataset.resourceTitle)">${icon("flag")}</button>
            <span class="resource-card__format mono">${e(extension)}</span>
          </div>
        </header>

        <div class="resource-card__tags">
          <span class="${categoryTagClass(resource.category)}">${e(categoryLabel(resource.category))}</span>
          ${academicYear ? `<span class="tag">${e(academicYear)}</span>` : ""}
        </div>

        <div class="resource-card__meta">
          ${resource.uploader?.id ? `<a class="resource-card__author" href="#profile/${encodeURIComponent(resource.uploader.id)}">${icon("person")} ${e(resource.uploader.fullName)}</a>` : ""}
          <span class="mono text-xs text-mu" dir="ltr">${resource.externalUrl ? "Google Drive" : utils.formatFileSize(resource.fileSize)} · ${e((resource.uploadedAt || "").slice(0, 10))}</span>
        </div>
        <footer class="resource-card__footer">
          <div class="resource-card__actions">
            <div class="resource-card__primary">
              <a class="btn2" href="${detailPath}">${icon("open_in_new")} فتح</a>
              ${resource.externalUrl ? "" : `<button class="btn" onclick="App.openFile('${resource.id}', true)">${icon("download")} تحميل</button>`}
              <button type="button" class="btn2" data-card-review="${e(resource.id)}" title="اكتب أو شوف الريفيوهات">${icon("rate_review")} ريفيو</button>
            </div>
            <div class="resource-card__tools">
              ${showManage ? `<button class="resource-icon-button resource-icon-button--delete" title="حذف" aria-label="حذف" onclick="App.deleteOwnResource('${resource.id}', '${resource.parentResourceId || ""}', this)">${icon("delete")}</button>
                <a class="resource-icon-button" title="تعديل" aria-label="تعديل" href="#file/${resource.id}/edit">${icon("edit")}</a>` : ""}
              <button class="resource-icon-button" title="مشاركة" aria-label="مشاركة" onclick="App.shareFile('${resource.id}')">${icon("share")}</button>
              <button class="resource-icon-button" title="معلومات الملف" aria-label="معلومات الملف" onclick="App.showResourceInfo('${resource.id}')">${icon("info")}</button>
            </div>
          </div>
        </footer>
      </article>
    `;
  }

  function render() {
    const state = store.getState();
    const filters = store.resourceFilters;
    const filtered = store.getFilteredResources(searchResults ?? undefined);
    const result = ui.paginate(filtered, resourcePage);
    resourcePage = result.page;

    const deptOptions = ui.optionsHtml(
      [{ value: "all", label: "كل التخصصات" }, ...store.getUniqueSpecializations().map((sp) => ({ value: sp.id, label: sp.code }))],
      filters.dept
    );
    const yearOptions = ui.optionsHtml(
      ["all", ...config.YEARS].map((value) => ({ value, label: value === "all" ? "كل السنوات" : value })),
      filters.year
    );
    const termOptions = ui.optionsHtml(
      ["all", ...config.TERMS].map((value) => ({ value, label: value === "all" ? "كل الفصول" : value })),
      filters.term
    );
    const selectedSubject = filters.subjectId === "all"
      ? null
      : state.subjects.find((subject) => String(subject.id) === String(filters.subjectId));
    const subjectFilterValue = selectedSubject
      ? `${selectedSubject.code ? selectedSubject.code + " · " : ""}${selectedSubject.name}`
      : "";
    const subjectFilterPlaceholder = selectedSubject ? "ابحث عن مادة أخرى..." : "كل المواد — ابحث باسم المادة";
    const categoryOptions = ui.optionsHtml(
      [{ value: "all", label: "كل الأنواع" }, ...config.CATEGORIES],
      filters.category
    );

    return `
      <div class="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h1 class="text-2xl font-extrabold">مكتبة الملفات</h1>
          <p id="resources-count" class="text-xs text-mu mt-1">${filtered.length} ملف متاح</p>
        </div>
        <div class="flex gap-2">
          <input class="input !w-52" placeholder="ابحث في الملفات..." value="${e(filters.query)}" oninput="App.setResourceFilter('query',this.value)">
          <button class="btn2" onclick="App.resetResourceFilters()">${icon("refresh")} إعادة تعيين</button>
        </div>
      </div>

      <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
        ${ui.field("التخصص", `<select class="input" onchange="App.setResourceFilter('dept',this.value)">${deptOptions}</select>`)}
        ${ui.field("السنة", `<select class="input" onchange="App.setResourceFilter('year',this.value)">${yearOptions}</select>`)}
        ${ui.field("الفصل", `<select class="input" onchange="App.setResourceFilter('term',this.value)">${termOptions}</select>`)}
        ${ui.field("المادة", `
          <div class="resource-subject-picker">
            <input id="resource-subject-search" class="input" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off"
              value="${e(subjectFilterValue)}" placeholder="${subjectFilterPlaceholder}"
              oninput="App.suggestResourceSubject(this,this.value)" onfocus="App.suggestResourceSubject(this,this.value)"
              onkeydown="if(event.key==='Escape'){this.closest('.resource-subject-picker').querySelector('.smart-list').hidden=true;this.setAttribute('aria-expanded','false')}">
            <button type="button" class="smart-toggle" aria-label="عرض المواد" onclick="App.toggleResourceSubjectOptions()">${icon("expand_more")}</button>
            <ul class="smart-list" role="listbox" hidden></ul>
          </div>`)}
        ${ui.field("النوع", `<select class="input" onchange="App.setResourceFilter('category',this.value)">${categoryOptions}</select>`)}
      </div>

      <div id="resources-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${filtered.length
          ? result.items.map((resource) => resourceCard(resource, true)).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد ملفات مطابقة.</div>`}
      </div>
      <div id="resources-pagination">${ui.paginationHtml(result.page, result.totalPages, "setResourcePage")}</div>
    `;
  }

  function refreshResourceResults() {
    const filtered = store.getFilteredResources(searchResults ?? undefined);
    const result = ui.paginate(filtered, resourcePage);
    resourcePage = result.page;
    const grid = document.getElementById("resources-grid");
    if (grid) grid.innerHTML = result.items.length
      ? result.items.map(resource => resourceCard(resource, true)).join("")
      : `<div class="card text-center text-mu py-12 col-span-full">لا توجد ملفات مطابقة.</div>`;
    const counter = document.getElementById("resources-count");
    if (counter) counter.textContent = `${filtered.length} ملف متاح`;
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
