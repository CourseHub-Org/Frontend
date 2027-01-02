window.CourseHub = window.CourseHub || {};
window.CourseHub.personalFiles = (() => {
  const { store, api, utils, ui, config } = window.CourseHub;
  const local = window.CourseHubOfflineStore;
  const { escapeHtml: e } = utils;
  const isPersonal = file => file.personal === true || String(file.id).startsWith("local-");
  let activeTab = "personal";

  function setTab(tab) {
    activeTab = tab === "uploaded" ? "uploaded" : "personal";
    const host = document.getElementById("profile-personal-files");
    if (host) renderTab(host);
  }

  function renderSection() {
    queueMicrotask(() => {
      const host = document.getElementById("profile-personal-files");
      if (host) renderTab(host);
    });
    return `<section class="card grid gap-3" id="profile-personal-files">
      <h2 class="text-xl font-bold">ملفاتي في البروفايل</h2>
      <nav class="flex flex-wrap gap-2" aria-label="أنواع ملفاتي">
        <button type="button" class="btn2" data-profile-files-tab="personal" aria-pressed="true" onclick="App.setPersonalFilesTab('personal')">ملفاتي الشخصية</button>
        <button type="button" class="btn2" data-profile-files-tab="uploaded" aria-pressed="false" onclick="App.setPersonalFilesTab('uploaded')">ملفاتي اللي رفعتها</button>
      </nav>
      <div data-personal-list>جارٍ تحميل الملفات...</div>
    </section>`;
  }

  function renderTab(host) {
    host.querySelectorAll("[data-profile-files-tab]").forEach(button => {
      const selected = button.dataset.profileFilesTab === activeTab;
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("!bg-p", selected);
      button.classList.toggle("!text-white", selected);
    });
    if (activeTab === "uploaded") renderUploaded(host);
    else render(host);
  }

  async function renderUploaded(host) {
    const list = host.querySelector("[data-personal-list]");
    if (!list) return;
    list.textContent = "جارٍ تحميل الملفات...";
    try {
      const userId = store.getCurrentUser()?.id;
      if (!userId) { list.textContent = "سجّل الدخول لعرض الملفات اللي رفعتها."; return; }
      let files;
      if (window.CourseHub.data.isLocalPreview) {
        files = store.getState().resources || [];
      } else {
        const first = await api.searchResources({ page: 1, pageSize: 50, order: "desc" });
        const pages = Math.min(20, Number(first?.totalPages) || 1);
        const results = [first];
        for (let page = 2; page <= pages; page++) {
          results.push(await api.searchResources({ page, pageSize: 50, order: "desc" }));
        }
        files = results.flatMap(result => Array.isArray(result) ? result : result?.items || []);
      }
      if (!host.isConnected || activeTab !== "uploaded") return;
      const mine = files.filter(file => String(file.uploader?.id || "") === String(userId));
      const card = window.CourseHub.features.resources.resourceCard;
      list.innerHTML = mine.length
        ? `<div class="grid gap-3 sm:grid-cols-2">${mine.map(file => card(file)).join("")}</div>`
        : `<p class="text-mu">لسه مفيش ملفات رفعتها.</p>`;
    } catch (_) {
      if (list.isConnected) list.textContent = "تعذر تحميل الملفات اللي رفعتها.";
    }
  }
  async function render(host) {
    const list = host.querySelector("[data-personal-list]");
    try {
      const files = (await local.list()).filter(isPersonal);
      if (!host.isConnected || activeTab !== "personal") return;
      list.innerHTML = files.length ? files.map(file => {
        const subjectId = file.subjectId || store.getState().subjects.find(s => s.name === file.subject)?.id || "";
        const subjects = ui.optionsHtml([{ value: "", label: "اختار المادة" },
          ...store.getState().subjects.map(s => ({ value: s.id, label: s.name }))], subjectId);
        const categories = ui.optionsHtml(config.CATEGORIES, file.category || "Summary");
        return `<article class="feedback-entry grid gap-3">
          <strong>${e(file.title)}</strong><span class="text-mu">${e(file.fileName)} · على الجهاز ده</span>
          ${file.pendingRequestId ? `<p class="text-mu">طلب النشر مستني مراجعة الأدمن. تابع حالته من طلباتي.</p>` : file.publishedId ? `<a class="btn2" href="#file/${e(file.publishedId)}">فتح النسخة المنشورة</a>` : `
          <details><summary class="btn2 btn2--edit">تعديل أو نشر للكل</summary>
            <form class="grid gap-3 mt-3" data-personal-form data-id="${e(file.id)}">
              <label>العنوان <input class="input" name="title" required maxlength="55" value="${e(file.title)}"></label>
              <label>المادة <select class="input" name="subjectId" required>${subjects}</select></label>
              <label>النوع <select class="input" name="category" required>${categories}</select></label>
              <label>السنة الدراسية <input class="input" type="number" name="academicYear" min="2000" max="${new Date().getFullYear() + 1}" required value="${e(file.academicYear || new Date().getFullYear())}"></label>
              <label>وصف <textarea class="input" name="description" maxlength="1000">${e(file.description || "")}</textarea></label>
              <div class="flex flex-wrap gap-2">
                <button class="btn2 btn2--success" type="submit" name="intent" value="save">حفظ التعديلات</button>
                <button class="btn" type="submit" name="intent" value="publish">نشر للكل</button>
              </div>
            </form>
          </details>`}
          <button type="button" class="btn2 btn2--danger" data-remove-personal="${e(file.id)}">حذف النسخة الشخصية</button>
        </article>`;
      }).join("") : `<p class="text-mu">لسه مفيش ملفات شخصية على المتصفح ده.</p>`;
      list.querySelectorAll("[data-personal-form]").forEach(form => form.onsubmit = event => submit(event, form, host));
      list.querySelectorAll("[data-remove-personal]").forEach(button => button.onclick = async () => {
        if (!await utils.confirm("تمسح النسخة الشخصية من الجهاز ده؟", { title: "حذف النسخة الشخصية", danger: true, confirmText: "حذف النسخة" })) return;
        try {
          await local.remove(button.dataset.removePersonal);
          await render(host);
          await window.CourseHub.offline?.updateButtons();
        }
        catch (_) { utils.toast("تعذر حذف النسخة الشخصية", "err"); }
      });
    } catch (_) { if (list) list.textContent = "تعذر تحميل الملفات الشخصية."; }
  }

  async function submit(event, form, host) {
    event.preventDefault();
    const publish = event.submitter?.value === "publish";
    const buttons = form.querySelectorAll("button");
    buttons.forEach(b => b.disabled = true);
    try {
      const file = await local.get(form.dataset.id);
      if (!file || !isPersonal(file) || file.publishedId || !store.getCurrentUser()) throw new Error("الملف مش متاح دلوقتي.");
      const values = Object.fromEntries(new FormData(form));
      const details = { title: String(values.title).trim(), subjectId: Number(values.subjectId),
        category: values.category, academicYear: Number(values.academicYear), description: String(values.description || "").trim() };
      if (!publish) {
        await local.put({ ...file, ...details, subject: store.getSubjectName(details.subjectId) });
        utils.toast("اتحفظت التعديلات على الجهاز", "ok");
        await render(host);
        return;
      }
      const isAdmin = store.isAdmin();
      const confirmed = await utils.confirm(
        isAdmin
          ? "هل أنت متأكد من نشر هذا الملف للكل؟ سيتم نشره فورًا."
          : "هل أنت متأكد من تحويل هذا الملف ليكون للكل؟ سيتم إرسال طلب لموافقة الأدمن أولًا.",
        { title: "تأكيد النشر للكل", confirmText: isAdmin ? "نعم، انشره الآن" : "نعم، أرسل الطلب" }
      );
      if (!confirmed) return;
      const body = new FormData();
      body.append("file", utils.blobWithMime(file.blob, file.fileName), file.fileName);
      Object.entries(details).forEach(([key, value]) => {
        if (value !== "" && value !== null && value !== undefined && !Number.isNaN(value)) {
          body.append(key, String(value));
        }
      });
      const result = await api.uploadResource(body);
      const isPending = result?.status === "Pending" || Number(result?.requestId) > 0;
      if (isPending) {
        await local.put({ ...file, ...details, subject: store.getSubjectName(details.subjectId), pendingRequestId: result.requestId });
        utils.toast("اترسل طلب النشر للمراجعة (Pending)", "ok");
        utils.refresh();
        return;
      }
      const publishedId = result?.id ?? result?.resourceId ?? result?.resource?.id;
      if (publishedId) {
        // Keep a local copy until the published copy has been saved offline.
        await local.put({ ...file, ...details, publishedId }).catch(() => {});
        const saved = await window.CourseHub.offline.rememberUpload(file.blob, result, {
          title: details.title, subject: store.getSubjectName(details.subjectId), fileName: file.fileName
        });
        if (saved) await local.remove(file.id).catch(() => {});
      }
      await window.CourseHub.data.loadResources().catch(() => {});
      utils.toast("اتنشر الملف للكل", "ok");
      utils.refresh();
    } catch (error) { utils.toast(error?.message || "تعذر حفظ الملف", "err"); }
    finally { buttons.forEach(b => b.disabled = false); }
  }
  return { renderSection, setTab };
})();
