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
  const config = window.CourseHub.config;
  const { escapeHtml: e, icon } = utils;

  // Local to this page. It never writes resourceFilters or calls the API.
  let subjectFileCategory = "all";
  let subjectFileCategoryFor = null;
  let subjectPage = 1;
  let subjectFilesPage = 1;
  let openFilterMenu = null;

  function closeFilterMenus(restoreFocus = false) {
    if (!openFilterMenu) return;
    const prevKey = openFilterMenu;
    openFilterMenu = null;
    document.querySelectorAll(".subject-filter").forEach((wrap) => {
      const key = wrap.getAttribute("data-filter-menu");
      const trigger = wrap.querySelector(".subject-filter__trigger");
      const menu = wrap.querySelector(".subject-filter__menu");
      if (trigger) trigger.setAttribute("aria-expanded", "false");
      if (menu) menu.hidden = true;
      wrap.classList.remove("is-open");
      if (restoreFocus && key === prevKey) trigger?.focus();
    });
  }

  document.addEventListener("click", (event) => {
    if (openFilterMenu && !event.target.closest(".subject-filter")) {
      closeFilterMenus();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && openFilterMenu) {
      closeFilterMenus(true);
    }
  });

  window.addEventListener("hashchange", () => {
    openFilterMenu = null;
  });

  function normalizeSearch(value) {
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
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i++) {
      let diagonal = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const above = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
        diagonal = above;
      }
    }
    return row[b.length];
  }

  function relevance(query, subject) {
    const terms = [normalizeSearch(subject.name), normalizeSearch(subject.code)].filter(Boolean);
    if (terms.some((term) => term.includes(query))) return 0;
    if (query.length < 3) return Infinity;

    let best = Infinity;
    for (const term of terms) {
      const words = term.split(" ");
      for (const word of words) {
        const windowSize = Math.min(word.length, query.length);
        for (let i = 0; i <= word.length - windowSize; i++) {
          best = Math.min(best, editDistance(query, word.slice(i, i + windowSize)) / query.length);
        }
      }
    }
    return best;
  }

  function filteredSubjects() {
    const query = normalizeSearch(store.subjectFilters.query);
    const { subjectId } = store.subjectFilters;
    return store.getSubjectsForFilters(store.subjectFilters)
      .filter((subject) => {
        if (subjectId !== "all" && String(subject.id) !== String(subjectId)) return false;
        return !query || relevance(query, subject) <= 0.34;
      })
      .sort((a, b) => relevance(query, a) - relevance(query, b));
  }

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

  function subjectIconName(subject) {
    const text = `${subject.code || ""} ${subject.name || ""}`.toLowerCase();
    if (/ai|ذكاء|machine|neural|تعلم/.test(text)) return "psychology";
    if (/db|data|بيانات|sql|قواعد/.test(text)) return "database";
    if (/net|شبك|sec|أمن|it/.test(text)) return "hub";
    if (/math|رياض|calc|إحصاء|stat|احتمال/.test(text)) return "calculate";
    if (/cs|alg|خوارزم|برمج|soft|code|os|نظم/.test(text)) return "code";
    return "menu_book";
  }

  function subjectCard(subject) {
    const inactive = subject.isActive === false;
    const meta = inactive ? "غير نشط" : e(store.subjectYear(subject));
    const term = e(store.subjectTerm(subject));
    const count = store.countResourcesForSubject(subject.id);

    return `
      <button type="button" data-subject-id="${e(subject.id)}" onclick="App.openSubject('${subject.id}')"
        class="subject-card text-start card ${inactive ? "subject-card--inactive" : ""}">
        <div class="subject-card__top">
          <span class="subject-card__icon" aria-hidden="true">${icon(inactive ? "schedule" : subjectIconName(subject))}</span>
          <span class="subject-card__term-pill mono" dir="ltr">${meta} · ${term}</span>
        </div>
        <div class="subject-card__body">
          <div class="subject-card__heading">
            <h3 class="subject-card__title">${e(subject.name)}</h3>
            ${subject.code ? `<span class="subject-card__code mono" dir="ltr">${e(subject.code)}</span>` : ""}
          </div>
        </div>
        <div class="subject-card__footer">
          <span class="tag">${e(formatSubjectSpecializations(subject))}</span>
          <span class="subject-card__files">
            ${icon("folder")}
            <span class="mono" data-subject-file-count>${count} ملف</span>
            <span class="subject-card__arrow" aria-hidden="true">${icon("arrow_back")}</span>
          </span>
        </div>
      </button>
    `;
  }

  function filterDropdownHtml(key, label, allLabel, options, currentValue, iconName = "") {
    const items = [{ value: "all", label: allLabel }, ...options];
    const selected = items.find((item) => String(item.value) === String(currentValue)) || items[0];
    const isFiltered = String(currentValue) !== "all";
    const isOpen = openFilterMenu === key;
    const menuId = `subject-filter-menu-${key}`;

    return `
      <div class="subject-filter ${isOpen ? "is-open" : ""}" data-filter-menu="${e(key)}">
        <button type="button"
          class="subject-filter__trigger ${isFiltered ? "is-active" : ""}"
          aria-expanded="${isOpen ? "true" : "false"}"
          aria-haspopup="listbox"
          aria-controls="${menuId}"
          onclick="App.toggleSubjectFilterMenu('${e(key)}')">
          <span class="subject-filter__label">${iconName ? `<span class="subject-filter__icon" aria-hidden="true">${icon(iconName)}</span>` : ""}${e(label)}${isFiltered ? `<span class="subject-filter__selected">${e(selected.label)}</span>` : ""}</span>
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
                onclick="App.selectSubjectFilter('${e(key)}','${e(item.value)}')">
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

  function subjectSearchOptionsHtml(query = "") {
    const subjects = store.getSubjectsForFilters(store.subjectFilters);
    const currentId = String(store.subjectFilters.subjectId || "all");
    const normalized = normalizeSearch(query);
    const matches = normalized
      ? subjects
          .filter((subject) => relevance(normalized, subject) <= 0.34)
          .sort((a, b) => relevance(normalized, a) - relevance(normalized, b))
      : [...subjects].sort((a, b) => String(a.name).localeCompare(String(b.name), "ar"));

    const allActive = currentId === "all" && !normalized;
    const allButton = `
      <button type="button"
        class="subject-filter__option ${allActive ? "is-active" : ""}"
        role="option"
        aria-selected="${allActive ? "true" : "false"}"
        onclick="App.selectSubjectFilter('subjectId','all')">
        <span class="subject-filter__option-text">
          <span class="subject-filter__option-label">كل المواد</span>
        </span>
        ${allActive ? `<span class="subject-filter__check" aria-hidden="true">${icon("check")}</span>` : ""}
      </button>
    `;

    if (!matches.length && normalized) {
      return `${allButton}<div class="subject-filter__empty">لا توجد مادة مطابقة</div>`;
    }

    return allButton + matches.map((subject) => {
      const active = String(subject.id) === currentId;
      return `
        <button type="button"
          class="subject-filter__option ${active ? "is-active" : ""}"
          role="option"
          aria-selected="${active ? "true" : "false"}"
          onclick="App.selectSubjectFilter('subjectId','${e(subject.id)}')">
          <span class="subject-filter__option-text">
            <span class="subject-filter__option-label">${e(subject.name)}</span>
            ${subject.code ? `<span class="subject-filter__option-sub">${e(subject.code)}</span>` : ""}
          </span>
          ${active ? `<span class="subject-filter__check" aria-hidden="true">${icon("check")}</span>` : ""}
        </button>
      `;
    }).join("");
  }

  function subjectSearchDropdownHtml() {
    const filters = store.subjectFilters;
    const currentId = String(filters.subjectId || "all");
    const selectedSubject = currentId === "all"
      ? null
      : store.getSubjectById(currentId);
    const trimmedQuery = String(filters.query || "").trim();
    const isFiltered = Boolean(selectedSubject) || Boolean(trimmedQuery);
    const badge = selectedSubject ? (selectedSubject.code || selectedSubject.name) : trimmedQuery;
    const isOpen = openFilterMenu === "subjectId";
    const menuId = "subject-filter-menu-subjectId";

    return `
      <div class="subject-filter ${isOpen ? "is-open" : ""}" data-filter-menu="subjectId">
        <button type="button"
          class="subject-filter__trigger ${isFiltered ? "is-active" : ""}"
          aria-expanded="${isOpen ? "true" : "false"}"
          aria-haspopup="listbox"
          aria-controls="${menuId}"
          onclick="App.toggleSubjectFilterMenu('subjectId')">
          <span class="subject-filter__label"><span class="subject-filter__icon" aria-hidden="true">${icon("menu_book")}</span>المادة${isFiltered && badge ? `<span class="subject-filter__selected">${e(badge)}</span>` : ""}</span>
          <span class="subject-filter__chevron" aria-hidden="true">${icon("expand_more")}</span>
        </button>
        <div id="${menuId}" class="subject-filter__menu subject-filter__menu--searchable" role="listbox" aria-label="المادة" ${isOpen ? "" : "hidden"}>
          <div class="subject-filter__search-wrap">
            <input id="subjects-filter-search"
              type="search"
              class="subject-filter__search"
              autocomplete="off"
              placeholder="ابحث باسم المادة أو كودها..."
              value="${e(filters.query)}"
              oninput="App.filterSubjectSearchMenu(this.value)"
              onclick="event.stopPropagation()">
          </div>
          <div id="subject-filter-subject-options" class="subject-filter__options">
            ${subjectSearchOptionsHtml(filters.query)}
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    const filtered = filteredSubjects();
    const result = ui.paginate(filtered, subjectPage);
    subjectPage = result.page;
    const filters = store.subjectFilters;
    const specializations = store.getUniqueSpecializations().map((sp) => ({
      value: sp.id,
      label: sp.code,
      subtitle: sp.name && sp.name !== sp.code ? sp.name : "",
    }));
    const years = config.YEARS.map((value) => ({ value, label: value }));
    const terms = config.TERMS.map((value) => ({ value, label: value }));
    const hasActiveDropdownFilter =
      filters.dept !== "all" ||
      filters.year !== "all" ||
      filters.term !== "all" ||
      filters.subjectId !== "all" ||
      Boolean(String(filters.query || "").trim());

    return `
      <div class="mb-4">
        <h1 class="text-2xl font-extrabold">المواد الدراسية</h1>
        <p class="text-xs text-mu mt-1">اختر مادة لعرض ملفاتها</p>
      </div>

      <div class="filters-toolbar mb-5">
        <div class="subjects-filters" role="group" aria-label="تصفية المواد الدراسية">
          ${filterDropdownHtml("dept", "تخصصات", "كل التخصصات", specializations, filters.dept, "school")}
          ${filterDropdownHtml("year", "السنة الدراسية", "كل السنوات", years, filters.year, "calendar_today")}
          ${filterDropdownHtml("term", "الفصل الدراسي", "كل الفصول", terms, filters.term, "date_range")}
          ${subjectSearchDropdownHtml()}
          ${hasActiveDropdownFilter ? `<button type="button" class="subject-filter__reset" onclick="App.resetSubjectFilters()">${icon("close")} مسح الفلاتر</button>` : ""}
        </div>
        <label class="page-search page-search--compact">
          <span class="page-search__icon" aria-hidden="true">${icon("search")}</span>
          <input class="page-search__input" type="search" autocomplete="off"
            placeholder="ابحث باسم المادة أو كودها..."
            aria-label="ابحث باسم المادة أو كودها"
            value="${e(filters.query)}"
            oninput="App.setSubjectFilter('query',this.value)">
        </label>
      </div>

      <div id="subjects-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${filtered.length
          ? result.items.map(subjectCard).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد مواد مطابقة.</div>`}
      </div>
      <div id="subjects-pagination">${ui.paginationHtml(result.page, result.totalPages, "setSubjectPage")}</div>
    `;
  }

  function refreshStartup(catalogReady = false) {
    const grid = document.getElementById("subjects-grid");
    if (!grid) return;
    if (catalogReady) {
      const filtered = filteredSubjects();
      const result = ui.paginate(filtered, subjectPage);
      subjectPage = result.page;
      grid.innerHTML = filtered.length
        ? result.items.map(subjectCard).join("")
        : `<div class="card text-center text-mu py-12 col-span-full">لا توجد مواد مطابقة.</div>`;
      const pagination = document.getElementById("subjects-pagination");
      if (pagination) pagination.innerHTML = ui.paginationHtml(result.page, result.totalPages, "setSubjectPage");
      const specializations = store.getUniqueSpecializations().map((sp) => ({
        value: sp.id,
        label: sp.code,
        subtitle: sp.name && sp.name !== sp.code ? sp.name : "",
      }));
      const template = document.createElement("template");
      template.innerHTML = filterDropdownHtml("dept", "تخصصات", "كل التخصصات", specializations, store.subjectFilters.dept, "school");
      const deptMenu = document.getElementById("subject-filter-menu-dept");
      if (deptMenu) deptMenu.innerHTML = template.content.querySelector(".subject-filter__menu").innerHTML;
      const options = document.getElementById("subject-filter-subject-options");
      if (options) options.innerHTML = subjectSearchOptionsHtml(store.subjectFilters.query);
    }
    grid.querySelectorAll("[data-subject-id]").forEach((card) => {
      const count = card.querySelector("[data-subject-file-count]");
      const text = `${store.countResourcesForSubject(card.dataset.subjectId)} ملف`;
      if (count && count.textContent !== text) count.textContent = text;
    });
  }

  function resourcesForSubject(id) {
    return store.getState().resources.filter(
      (resource) => String(resource.subject?.id ?? resource.subjectId) === String(id)
    );
  }

  function activeSubjectCategory(id) {
    return subjectFileCategoryFor === String(id) ? subjectFileCategory : "all";
  }

  function filterSubjectResources(resources, category) {
    if (category === "all") return resources;
    return resources.filter((resource) => String(resource.category || "") === String(category));
  }

  function subjectFilesMarkup(resources, category) {
    const visible = filterSubjectResources(resources, category);
    if (!resources.length) {
      return `<div class="card text-center text-mu py-10">لا توجد ملفات لهذه المادة بعد.</div>`;
    }
    if (!visible.length) {
      return `<div class="card text-center text-mu py-10">لا توجد ملفات من هذا النوع.</div>`;
    }
    const result = ui.paginate(visible, subjectFilesPage);
    subjectFilesPage = result.page;
    return `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${result.items
      .map((resource) => window.CourseHub.features.resources.resourceCard(resource, store.isAdmin()))
      .join("")}</div>${ui.paginationHtml(result.page, result.totalPages, "setSubjectFilesPage")}`;
  }

  function categoryPills(current) {
    const items = [{ value: "all", label: "كل الأنواع" }, ...config.FILE_FILTER_CATEGORIES];
    return items
      .map((item) => {
        const active = String(current) === String(item.value);
        return `<button type="button" class="pill ${active ? "on" : ""}" data-subject-category="${e(item.value)}" onclick="App.setSubjectFileCategory('${e(item.value)}')">${e(item.label)}</button>`;
      })
      .join("");
  }

  function renderDetail(id) {
    const subject = store.getSubjectById(id);
    if (!subject) {
      return `<div class="card">المادة غير موجودة. <a href="#subjects" class="text-p underline">العودة للمواد</a></div>`;
    }

    if (subjectFileCategoryFor !== String(id)) subjectFilesPage = 1;
    const canUpload = store.canUpload();
    const resources = resourcesForSubject(id);
    const category = activeSubjectCategory(id);
    const visibleCount = filterSubjectResources(resources, category).length;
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
        ${canUpload ? `<a href="#upload/${e(subject.id)}" class="btn">${icon("upload")} رفع ملف لهذه المادة</a>` : ""}
      </div>

      ${subject.description ? `<p class="text-sm text-mu mb-5">${e(subject.description)}</p>` : ""}

      <div class="flex flex-wrap items-end justify-between gap-3 mb-3">
        <h2 class="font-bold">ملفات المادة (<span id="subject-files-count">${visibleCount}</span>)</h2>
      </div>
      <div class="flex flex-wrap gap-1.5 mb-4" role="group" aria-label="تصفية الملفات حسب النوع">
        ${categoryPills(category)}
      </div>
      <div id="subject-files">
        ${subjectFilesMarkup(resources, category)}
      </div>
    `;
  }

  function setSubjectFileCategory(value) {
    const parsed = window.CourseHub.router.parseHash();
    if (parsed.route !== "subject" || !parsed.argument) return;

    const allowed = new Set(["all", ...config.FILE_FILTER_CATEGORIES.map((item) => item.value)]);
    subjectFileCategory = allowed.has(value) ? value : "all";
    subjectFileCategoryFor = String(parsed.argument);
    subjectFilesPage = 1;

    const resources = resourcesForSubject(parsed.argument);
    const host = document.getElementById("subject-files");
    const count = document.getElementById("subject-files-count");
    if (!host || !count) {
      utils.refresh();
      return;
    }

    count.textContent = String(filterSubjectResources(resources, subjectFileCategory).length);
    host.innerHTML = subjectFilesMarkup(resources, subjectFileCategory);
    document.querySelectorAll("[data-subject-category]").forEach((button) => {
      button.classList.toggle("on", button.getAttribute("data-subject-category") === subjectFileCategory);
    });
  }

  function toggleSubjectFilterMenu(key) {
    const nextOpen = openFilterMenu === key ? null : key;
    openFilterMenu = nextOpen;
    document.querySelectorAll(".subject-filter").forEach((wrap) => {
      const isCurrent = wrap.getAttribute("data-filter-menu") === nextOpen;
      const trigger = wrap.querySelector(".subject-filter__trigger");
      const menu = wrap.querySelector(".subject-filter__menu");
      wrap.classList.toggle("is-open", isCurrent);
      wrap.classList.remove("is-align-end");
      if (trigger) trigger.setAttribute("aria-expanded", String(isCurrent));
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
          if (key === "subjectId") {
            const input = menu.querySelector("#subjects-filter-search");
            queueMicrotask(() => input?.focus());
          }
        }
      }
    });
  }

  function filterSubjectSearchMenu(query) {
    store.subjectFilters.query = String(query ?? "");
    store.subjectFilters.subjectId = "all";
    subjectPage = 1;
    const list = document.getElementById("subject-filter-subject-options");
    if (list) list.innerHTML = subjectSearchOptionsHtml(store.subjectFilters.query);

    const grid = document.getElementById("subjects-grid");
    if (grid) {
      const filtered = filteredSubjects();
      const result = ui.paginate(filtered, subjectPage);
      grid.innerHTML = filtered.length
        ? result.items.map(subjectCard).join("")
        : `<div class="card text-center text-mu py-12 col-span-full">لا توجد مواد مطابقة.</div>`;
      const pagination = document.getElementById("subjects-pagination");
      if (pagination) pagination.innerHTML = ui.paginationHtml(result.page, result.totalPages, "setSubjectPage");
    }
  }

  function selectSubjectFilter(key, value) {
    openFilterMenu = null;
    if (key === "subjectId") {
      store.subjectFilters.query = "";
    }
    setSubjectFilter(key, value);
  }

  function resetSubjectFilters() {
    openFilterMenu = null;
    store.resetSubjectFilters();
    subjectPage = 1;
    utils.refresh();
  }

  function setSubjectFilter(key, value) {
    store.subjectFilters[key] = value;
    subjectPage = 1;

    // Update only the cards while typing so the search input keeps focus.
    if (key === "query" && location.hash.startsWith("#subjects")) {
      const grid = document.getElementById("subjects-grid");
      const filtered = filteredSubjects();
      if (grid) {
        const result = ui.paginate(filtered, subjectPage);
        grid.innerHTML = filtered.length
          ? result.items.map(subjectCard).join("")
          : `<div class="card text-center text-mu py-12 col-span-full">لا توجد مواد مطابقة.</div>`;
        document.getElementById("subjects-pagination").innerHTML = ui.paginationHtml(result.page, result.totalPages, "setSubjectPage");
        return;
      }
    }

    utils.refresh();
  }

  function setSubjectPage(page) {
    subjectPage = page;
    utils.refresh();
    document.getElementById("subjects-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setSubjectFilesPage(page) {
    const parsed = window.CourseHub.router.parseHash();
    if (parsed.route !== "subject" || !parsed.argument) return;
    subjectFilesPage = page;
    const host = document.getElementById("subject-files");
    if (!host) return;
    host.innerHTML = subjectFilesMarkup(resourcesForSubject(parsed.argument), activeSubjectCategory(parsed.argument));
    host.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openSubject(id) {
    location.hash = `subject/${id}`;
  }

  return {
    render,
    renderDetail,
    refreshStartup,
    subjectCard,
    actions: {
      setSubjectFilter,
      toggleSubjectFilterMenu,
      filterSubjectSearchMenu,
      selectSubjectFilter,
      resetSubjectFilters,
      openSubject,
      setSubjectFileCategory,
      setSubjectPage,
      setSubjectFilesPage,
    },
  };
})();
