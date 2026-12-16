/**
 * Feature: Upload — Production multipart upload (academicYear & description required)
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.upload = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const config = window.CourseHub.config;
  const { escapeHtml: e, icon } = utils;

  let selectedCategory = "Summary";

  function cleanFilenameToTitle(name) {
    return String(name || "")
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function render(preselectedSubjectId = "") {
    const user = store.getCurrentUser();
    if (!user) {
      return `
        <div class="q-content__inner--narrow">
          ${ui.emptyState({
            iconName: "lock",
            title: "سجّل الدخول لرفع مورد",
            actionHtml: `<a href="#auth" class="q-btn q-btn--primary">تسجيل الدخول</a>`,
          })}
        </div>
      `;
    }

    const allSubjects = store.getState().subjects;
    const subjects = store.isCohortAdmin()
      ? allSubjects.filter((subject) => subject.specializations?.some((link) => Number(link.level) === Number(user.suggestedLevel)))
      : allSubjects;
    const subjectOptions = ui.optionsHtml(
      [
        ["", "اختر المقرر"],
        ...subjects.map((subject) => [
          subject.id,
          `${subject.code ? subject.code + " · " : ""}${subject.name}`,
        ]),
      ],
      preselectedSubjectId || ""
    );

    const currentYear = new Date().getFullYear();

    return `
      <div class="q-content__inner--narrow">
        <div class="q-page-head">
          <h1 class="q-page-head__title">رفع مورد جديد</h1>
        </div>

        ${
          store.isSystemAdmin()
            ? `<div class="q-callout q-callout--warn"><span>رفع الملفات متاح لطلاب الدفعة في مواد مستواهم الحالي فقط.</span></div>`
            : ""
        }

        <form class="q-panel q-form-grid" onsubmit="App.submitUpload(event)">
          <div
            id="upload-dropzone"
            class="q-dropzone"
            ondragover="App.onUploadDragOver(event)"
            ondragleave="App.onUploadDragLeave(event)"
            ondrop="App.onUploadDrop(event)"
          >
            <input
              id="upload-file-input"
              class="q-dropzone__input"
              name="file"
              type="file"
              accept=".pdf,.html,application/pdf,text/html"
              required
              onchange="App.onUploadFileChange(this)"
            />
            ${icon("upload_file", "q-icon--lg")}
            <div class="q-dropzone__title">اسحب الملف هنا أو اضغط للاختيار</div>
            <div class="q-dropzone__sub">مستندات وصفحات ويب · حتى 5 م.ب</div>
            <div id="upload-file-badge" class="q-dropzone__file" hidden></div>
          </div>

          ${ui.field("المقرر", `<select class="q-select" name="subjectId" required>${subjectOptions}</select>`)}

          <div class="q-field">
            <span class="q-field__label">النوع</span>
            <input type="hidden" id="upload-category-input" name="category" value="${e(selectedCategory)}" required />
            <div class="q-type-picker" role="radiogroup" aria-label="النوع">
              ${config.CATEGORIES.map(
                (c) => `
                  <button
                    type="button"
                    class="q-type-option ${selectedCategory === c.value ? "is-selected" : ""}"
                    data-cat="${e(c.value)}"
                    aria-pressed="${selectedCategory === c.value ? "true" : "false"}"
                    onclick="App.selectUploadCategory('${e(c.value)}')"
                  >
                    ${icon(c.icon, "q-icon--sm")}
                    <span>${e(c.label)}</span>
                  </button>
                `
              ).join("")}
            </div>
          </div>

          ${ui.field(
            "العنوان",
            `<input id="upload-title-input" class="q-input" name="title" required maxlength="200" placeholder="عنوان مختصر وواضح" />`
          )}

          <div class="q-form-row-2">
            ${ui.field(
              "السنة الدراسية",
              `<input class="q-input q-nums" type="number" name="academicYear" required min="1" max="2100" value="${currentYear}" placeholder="${currentYear}" />`
            )}
            ${ui.field(
              "الوصف",
              `<input class="q-input" name="description" required maxlength="1000" placeholder="وصف مختصر للمحتوى أو رقم الفصل" />`
            )}
          </div>

          <div style="display: flex; align-items: center; justify-content: flex-end; gap: 8px;">
            <a href="#resources" class="q-btn q-btn--secondary">إلغاء</a>
            <button class="q-btn q-btn--primary" type="submit">نشر المورد</button>
          </div>
        </form>
      </div>
    `;
  }

  function updateFileBadge(file) {
    const badge = document.getElementById("upload-file-badge");
    const titleInput = document.getElementById("upload-title-input");
    if (!badge) return;
    if (!file) {
      badge.hidden = true;
      badge.innerHTML = "";
      return;
    }
    badge.hidden = false;
    badge.innerHTML = `${icon("description", "q-icon--sm")} <span>${e(file.name)}</span> <span class="meta-dot">·</span> <span class="q-nums">${e(utils.formatFileSize(file.size))}</span>`;
    if (titleInput && !titleInput.value.trim()) {
      titleInput.value = cleanFilenameToTitle(file.name);
    }
  }

  function onUploadFileChange(input) {
    updateFileBadge(input?.files?.[0] || null);
  }

  function onUploadDragOver(event) {
    event.preventDefault();
    document.getElementById("upload-dropzone")?.classList.add("is-dragover");
  }

  function onUploadDragLeave() {
    document.getElementById("upload-dropzone")?.classList.remove("is-dragover");
  }

  function onUploadDrop(event) {
    event.preventDefault();
    onUploadDragLeave();
    const file = event.dataTransfer?.files?.[0];
    const input = document.getElementById("upload-file-input");
    if (!file || !input) return;
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
    } catch (_) {}
    updateFileBadge(file);
  }

  function selectUploadCategory(category) {
    selectedCategory = category;
    const hidden = document.getElementById("upload-category-input");
    if (hidden) hidden.value = category;
    document.querySelectorAll(".q-type-option[data-cat]").forEach((btn) => {
      const active = btn.dataset.cat === category;
      btn.classList.toggle("is-selected", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  async function submitUpload(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const file = form.file?.files?.[0];

    if (!file) return utils.toast("اختر ملفاً أولاً", "err");
    const ext = utils.fileExtension(file.name);
    if (!config.ALLOWED_EXTENSIONS.includes(ext)) {
      return utils.toast("نوع الملف غير مدعوم", "err");
    }
    if (file.size === 0) return utils.toast("الملف فارغ", "err");
    if (file.size > config.MAX_FILE_SIZE) return utils.toast("الحد الأقصى 5 م.ب", "err");

    const title = String(form.title?.value || "").trim();
    const description = String(form.description?.value || "").trim();
    const academicYear = String(form.academicYear?.value || "").trim();

    if (!form.subjectId?.value) return utils.toast("اختر المقرر أولاً", "err");
    if (!title) return utils.toast("أدخل عنوان المورد", "err");
    if (!academicYear) return utils.toast("أدخل السنة الدراسية", "err");
    if (!description) return utils.toast("أدخل وصفاً مختصراً للمورد", "err");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    formData.append("subjectId", form.subjectId.value);
    formData.append("category", form.category.value);
    formData.append("academicYear", academicYear);
    formData.append("description", description);

    utils.setLoading(button, true, "جارٍ النشر...");
    try {
      const created = await api.uploadResource(formData);
      await window.CourseHub.data.loadResources();
      utils.toast("تم نشر المورد", "ok");
      form.reset();
      ui.syncDropdowns?.(form);
      if (created?.id) store.selectedResourceId.set(created.id);
      location.hash = "resources";
    } catch (error) {
      utils.toast(error.message || "تعذر نشر المورد", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return {
    render,
    actions: {
      onUploadFileChange,
      onUploadDragOver,
      onUploadDragLeave,
      onUploadDrop,
      selectUploadCategory,
      submitUpload,
    },
  };
})();
