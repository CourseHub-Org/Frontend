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
  const { escapeHtml: e, icon } = utils;

  function categoryLabel(category) {
    const match = config.CATEGORIES.find((item) => item.value === category);
    return match ? match.label : category || "PDF";
  }

  function categoryTagClass(category) {
    if (category === "PreviousExam") return "tag tag--orange";
    if (category === "Summary") return "tag tag--blue";
    return "tag tag--navy";
  }

  function resourceCard(resource, showAdminActions = false) {
    const fileName = resource.fileName || "file.pdf";
    const extension = (fileName.split(".").pop() || "PDF").toUpperCase();
    // DELETE /api/resources/{id} is Admin-only per backend API spec.
    const canDelete = showAdminActions && store.isAdmin();

    return `
      <article class="resource-card card flex flex-col justify-between gap-3">
        <header class="flex justify-between gap-2">
          <div class="min-w-0">
            <h3 class="resource-title font-bold text-p">${e(resource.title)}</h3>
            <p class="text-xs text-mu mt-0.5">
              ${e(resource.subject?.name || store.getSubjectName(resource.subject?.id))}
              ${resource.description ? " · " + e(resource.description) : ""}
            </p>
          </div>
          <span class="mono text-xs px-2 py-1 rounded-md bg-sv text-p font-semibold h-fit">${e(extension)}</span>
        </header>

        <div class="flex flex-wrap gap-1.5">
          <span class="${categoryTagClass(resource.category)}">${e(categoryLabel(resource.category))}</span>
          ${resource.academicYear ? `<span class="tag">${e(resource.academicYear)}</span>` : ""}
          <span class="tag">${e(resource.uploader?.fullName || "Unknown")}</span>
        </div>

        <footer class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-ov">
          <span class="mono text-xs text-mu">
            ${utils.formatFileSize(resource.fileSize)} · ${e((resource.uploadedAt || "").slice(0, 10))}
          </span>
          <div class="flex gap-1">
            <button class="btn2 !px-2.5 !py-1.5" onclick="App.openFile('${resource.id}')">${icon("open_in_new")}فتح</button>
            <button class="btn !px-2.5 !py-1.5" onclick="App.openFile('${resource.id}', true)">${icon("download")}تحميل</button>
            ${canDelete ? `
              <button class="btn2 !px-2.5 !py-1.5 !text-er" onclick="App.confirmDelete('resource','${resource.id}',this)">
                ${icon("delete")}حذف
              </button>` : ""}
          </div>
        </footer>
      </article>
    `;
  }

  function render() {
    if (!store.getCurrentUser()) {
      return `
        <div class="card max-w-lg mx-auto text-center py-10">
          <div class="text-p mb-3">${icon("lock")}</div>
          <h1 class="text-xl font-bold">سجّل الدخول لتصفح المكتبة</h1>
          <p class="text-xs text-mu mt-2">عرض وتحميل الملفات يتطلب تسجيل الدخول.</p>
          <a href="#auth" class="btn mt-4">${icon("login")} تسجيل الدخول</a>
        </div>`;
    }

    const state = store.getState();
    const filters = store.resourceFilters;
    const filtered = store.getFilteredResources();

    const deptOptions = ui.optionsHtml(
      [{ value: "all", label: "كل التخصصات" }, ...state.specializations.map((sp) => ({ value: sp.id, label: sp.code }))],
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
    const subjectOptions = ui.optionsHtml(
      [{ value: "all", label: "كل المواد" }, ...state.subjects.map((subject) => ({ value: subject.id, label: subject.name }))],
      filters.subjectId
    );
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
        ${ui.field("المادة", `<select class="input" onchange="App.setResourceFilter('subjectId',this.value)">${subjectOptions}</select>`)}
        ${ui.field("النوع", `<select class="input" onchange="App.setResourceFilter('category',this.value)">${categoryOptions}</select>`)}
      </div>

      <div id="resources-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${filtered.length
          ? filtered.map((resource) => resourceCard(resource, true)).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد ملفات مطابقة.</div>`}
      </div>
    `;
  }

  function setResourceFilter(key, value) {
    store.resourceFilters[key] = value;

    // Keep focus in the search field by updating only the results grid.
    if (key === "query" && location.hash.startsWith("#resources")) {
      const grid = document.getElementById("resources-grid");
      const filtered = store.getFilteredResources();
      if (grid) {
        grid.innerHTML = filtered.length
          ? filtered.map((resource) => resourceCard(resource, true)).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد ملفات مطابقة.</div>`;
        const counter = document.getElementById("resources-count");
        if (counter) counter.textContent = `${filtered.length} ملف متاح`;
        return;
      }
    }

    utils.refresh();
  }

  function resetResourceFilters() {
    store.resetResourceFilters();
    utils.refresh();
  }

  async function openFile(id, download = false) {
    try {
      utils.toast("جارٍ تجهيز الملف...", "info");
      const { blob, filename } = await api.downloadResource(id, !download);
      const resource = store.getState().resources.find((item) => String(item.id) === String(id));
      const resolvedName = filename || resource?.fileName || `resource-${id}.pdf`;
      utils.downloadBlob(blob, download ? resolvedName : null, !download);
    } catch (error) {
      utils.toast(error.message || "تعذر فتح الملف", "err");
    }
  }

  return {
    render,
    resourceCard,
    actions: { setResourceFilter, resetResourceFilters, openFile },
  };
})();
