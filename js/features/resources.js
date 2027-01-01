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
    if (window.CourseHub.router?.currentRoute?.() !== "file") window.CourseHub.notes?.unmount();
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
      const field = document.createElement("textarea");
      field.value = link.href;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.insetInlineStart = "-9999px";
      field.style.opacity = "0";
      document.body.append(field);
      field.focus();
      field.select();
      field.setSelectionRange(0, field.value.length);
      let copied = false;
      try { copied = document.execCommand("copy"); } catch (_) { copied = false; }
      field.remove();
      utils.toast(copied ? "تم نسخ رابط الملف" : "تعذر نسخ الرابط، حاول تاني.", copied ? "ok" : "err");
    }
  }

  async function showResourceInfo(id) {
    try {
      const resource = window.CourseHub.data?.isLocalPreview
        ? store.getState().resources.find(item => String(item.id) === String(id))
        : await api.getResource(id);
      if (!resource) throw new Error("الملف غير موجود.");
      const dialog = document.createElement("dialog");
      dialog.className = "resource-info-dialog card";
      dialog.dir = "rtl";
      dialog.innerHTML = `<h2 class="text-xl font-bold">معلومات الملف</h2>
        <p><strong>${e(resource.title)}</strong></p>
        <p>المادة · ${e(resource.subject?.name || "—")}</p>
        <p>الرافع · ${resource.uploader?.id ? `<a class="text-p underline" href="#profile/${encodeURIComponent(resource.uploader.id)}">${e(resource.uploader.fullName || "—")} ${window.CourseHub.roleBadges.badge(resource.uploader)}</a>` : e(resource.uploader?.fullName || "—")}</p>
        <p>الاسم · ${e(resource.fileName || "—")}</p>
        <p>التاريخ · ${e(utils.formatDate(resource.uploadedAt))}</p>
        <button type="button" class="btn2">إغلاق</button>`;
      dialog.querySelector("button").onclick = () => dialog.close();
      dialog.querySelector("a[href^='#profile/']")?.addEventListener("click", () => dialog.close());
      dialog.addEventListener("close", () => dialog.remove(), { once: true });
      document.body.appendChild(dialog);
      dialog.showModal();
    } catch (error) { utils.toast(error.message || "تعذر عرض معلومات الملف", "err"); }
  }

  function renderFile(id, mode) {
    window.CourseHub.notes?.unmount();
    window.CourseHub.pdfPreview?.dispose();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    const sequence = ++fileSequence;
    queueMicrotask(() => loadFilePage(id, sequence, mode));
    return `<div id="file-detail" class="card text-center py-10">جارٍ تحميل الملف...</div>`;
  }

  function retryFilePage(id, mode = "") {
    const host = document.getElementById("file-detail");
    if (!host) return;
    window.CourseHub.pdfPreview?.dispose();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    const sequence = ++fileSequence;
    host.className = "file-detail-loading";
    host.textContent = "جارٍ محاولة الاتصال...";
    loadFilePage(id, sequence, mode);
  }

  function canManage(resource) {
    const user = store.getCurrentUser();
    return Boolean(user && (String(user.id) === String(resource.uploader?.id) || store.isAdmin()));
  }

  function resourceEditor(resource, mode) {
    if (!canManage(resource)) return "";
    return `<section class="file-management-section"><details class="file-management-card" ${mode === "edit" ? "open" : ""}><summary class="file-management-card__summary"><span class="file-management-card__icon" aria-hidden="true">${icon("tune")}</span><span class="file-management-card__summary-copy"><strong>إدارة الملف</strong><small>تعديل البيانات أو إرسال طلب حذف</small></span><span class="file-management-card__chevron" aria-hidden="true">${icon("expand_more")}</span></summary><div class="file-management-card__body">
      <form class="file-management-card__form mt-3" onsubmit="App.saveOwnResource(event, '${resource.id}')">
        <input type="hidden" name="subjectId" value="${resource.subject.id}">
        <label>العنوان <input class="input" name="title" required maxlength="55" value="${e(resource.title)}"></label>
        <label>الوصف <textarea class="input" name="description" maxlength="1000">${e(resource.description || "")}</textarea></label>
        <label>النوع <select class="input" name="category">${ui.optionsHtml(config.CATEGORIES, resource.category)}</select></label>
        <label>السنة <input class="input" type="number" name="academicYear" min="2000" max="${new Date().getFullYear() + 1}" value="${e(resource.academicYear || "")}"></label>
        ${resource.externalUrl ? `<label>رابط Google Drive <input class="input" type="url" name="externalUrl" required value="${e(resource.externalUrl)}"></label>
          <p class="text-mu">اتأكد إن المشاركة متاحة لأي شخص لديه الرابط.</p>` : ""}
        <button class="btn" type="submit">حفظ التعديلات</button>
      </form>
      <div class="file-management-danger"><div><strong>حذف الملف</strong><p>هيتبعت طلب للمراجعة قبل ما الملف يتحذف.</p></div><button class="btn2 btn2--danger" type="button" onclick="App.deleteOwnResource('${resource.id}', '${resource.parentResourceId || ""}', this)">${icon("delete")} إرسال طلب حذف</button></div>
      </div></details></section>`;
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
    if (!await utils.confirm("تبعت طلب حذف الملف للأدمن؟ هيفضل موجود لحد الموافقة.", {
      title: "إرسال طلب حذف", danger: true, confirmText: "إرسال الطلب",
    })) return;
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
      const resource = window.CourseHub.data?.isLocalPreview
        ? store.getState().resources.find(item => String(item.id) === String(id))
        : await api.getResource(id);
      if (!resource) throw new Error("الملف غير موجود.");
      const signedIn = Boolean(store.getCurrentUser()?.id && !store.isGuest());
      const isRelated = resource.parentResourceId != null || mode === "related";
      const headerOpenPreview = !signedIn || ["html", "htm"].includes(utils.fileExtension(resource.fileName));
      const related = isRelated || !signedIn ? [] : await api.listRelatedFiles(id);
      if (sequence !== fileSequence || !host.isConnected) return;
      const files = Array.isArray(related) ? related : [];
      const uploaderName = resource.uploader?.fullName || "طالب CourseHub";
      const uploaderLink = resource.uploader?.id
        ? `<a href="#profile/${encodeURIComponent(resource.uploader.id)}">${e(uploaderName)} ${window.CourseHub.roleBadges.badge(resource.uploader)}</a>`
        : `<strong>${e(uploaderName)}</strong>`;
      const uploadedDate = utils.formatDate(resource.uploadedAt);
      const fileMeta = [
        resource.subject?.name,
        resource.externalUrl ? "Google Drive" : utils.formatFileSize(resource.fileSize),
      ].filter(Boolean).join(" · ");

      host.className = "file-detail-layout";
      host.innerHTML = `
        <section class="file-hero-card file-post-card">
          ${resource.parentResourceId ? `<a class="file-hero-back" href="#file/${resource.parentResourceId}">${icon("arrow_forward")} الرجوع للملف الأصلي</a>` : ""}
          <header class="file-post-author"><span class="file-post-author__avatar" aria-hidden="true">${icon("person")}</span><div class="file-post-author__copy">${uploaderLink}<span>شارك ملفًا دراسيًا${uploadedDate ? ` · <time datetime="${e(resource.uploadedAt)}">${e(uploadedDate)}</time>` : ""}</span></div><span class="file-post-author__badge">${icon("school")} مورد دراسي</span></header>
          <div class="file-hero-card__headline"><span class="file-hero-card__icon" aria-hidden="true">${icon(resource.externalUrl ? "link" : "description")}</span><div class="file-hero-card__copy">
            <span class="file-hero-card__eyebrow">${e(categoryLabel(resource.category))}</span><h1>${e(resource.title)}</h1>
            <p class="file-hero-card__meta">${e(fileMeta)}</p>
          </div></div>
          ${resource.description ? `<p class="file-hero-card__description">${e(resource.description)}</p>` : ""}
          <div class="file-hero-card__action-bar"><div class="file-hero-card__primary-actions">
            ${resource.externalUrl ? `<a class="btn" href="${e(resource.externalUrl)}" target="_blank" rel="noopener noreferrer">${icon("open_in_new")} فتح Google Drive</a>` : resource.isWebOnly ? `<span class="web-only-badge">${icon("visibility")} عرض حصري داخل الموقع</span><button class="btn2 offline-save-button" data-offline-id="${e(resource.id)}" aria-pressed="false" onclick="CourseHub.offline.save(this.dataset.offlineId, this)">${icon("bookmark_add")} حفظ في ملفاتي أوفلاين</button>` : `<button class="btn" onclick="App.downloadFilePage('${resource.id}')">${icon("download")} تحميل الملف</button><button class="btn2 offline-save-button" data-offline-id="${e(resource.id)}" aria-pressed="false" onclick="CourseHub.offline.save(this.dataset.offlineId, this)">${icon("bookmark_add")} حفظ في ملفاتي أوفلاين</button>`}
          </div><div class="file-hero-card__secondary-actions">
            <button type="button" class="btn2" data-resource-id="${e(resource.id)}" data-resource-title="${e(resource.title)}" onclick="CourseHub.reports.open(this.dataset.resourceId,this.dataset.resourceTitle)">${icon("report")} إبلاغ</button>
          </div></div>
          <nav class="file-post-social-actions" aria-label="التفاعل مع الملف">
            <button type="button" data-community-target="feedback">${icon("favorite")} تفاعل</button>
            <button type="button" data-community-target="questions">${icon("forum")} سؤال أو تعليق</button>
            <button type="button" onclick="App.shareFile('${resource.id}')">${icon("share")} مشاركة</button>
          </nav>
        </section>

        ${resource.externalUrl ? "" : `
        <section class="card file-viewer-card grid gap-3 ${resource.isWebOnly ? "file-viewer-card--web-only" : ""}" aria-label="معاينة الملف">
          <div class="file-viewer-card__header ${resource.isWebOnly && headerOpenPreview ? "file-viewer-card__header--center-preview" : ""}">
            <h2 class="${headerOpenPreview ? "sr-only" : "text-lg font-bold flex items-center gap-2"}">${icon("picture_as_pdf")} <span>معاينة الملف</span></h2>
            ${headerOpenPreview ? `<button type="button" class="btn file-preview-open" data-open-html-preview>${icon("visibility")} فتح المعاينة</button>` : `<button type="button" class="btn file-preview-open" id="file-preview-toggle" aria-expanded="true" aria-controls="file-preview">${icon("visibility_off")} إخفاء المعاينة</button>`}
          </div>
          ${resource.isWebOnly ? `<p class="web-only-notice">الملف للعرض داخل الموقع فقط. تقدر تحفظه أوفلاين للمشاهدة داخل الموقع فقط بدون تنزيل.</p>` : ""}
          <div class="${resource.isWebOnly ? "web-only-preview-frame" : ""}"><div id="file-preview" class="text-mu">جارٍ تجهيز المعاينة...</div></div>
        </section>`}

        <section class="file-community-section" aria-labelledby="file-community-title"><header class="file-detail-section-heading"><span class="file-detail-section-heading__icon" aria-hidden="true">${icon("forum")}</span><div><h2 id="file-community-title">التفاعل والنقاش</h2><p>شارك رأيك أو اسأل عن نقطة في المحتوى.</p></div></header>
        <div class="file-community-grid">
          <section id="resource-feedback" class="card file-community-card" aria-label="اللايكات والتقييمات">جارٍ تحميل التقييمات...</section>
          <section id="resource-questions" class="card file-community-card">${signedIn ? "جارٍ تحميل الأسئلة..." : `<header class="file-community-card__intro"><h2>${icon("forum")} الأسئلة والتعليقات</h2><p>اطّلع على أسئلة الطلاب والنقاش حول الملف.</p></header><button type="button" class="btn2" data-show-questions>${icon("visibility")} عرض الأسئلة والتعليقات</button>`}</section>
        </div>
        </section>

        ${resourceEditor(resource, mode)}
        ${isRelated ? "" : `<section class="card file-related-section"><header class="file-detail-section-heading"><span class="file-detail-section-heading__icon" aria-hidden="true">${icon("folder_copy")}</span><div><h2>ملفات مرتبطة</h2><p>حلول ومراجع بتكمّل الملف ده.</p></div></header>
          ${!signedIn ? `<div data-related-content><button type="button" class="btn2" data-show-related>${icon("folder_copy")} عرض الملفات المرتبطة</button></div>` : files.length ? `<div class="grid sm:grid-cols-2 gap-3">${files.map(f => resourceCard(f, false, true)).join("")}</div>` : `<p class="text-mu">لسه مفيش ملفات مرتبطة.</p>`}
          ${store.canUpload() ? `<details class="file-related-add"><summary class="btn2 btn2--success">${icon("upload")} إضافة ملف مرتبط</summary>
            <form class="grid gap-3 mt-3" onsubmit="App.submitRelatedFile(event, '${resource.id}', '${resource.subject.id}', '${e(resource.category)}')">
              <label>عنوان الملف <input class="input" name="title" required maxlength="55"></label>
              <label>وصف اختياري <textarea class="input" name="description" maxlength="1000"></textarea></label>
              ${window.CourseHub.features.upload.sourceFields()}
              <button class="btn" type="submit">إضافة المحتوى المرتبط</button>
          </form></details>` : ""}
        </section>`}`;
      if (signedIn) {
        window.CourseHub.questions?.mount(host.querySelector("#resource-questions"), resource.id);
        window.CourseHub.feedback?.mount(host.querySelector("#resource-feedback"), resource.id);
      } else {
        window.CourseHub.feedback?.mountSummary(host.querySelector("#resource-feedback"), resource.id);
        const questions = host.querySelector("#resource-questions");
        questions?.querySelector("[data-show-questions]")?.addEventListener("click", () => window.CourseHub.questions?.mount(questions, resource.id));
        const relatedButton = host.querySelector("[data-show-related]");
        relatedButton?.addEventListener("click", async () => {
          const content = relatedButton.parentElement;
          relatedButton.disabled = true;
          try {
            const result = window.CourseHub.data?.isLocalPreview ? [] : await api.listRelatedFiles(resource.id);
            if (!content.isConnected) return;
            const items = Array.isArray(result) ? result : [];
            content.innerHTML = items.length ? `<div class="grid sm:grid-cols-2 gap-3">${items.map(f => resourceCard(f, false, true)).join("")}</div>` : `<p class="text-mu">لسه مفيش ملفات مرتبطة.</p>`;
          } catch (_) { relatedButton.disabled = false; utils.toast("تعذر تحميل الملفات المرتبطة.", "err"); }
        });
      }
      host.querySelectorAll("[data-community-target]").forEach(button => button.addEventListener("click", () => {
        const target = button.dataset.communityTarget === "feedback" ? host.querySelector("#resource-feedback") : host.querySelector("#resource-questions");
        target?.querySelector("[data-show-feedback], [data-show-questions]")?.click();
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      }));
      window.CourseHub.notes?.mount(resource.id, resource.title);
      if (resource.externalUrl) return;
      const preview = document.getElementById("file-preview");
      const openPreviewButton = host.querySelector("[data-open-html-preview]");
      const previewToggle = document.getElementById("file-preview-toggle");
      if (preview && previewToggle) {
        previewToggle.onclick = () => {
          const nextOpen = preview.hidden;
          preview.hidden = !nextOpen;
          previewToggle.setAttribute("aria-expanded", String(nextOpen));
          previewToggle.innerHTML = `${icon(nextOpen ? "visibility_off" : "visibility")} ${nextOpen ? "إخفاء المعاينة" : "فتح المعاينة"}`;
        };
        if (resource.isWebOnly && signedIn) {
          const frameWrap = preview.closest(".web-only-preview-frame") || preview;
          utils.applyWebOnlyProtection?.(frameWrap);
        }
      }
      if (!signedIn) {
        preview.hidden = true;
        openPreviewButton?.addEventListener("click", () => App.openFile(resource.id));
        return;
      }
      const ext = utils.fileExtension(resource.fileName);
      if (["html", "htm"].includes(ext)) {
        if (!resource.isWebOnly) window.CourseHub.offline?.rememberViewed(resource).catch(() => {});
        preview.hidden = true;
        openPreviewButton?.addEventListener("click", async (event) => {
          const btn = event.currentTarget;
          btn.disabled = true;
          try {
            utils.toast("جارٍ تجهيز الملف...", "info");
            const { blob, filename, contentType } = await api.downloadResource(resource.id, true);
            const resolvedName = resource.fileName || filename || `resource-${resource.id}.html`;
            utils.openHtmlPreview(blob, resolvedName, {
              id: resource.id,
              title: resource.title,
              fileName: resolvedName,
              contentType: resource.contentType || contentType,
              isWebOnly: Boolean(resource.isWebOnly),
            });
          } catch (err) {
            utils.toast(err?.message || "تعذر فتح معاينة الملف.", "err");
          } finally {
            btn.disabled = false;
          }
        });
        return;
      }
      try {
        const { blob } = await api.downloadResource(resource.id, true);
        if (sequence !== fileSequence || !preview.isConnected) return;
        if (!resource.isWebOnly) window.CourseHub.offline?.rememberViewed(resource, blob).catch(() => {});
        if (ext === "pdf") {
          await window.CourseHub.pdfPreview.mount(preview, blob);
          return;
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(utils.blobWithMime(blob, resource.fileName));
        const element = document.createElement(["jpg", "jpeg", "png", "webp"].includes(ext) ? "img" : "iframe");
        element.src = previewUrl;
        element.title = resource.title;
        if (resource.isWebOnly) element.draggable = false;
        element.style.cssText = element.tagName === "IMG" ? "max-width:100%;max-height:70vh" : "width:100%;height:70vh;border:0";
        preview.replaceChildren(element);
      } catch (_) { if (preview.isConnected) preview.textContent = "تعذر عرض المعاينة. تقدر تحمّل الملف."; }
    } catch (error) {
      if (host.isConnected && sequence === fileSequence) {
        if (error?.code === "network_error" || error?.status === 0) {
          host.className = "file-connection-state";
          host.innerHTML = `
            <section class="wifi-retry-card" role="alert">
              <span class="i wifi-retry-card__icon" aria-hidden="true">wifi_off</span>
              <h2 class="wifi-retry-card__title">انت فاصل</h2>
              <p class="wifi-retry-card__message">تعذر الاتصال بالخادم. اتأكد من اتصالك بالإنترنت وحاول تاني.</p>
              <button class="wifi-retry-card__button" type="button" data-resource-id="${e(id)}" data-resource-mode="${e(mode || "")}">حاول تاني</button>
            </section>`;
          host.querySelector(".wifi-retry-card__button")?.addEventListener("click", event => {
            retryFilePage(event.currentTarget.dataset.resourceId, event.currentTarget.dataset.resourceMode);
          });
        } else {
          host.className = "card text-center py-10";
          host.textContent = error.message || "تعذر تحميل الملف";
        }
      }
    }
  }

  async function downloadFilePage(id) {
    if (!await window.CourseHub.dialogs.requireLogin("تحمّل الملف")) return;
    const resource = store.getState().resources.find((item) => String(item.id) === String(id));
    if (resource?.isWebOnly) return utils.toast("الملف متاح للمعاينة داخل الموقع فقط.", "err");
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
      const published = store.isAdmin();
      const details = { title: form.title.value.trim(), subject: store.getSubjectName(subjectId) };
      utils.toast(published ? "تم نشر الملف المرتبط مباشرة" : "اترسل طلب النشر للمراجعة", "ok");
      utils.refresh();
      // Offline storage is optional and must not hold up the completed upload.
      void window.CourseHub.offline?.rememberUpload(file, result, details).then(saved => {
        if (!saved) utils.toast("الملف اترفع، لكن النسخة الأوفلاين متحفظتش.", "info");
      }).catch(() => utils.toast("الملف اترفع، لكن النسخة الأوفلاين متحفظتش.", "info"));
    } catch (error) { utils.toast(error.message || "تعذر رفع الملف", "err"); }
    finally { utils.setLoading(button, false); }
  }

  // Keep the same fuzzy matching used by the upload form so typos and partial
  // course names still surface the closest subject choices.
  const SUBJECT_SEARCH_ALIASES = {
    cloud: ["كلاود", "كلود", "clod", "klawd", "kloud"],
    data: ["دا", "داتا", "deta"],
    "data structures": ["داتا ستركتشرز", "داتا ستراكشرز", "داتا ستركتشر", "داتا ستراكشر", "data structure", "datastructures", "datastructure", "danters", "دانترز"],
    database: ["داتابيز", "داتا بيز", "داتا بيس", "قواعد البيانات", "databse"],
    "artificial intelligence": ["ذكاء اصطناعي", "ذكاء صناعي", "ارتيفيشال انتليجنس", "artifical intelligence"],
    "computer networks": ["شبكات الكمبيوتر", "شبكات الحاسب", "شبكات", "كمبيوتر نتوركس"],
  };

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

  function englishToArabic(value) {
    let text = normalize(value).replace(/[^a-z0-9]+/g, " ").trim();
    const groups = [
      [/tion/g, "شن"], [/sion/g, "جن"], [/cture/g, "كتشر"], [/sh/g, "ش"],
      [/ch/g, "تش"], [/th/g, "ث"], [/ph/g, "ف"], [/qu/g, "ك"],
      [/ou/g, "او"], [/oo/g, "و"], [/ee|ea/g, "ي"], [/ng/g, "نج"],
    ];
    for (const [pattern, replacement] of groups) text = text.replace(pattern, replacement);
    const letters = { a: "ا", b: "ب", c: "ك", d: "د", e: "ي", f: "ف", g: "ج", h: "ه", i: "ي", j: "ج", k: "ك", l: "ل", m: "م", n: "ن", o: "و", p: "ب", q: "ك", r: "ر", s: "س", t: "ت", u: "و", v: "ف", w: "و", x: "كس", y: "ي", z: "ز" };
    return [...text].map((char) => letters[char] || char).join("");
  }

  function arabicToEnglish(value) {
    const letters = { ا: "a", ب: "b", ت: "t", ث: "th", ج: "j", ح: "h", خ: "kh", د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh", ص: "s", ض: "d", ط: "t", ظ: "z", ع: "a", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w", ي: "y", ء: "", ؤ: "w", ئ: "y" };
    return [...normalize(value)].map((char) => letters[char] ?? char).join("");
  }

  function searchForms(value) {
    const normalized = normalize(value);
    const forms = [normalized];
    if (/[\u0600-\u06ff]/i.test(normalized)) forms.push(normalize(arabicToEnglish(normalized)));
    if (/[a-z]/i.test(normalized)) forms.push(normalize(englishToArabic(normalized)));
    return [...new Set(forms.filter(Boolean))];
  }

  function subjectSearchTexts(subject) {
    const name = normalize(subject.name || "");
    const aliases = Object.entries(SUBJECT_SEARCH_ALIASES)
      .filter(([canonical]) => name.includes(canonical))
      .flatMap(([, values]) => values);
    return [subject.name || "", subject.code || "", englishToArabic(subject.name || ""), ...aliases];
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
    const normalizedQueries = searchForms(query);
    if (!normalizedQueries.length) return [];
    const maxScore = Math.max(...normalizedQueries.map((value) => value.length)) < 3 ? 0 : threshold;
    return subjects
      .map((subject) => ({
        subject,
        score: Math.min(...normalizedQueries.flatMap((normalizedQuery) => getTexts(subject).map((text) => windowScore(normalizedQuery, normalize(text))))),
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
      ? smartSearch(query, subjects, subjectSearchTexts)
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
    return `<a class="tag tag--uploader" href="#profile/${encodeURIComponent(id)}">${e(name)} ${window.CourseHub.roleBadges.badge(resource.uploader)}</a>`;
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
    const previewManage = Boolean(window.CourseHub.data?.isLocalPreview && String(resource.id) === "1");
    const showManage = isOwner || (showAdminActions && store.isAdmin()) || previewManage;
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
              ${resource.externalUrl ? "" : `<button type="button" class="resource-icon-button resource-offline-button" data-offline-icon data-offline-id="${e(resource.id)}" data-tooltip="حفظ في ملفاتي أوفلاين" aria-label="حفظ في ملفاتي أوفلاين" aria-pressed="false" onclick="CourseHub.offline.save(this.dataset.offlineId, this)">${icon("bookmark_add")}</button>`}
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
          <span class="${categoryTagClass(resource.category)}">${e(categoryLabel(resource.category))}</span>
          ${academicYear ? `<span class="tag">${e(academicYear)}</span>` : ""}
          ${resource.isWebOnly ? `<span class="web-only-badge">${icon("visibility")} عرض حصري</span>` : ""}
        </div>

        <div class="resource-card__meta">
          <div class="grid gap-1">
            ${resource.uploader?.id ? `<a class="resource-card__author" href="#profile/${encodeURIComponent(resource.uploader.id)}">${icon("person")} <span class="resource-card__author-name">${e(resource.uploader.fullName)}</span> ${window.CourseHub.roleBadges.badge(resource.uploader)}</a>` : `<span></span>`}
            ${resource.approvedBy?.id && !resource.uploader?.adminBadge ? `<a class="resource-card__author text-xs" href="#profile/${encodeURIComponent(resource.approvedBy.id)}">${icon("verified")} <span>وافق: ${e(resource.approvedBy.fullName || "الأدمن")} ${window.CourseHub.roleBadges.badge(resource.approvedBy)}</span></a>` : ""}
          </div>
        </div>
        <footer class="resource-card__footer">
          <div class="resource-card__actions">
            <div class="resource-card__primary">
              ${resource.externalUrl || resource.isWebOnly ? "" : `<button class="btn" aria-label="تحميل" onclick="App.openFile('${resource.id}', true)">${icon("download")} تحميل</button>`}
              <a class="btn2" href="${detailPath}" aria-label="فتح الملف">${icon("open_in_new")} فتح</a>
              <button type="button" class="btn2" aria-label="التقييمات" data-card-review="${e(resource.id)}" data-tooltip="اكتب أو شوف التقييمات">${icon("rate_review")} تقييم</button>
            </div>
            <div class="resource-card__tools">
              <button class="resource-icon-button" data-tooltip="إبلاغ عن الملف" aria-label="إبلاغ عن الملف" data-resource-id="${e(resource.id)}" data-resource-title="${e(resource.title)}" onclick="CourseHub.reports.open(this.dataset.resourceId,this.dataset.resourceTitle)">${icon("report")}</button>
              <button class="resource-icon-button" data-tooltip="مشاركة" aria-label="مشاركة" onclick="App.shareFile('${resource.id}')">${icon("share")}</button>
              <button class="resource-icon-button" data-tooltip="معلومات الملف" aria-label="معلومات الملف" onclick="App.showResourceInfo('${resource.id}')">${icon("info")}</button>
              ${showManage ? previewManage ? `<button type="button" class="resource-icon-button resource-icon-button--edit" data-tooltip="تعديل" aria-label="تعديل" onclick="CourseHub.utils.toast('زر معاينة محلية', 'info')">${icon("edit")}</button>
                <button type="button" class="resource-icon-button resource-icon-button--delete" data-tooltip="حذف" aria-label="حذف" onclick="CourseHub.utils.toast('زر معاينة محلية', 'info')">${icon("delete")}</button>` : `<a class="resource-icon-button resource-icon-button--edit" data-tooltip="تعديل" aria-label="تعديل" href="#file/${resource.id}/edit">${icon("edit")}</a>
                <button class="resource-icon-button resource-icon-button--delete" data-tooltip="حذف" aria-label="حذف" onclick="App.deleteOwnResource('${resource.id}', '${resource.parentResourceId || ""}', this)">${icon("delete")}</button>` : ""}
            </div>
          </div>
          <span class="resource-card__filemeta mono" dir="ltr">${resource.externalUrl ? "Google Drive" : utils.formatFileSize(resource.fileSize)} · ${e(utils.formatDate(resource.uploadedAt))}</span>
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
    const subjects = query.trim()
      ? (store.getState().subjects || []).filter(subject => subject.isActive !== false)
      : store.getSubjectsForFilters(store.resourceFilters);
    const currentId = String(store.resourceFilters.subjectId || "all");
    const matches = query.trim()
      ? smartSearch(query, subjects, subjectSearchTexts)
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

  function isGeneralSpecialization(specialization) {
    return normalize(specialization?.code || "") === "gen" || normalize(specialization?.name || "") === "general";
  }

  function renderResourceFiltersBar() {
    const filters = store.resourceFilters;
    const earlyYearSelected = ["Year 1", "Year 2"].includes(filters.year);
    const specializations = store.getUniqueSpecializations();
    const selectedDeptIsGeneral = specializations.some((sp) => String(sp.id) === String(filters.dept) && isGeneralSpecialization(sp));
    const deptItems = specializations.filter((sp) => !earlyYearSelected || isGeneralSpecialization(sp)).map((sp) => ({
      value: sp.id,
      label: sp.code,
      subtitle: sp.name && sp.name !== sp.code ? sp.name : "",
    }));
    const yearItems = config.YEARS
      .filter((value) => filters.dept === "all" || selectedDeptIsGeneral || ["Year 3", "Year 4"].includes(value))
      .map((value) => ({ value, label: value }));
    const termItems = config.TERMS.map((value) => ({ value, label: value }));
    const categoryItems = config.FILE_FILTER_CATEGORIES
      .map((item) => ({ value: item.value, label: item.label }));
    const hasActive =
      filters.dept !== "all" ||
      filters.year !== "all" ||
      filters.term !== "all" ||
      filters.subjectId !== "all" ||
      filters.category !== "all";

    return `
      ${resourceFilterDropdownHtml("year", "السنة الدراسية", "كل السنوات", yearItems, filters.year, "calendar_today")}
      ${resourceFilterDropdownHtml("dept", "تخصصات", "كل التخصصات", deptItems, filters.dept, "school")}
      ${resourceFilterDropdownHtml("term", "الفصل الدراسي", "كل الفصول", termItems, filters.term, "date_range")}
      ${resourceFilterDropdownHtml("category", "النوع", "كل الأنواع", categoryItems, filters.category, "category")}
      ${hasActive ? `<button type="button" class="subject-filter__reset" onclick="App.resetResourceFilters()">${icon("close")} مسح الفلاتر</button>` : ""}
    `;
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
    const previousSubjectId = store.resourceFilters.subjectId;
    setResourceFilter(key, value);
    if (key === "subjectId" || previousSubjectId !== store.resourceFilters.subjectId) {
      resourceSubjectSearchQuery = "";
      const input = document.getElementById("resource-subject-search");
      const list = document.getElementById("resource-filter-subject-options");
      const menu = document.getElementById("resource-filter-menu-subjectId");
      if (input) {
        const current = store.resourceFilters.subjectId;
        const currentSubject = current === "all" ? null : store.getState().subjects.find((subject) => String(subject.id) === String(current));
        input.value = currentSubject?.name || "";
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
      <div class="mb-4">
        <h1 class="text-2xl font-extrabold">مكتبة الملفات</h1>
        <p id="resources-count" class="text-xs text-mu mt-1">${filtered.length} ملف متاح</p>
      </div>

      <div class="filters-toolbar mb-5">
        <div id="resources-filters" class="subjects-filters" role="group" aria-label="تصفية الملفات">
          ${renderResourceFiltersBar()}
        </div>
        <div class="resource-search-stack">
          ${resourceSubjectSearchHtml()}
          <label class="page-search page-search--compact">
            <span class="page-search__icon" aria-hidden="true">${icon("search")}</span>
            <input class="page-search__input" type="search" autocomplete="off"
              placeholder="ابحث باسم الملف..."
              aria-label="ابحث باسم الملف"
              value="${e(filters.query)}"
              oninput="App.setResourceFilter('query',this.value)">
          </label>
        </div>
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
    if (key === "category" && value !== "all" && !config.FILE_FILTER_CATEGORIES.some(item => item.value === value)) value = "all";
    store.resourceFilters[key] = value;
    if (key === "subjectId" && value !== "all" && !store.getSubjectsForFilters(store.resourceFilters)
      .some(subject => String(subject.id) === String(value))) {
      Object.assign(store.resourceFilters, { dept: "all", year: "all", term: "all" });
    }
    let subjectFilterChanged = false;
    if (key === "year" && ["Year 1", "Year 2"].includes(value)) {
      const selectedSpecialization = store.getUniqueSpecializations().find((sp) => String(sp.id) === String(store.resourceFilters.dept));
      if (store.resourceFilters.dept !== "all" && !isGeneralSpecialization(selectedSpecialization))
        store.resourceFilters.dept = "all";
      const selectedSubjectId = store.resourceFilters.subjectId;
      if (selectedSubjectId !== "all" && !store.getSubjectsForFilters(store.resourceFilters).some((subject) => String(subject.id) === String(selectedSubjectId))) {
        store.resourceFilters.subjectId = "all";
        subjectFilterChanged = true;
      }
    }
    const selectedSpecialization = key === "dept"
      ? store.getUniqueSpecializations().find((sp) => String(sp.id) === String(value))
      : null;
    if (key === "dept" && value !== "all" && !isGeneralSpecialization(selectedSpecialization) && ["Year 1", "Year 2"].includes(store.resourceFilters.year))
      store.resourceFilters.year = "all";
    resourcePage = 1;
    if (["query", "subjectId", "category"].includes(key) || subjectFilterChanged) searchResults = null;
    refreshResourceResults();

    // Searchable filters are sent to the Live API instead of relying only
    // on a local demo/search dataset. Other academic filters remain local.
    if (["query", "subjectId", "category"].includes(key) || subjectFilterChanged) {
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
    if (data.isLocalPreview) {
      searchResults = null;
      refreshResourceResults();
      return;
    }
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
      const allSubjects = (store.getState().subjects || []).filter((subject) => subject.isActive !== false);
      const matchedSubjects = query
        ? smartSearch(query, allSubjects, subjectSearchTexts, { limit: 8 })
        : [];
      const searches = [{ query, subjectId, category }];
      for (const subject of matchedSubjects) {
        const id = String(subject.id);
        if (!searches.some((search) => String(search.subjectId || "") === id && !search.query))
          searches.push({ query: "", subjectId: id, category });
      }
      const resultSets = await Promise.all(searches.map(async (search) => {
        const items = [];
        let page = 1;
        let totalPages = 1;
        do {
          const result = await api.searchResources({ ...search, page, pageSize: 50, order: "desc" });
          if (requestId !== searchSequence) return [];
          items.push(...(Array.isArray(result) ? result : result?.items || []));
          totalPages = Number(result?.totalPages) || 1;
          page++;
        } while (page <= totalPages);
        return items;
      }));
      if (requestId !== searchSequence) return;
      const unique = new Map();
      resultSets.flat().forEach((resource) => unique.set(String(resource.id), resource));
      searchResults = [...unique.values()].sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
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
    if (!await window.CourseHub.dialogs.requireLogin(download ? "تحمّل الملف" : "تفتح معاينة الملف")) return;
    const listedResource = store.getState().resources.find((item) => String(item.id) === String(id));
    if (download && listedResource?.isWebOnly) return utils.toast("الملف متاح للمعاينة داخل الموقع فقط.", "err");
    if (!download && listedResource?.isWebOnly) {
      const targetHash = `#file/${encodeURIComponent(id)}`;
      const isHtml = ["html", "htm"].includes(utils.fileExtension(listedResource.fileName));
      if (!isHtml || location.hash !== targetHash) {
        location.hash = `file/${encodeURIComponent(id)}`;
        return;
      }
    }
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
        id: resource?.id || id,
        title: resource?.title || resolvedName,
        isWebOnly: Boolean(resource?.isWebOnly),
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
      retryFilePage,
      submitRelatedFile,
      saveOwnResource,
      deleteOwnResource,
      suggestResourceSubject,
      toggleResourceSubjectOptions,
      selectResourceSubject,
    },
  };
})();
