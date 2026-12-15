/**
 * Feature: Upload
 * PDF/HTML upload form and multipart submit handler.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.upload = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const config = window.CourseHub.config;
  const { icon } = utils;

  function render(preselectedSubjectId = "") {
    if (!store.canUpload()) {
      const user = store.getCurrentUser();
      const guestOrVisitor = store.isGuest() || !user;
      return `
        <div class="card max-w-lg mx-auto text-center py-10">
          <div class="text-p mb-3">${icon("lock")}</div>
          <h1 class="text-xl font-bold">${guestOrVisitor ? "أنشئ حساب طالب لرفع ملف" : "رفع الملفات متاح لحسابات الطلاب فقط"}</h1>
          <p class="text-xs text-mu mt-2">${guestOrVisitor ? "يمكنك التصفح والبحث وتحميل الملفات كضيف. رفع الملفات يتطلب حساب طالب." : "حسابك الحالي لا يمتلك صلاحية رفع الملفات."}</p>
          ${guestOrVisitor ? `<a href="#auth" class="btn mt-4" onclick="App.setAuthTab('register')">${icon("login")} إنشاء حساب</a>` : ""}
        </div>`;
    }

    const subjectOptions = ui.optionsHtml(
      [
        ["", "اختر المادة"],
        ...store.getState().subjects.map((subject) => [
          subject.id,
          `${subject.code ? subject.code + " · " : ""}${subject.name}`,
        ]),
      ],
      preselectedSubjectId || ""
    );
    const categoryOptions = ui.optionsHtml(
      [{ value: "", label: "اختر النوع" }, ...config.CATEGORIES],
      ""
    );

    return `
      <div class="max-w-2xl mx-auto">
        <h1 class="text-2xl font-extrabold mb-1">رفع ملف جديد</h1>
        <p class="upload-hint mb-5">الملفات المقبولة: PDF أو HTML، بحد أقصى 20 ميجابايت.</p>

        <form class="upload-form card grid" onsubmit="App.submitUpload(event)">
          ${ui.field("عنوان الملف", `<input class="input" name="title" required maxlength="200" placeholder="مثال: ملخص الفصل الأول">`)}
          ${ui.field("المادة", `<select class="input" name="subjectId" required>${subjectOptions}</select>`)}
          ${ui.field("النوع", `<select class="input" name="category" required>${categoryOptions}</select>`)}
          ${ui.field("السنة الدراسية (اختياري)", `<input class="input" type="number" name="academicYear" min="1" max="2100" placeholder="مثال: 4 أو 2025">`)}
          ${ui.field("وصف (اختياري)", `<textarea class="input" name="description" rows="3" maxlength="1000" placeholder="وصف مختصر للملف"></textarea>`)}
          ${ui.field("الملف (PDF أو HTML)", `<input class="input" name="file" type="file" accept="application/pdf,text/html,.pdf,.html" required>`)}
          <button class="btn justify-center" type="submit">${icon("upload")} رفع الملف</button>
        </form>
      </div>
    `;
  }

  async function submitUpload(event) {
    event.preventDefault();
    if (!store.canUpload()) {
      return utils.toast("رفع الملفات متاح لحسابات الطلاب فقط.", "err");
    }
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const file = form.file.files[0];

    if (!file) return utils.toast("اختر ملفاً أولاً", "err");

    const extension = utils.fileExtension(file.name);
    if (!config.ALLOWED_EXTENSIONS.includes(extension)) {
      return utils.toast("الملفات المقبولة: PDF أو HTML فقط", "err");
    }
    if (file.size === 0) {
      return utils.toast("الملف فارغ. اختر ملف PDF أو HTML صالحاً.", "err");
    }
    if (file.size > config.MAX_FILE_SIZE) {
      return utils.toast("الحد الأقصى لحجم الملف هو 20 ميجابايت", "err");
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", form.title.value.trim());
    formData.append("subjectId", form.subjectId.value);
    formData.append("category", form.category.value);

    const description = form.description.value.trim();
    if (description) formData.append("description", description);

    const academicYear = form.academicYear?.value?.trim();
    if (academicYear) formData.append("academicYear", academicYear);

    utils.setLoading(button, true, "جارٍ الرفع...");
    try {
      await api.uploadResource(formData);
      await window.CourseHub.data.loadResources();
      utils.toast("تم رفع الملف بنجاح", "ok");
      form.reset();
      location.hash = "resources";
    } catch (error) {
      utils.toast(error.message || "فشل رفع الملف", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return { render, actions: { submitUpload } };
})();
