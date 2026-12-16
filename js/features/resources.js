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
  let resourceSubjectMatches = [];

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
    if (category === "Summary") return "tag tag--blue";
    return "tag tag--navy";
  }

  function reviewBadge(resource) {
    const state = store.resourceReviewState(resource);
    if (state === "pending") return `<span class="tag tag--review">قيد المراجعة</span>`;
    if (state === "rejected") return `<span class="tag tag--rejected">مرفوض</span>`;
    return "";
  }

  function uploaderTag(resource) {
    const name = resource.uploader?.fullName || "Unknown";
    const id = resource.uploader?.id;
    if (!id) return `<span class="tag">${e(name)}</span>`;
    return `<a class="tag tag--uploader" href="#profile/${encodeURIComponent(id)}">${e(name)}</a>`;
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
          ${reviewBadge(resource)}
          ${resource.academicYear ? `<span class="tag">${e(resource.academicYear)}</span>` : ""}
          ${uploaderTag(resource)}
        </div>

        <footer class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-ov">
          <span class="mono text-xs text-mu" dir="ltr" style="unicode-bidi:isolate">${utils.formatFileSize(resource.fileSize)} · ${e((resource.uploadedAt || "").slice(0, 10))}</span>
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
    const state = store.getState();
    const filters = store.resourceFilters;
    const filtered = store.getFilteredResources();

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
          ? filtered.map((resource) => resourceCard(resource, true)).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد ملفات مطابقة.</div>`}
      </div>
    `;
  }

  function setResourceFilter(key, value) {
    store.resourceFilters[key] = value;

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

    utils.refresh();
  }

  async function runLiveSearch() {
    const requestId = ++searchSequence;
    const filters = store.resourceFilters;
    const query = String(filters.query || "").trim();
    const subjectId = filters.subjectId !== "all" ? filters.subjectId : undefined;
    const category = filters.category !== "all" ? filters.category : undefined;

    try {
      let resources;
      if (!query && !subjectId && !category) {
        resources = await data.loadResources();
      } else {
        const result = await api.searchResources({
          query,
          subjectId,
          category,
          page: 1,
          pageSize: 50,
          order: "desc",
        });
        resources = (Array.isArray(result) ? result : result?.items || [])
          .filter((resource) => store.isPublishedResource(resource));
        if (requestId !== searchSequence) return;
        store.patchState({ resources });
      }

      if (requestId !== searchSequence) return;
      const filtered = store.getFilteredResources();
      const grid = document.getElementById("resources-grid");
      if (grid) {
        grid.innerHTML = filtered.length
          ? filtered.map((resource) => resourceCard(resource, true)).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد ملفات مطابقة.</div>`;
      }
      const counter = document.getElementById("resources-count");
      if (counter) counter.textContent = `${filtered.length} ملف متاح`;
    } catch (error) {
      if (requestId === searchSequence) {
        utils.toast(error?.message || "تعذر البحث في الملفات", "err");
      }
    }
  }

  async function resetResourceFilters() {
    if (searchTimer) clearTimeout(searchTimer);
    searchSequence += 1;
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
      const { blob, filename } = await api.downloadResource(id, !download);
      const resource = store.getState().resources.find((item) => String(item.id) === String(id));
      const resolvedName = filename || resource?.fileName || `resource-${id}.pdf`;

      if (!download && utils.fileExtension(resolvedName) === "html") {
        utils.openHtmlPreview(blob, resolvedName);
        return;
      }

      utils.downloadBlob(
        utils.blobWithMime(blob, resolvedName),
        download ? resolvedName : null,
        !download
      );
    } catch (error) {
      utils.toast(error.message || "تعذر فتح الملف", "err");
    }
  }

  return {
    render,
    resourceCard,
    actions: {
      setResourceFilter,
      resetResourceFilters,
      openFile,
      suggestResourceSubject,
      toggleResourceSubjectOptions,
      selectResourceSubject,
    },
  };
})();
