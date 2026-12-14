/**
 * Feature: Subjects
 * Subject list, subject detail, cards and filters.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.subjects = (() => {
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const { escapeHtml: e, icon } = utils;

  function formatSubjectSpecializations(subject) {
    const links = Array.isArray(subject.specializations) ? subject.specializations : [];
    const labels = links
      .map((link) => {
        const sp = store.getSpecializationById(link.specializationId);
        return sp?.code || link.code || "";
      })
      .filter(Boolean);
    return labels.length ? Array.from(new Set(labels)).join(" · ") : "General";
  }

  function subjectCard(subject) {
    const inactive = subject.isActive === false;
    const meta = inactive ? "غير نشط" : e(store.subjectYear(subject));
    const metaClass = inactive ? "text-s" : "text-p";

    return `
      <button type="button" onclick="App.openSubject('${subject.id}')"
        class="subject-card text-start card flex flex-col justify-between gap-3 h-full ${inactive ? "!bg-lo" : ""}">
        <header class="flex justify-between gap-2">
          <div>
            <div class="mono text-xs ${metaClass}">${meta} · ${e(store.subjectTerm(subject))}</div>
            <h3 class="font-bold">${e(subject.name)}</h3>
            <div class="mono text-[11px] text-mu">${e(subject.code)}</div>
          </div>
          ${icon(inactive ? "schedule" : "arrow_back")}
        </header>
        <p class="text-xs text-mu">${e(subject.description || "لا يوجد وصف")}</p>
        <div class="flex items-center justify-between pt-3 border-t border-ov">
          <span class="tag">${e(formatSubjectSpecializations(subject))}</span>
          <span class="mono text-xs text-mu">${store.countResourcesForSubject(subject.id)} ملف</span>
        </div>
      </button>
    `;
  }

  function render() {
    const filtered = store.getFilteredSubjects();
    const specializations = store.getState().specializations.map((sp) => ({
      value: sp.id,
      label: sp.code,
    }));

    return `
      <div class="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h1 class="text-2xl font-extrabold">المواد الدراسية</h1>
          <p class="text-xs text-mu mt-1">اختر مادة لعرض ملفاتها</p>
        </div>
        <input class="input !w-48" placeholder="ابحث باسم المادة..." value="${e(store.subjectFilters.query)}"
          oninput="App.setSubjectFilter('query',this.value)">
      </div>

      <div class="flex flex-wrap gap-1.5 mb-5">
        ${ui.pillsHtml(specializations, store.subjectFilters.dept, "App.setSubjectFilter", "كل التخصصات", "dept")}
      </div>

      <div id="subjects-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${filtered.length
          ? filtered.map(subjectCard).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد مواد مطابقة.</div>`}
      </div>
    `;
  }

  function renderDetail(id) {
    const subject = store.getSubjectById(id);
    if (!subject) {
      return `<div class="card">المادة غير موجودة. <a href="#subjects" class="text-p underline">العودة للمواد</a></div>`;
    }

    const user = store.getCurrentUser();
    const resources = store.getState().resources.filter(
      (resource) => String(resource.subject?.id ?? resource.subjectId) === String(id)
    );
    const links = Array.isArray(subject.specializations) ? subject.specializations : [];
    const mappingText = links
      .map((link) => {
        const sp = store.getSpecializationById(link.specializationId);
        return `${sp?.name || sp?.code || ""} · Year ${link.level} · Semester ${link.semester}`;
      })
      .filter(Boolean)
      .join(" | ");

    return `
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <a href="#subjects" class="text-xs text-p">← المواد</a>
          <h1 class="text-2xl font-extrabold mt-1">${e(subject.name)}</h1>
          <p class="text-xs text-mu mt-1 mono">${e(subject.code)}${mappingText ? " · " + e(mappingText) : ""}</p>
        </div>
        <a href="#upload/${e(subject.id)}" class="btn">${icon("upload")} رفع ملف لهذه المادة</a>
      </div>

      ${subject.description ? `<p class="text-sm text-mu mb-5">${e(subject.description)}</p>` : ""}

      <h2 class="font-bold mb-3">ملفات المادة (${resources.length})</h2>
      ${!user
        ? `<div class="card text-center text-mu py-10">
            <p>سجّل الدخول لعرض وتحميل ملفات هذه المادة.</p>
            <a href="#auth" class="btn mt-4">${icon("login")} تسجيل الدخول</a>
          </div>`
        : resources.length
          ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${resources
              .map((resource) => window.CourseHub.features.resources.resourceCard(resource, true))
              .join("")}</div>`
          : `<div class="card text-center text-mu py-10">لا توجد ملفات لهذه المادة بعد.</div>`}
    `;
  }

  function setSubjectFilter(key, value) {
    store.subjectFilters[key] = value;

    // Update only the cards while typing so the search input keeps focus.
    if (key === "query" && location.hash.startsWith("#subjects")) {
      const grid = document.getElementById("subjects-grid");
      const filtered = store.getFilteredSubjects();
      if (grid) {
        grid.innerHTML = filtered.length
          ? filtered.map(subjectCard).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد مواد مطابقة.</div>`;
        return;
      }
    }

    utils.refresh();
  }

  function openSubject(id) {
    location.hash = `subject/${id}`;
  }

  return {
    render,
    renderDetail,
    subjectCard,
    actions: { setSubjectFilter, openSubject },
  };
})();
