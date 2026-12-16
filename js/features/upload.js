/**
 * Feature: Upload
 * PDF/HTML upload form (Student + Admin) with built-in Sliding-Window
 * smart search on the Subject Name and Teacher Name fields.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.upload = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const config = window.CourseHub.config;
  const { icon, escapeHtml: e } = utils;

  /** Last suggestion list per field, so picks are done by index (no quoting issues). */
  const lastResults = { subject: [], teacher: [] };

  // ---------- Smart search engine (Sliding Window) ----------
  // Slides a window (query length -1, 0, +1) across the text and keeps the
  // smallest edit distance. Exact substrings score 0; typos still match.

  /** Normalize Arabic/Latin text so أحمد == احمد, مادة == مادّه, etc. */
  function normalize(value) {
    return String(value ?? "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // diacritics + tatweel
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/\s+/g, " ")
      .trim();
  }

  /** Levenshtein distance (two-row DP). */
  function editDistance(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const curr = [i];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = curr;
    }
    return prev[b.length];
  }

  /** Lowest normalized distance between query and any window of text. */
  function windowScore(query, text) {
    const q = query.length;
    if (!q || !text) return 1;
    if (text.includes(query)) return text.startsWith(query) ? -0.1 : 0;

    let best = Infinity;
    for (const size of [q - 1, q, q + 1]) {
      if (size < 1) continue;
      if (text.length <= size) {
        best = Math.min(best, editDistance(query, text));
        continue;
      }
      for (let i = 0; i + size <= text.length; i++) {
        best = Math.min(best, editDistance(query, text.slice(i, i + size)));
        if (best === 0) return 0;
      }
    }
    return best / q;
  }

  /** Returns items sorted by relevance. getTexts(item) -> string[] fields. */
  function smartSearch(query, items, getTexts, { limit = 50, threshold = 0.34 } = {}) {
    const q = normalize(query);
    if (!q) return [];
    // Very short queries: exact substring only (avoid noisy fuzzy matches)
    const maxScore = q.length < 3 ? 0 : threshold;

    return items
      .map((item) => ({
        item,
        score: Math.min(...getTexts(item).map((t) => windowScore(q, normalize(t)))),
      }))
      .filter((r) => r.score <= maxScore)
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)
      .map((r) => r.item);
  }

  // ---------- Data sources ----------

  function getSubjects() {
    const subjects = store.getState().subjects || [];
    const user = store.getCurrentUser();
    return store.isCohortAdmin()
      ? subjects.filter((subject) => subject.specializations?.some((link) => Number(link.level) === Number(user?.suggestedLevel)))
      : subjects;
  }

  /** Unique teacher names collected from subjects and existing resources. */
  function getTeacherNames() {
    const state = store.getState();
    const names = new Set();
    const add = (value) => {
      const name = String(value ?? "").trim();
      if (name) names.add(name);
    };

    (state.subjects || []).forEach((s) => {
      add(s.teacherName);
      (s.teachers || []).forEach((t) => add(typeof t === "string" ? t : t?.name));
    });
    (state.resources || []).forEach((r) => add(r.teacherName));

    return [...names];
  }

  // ---------- Render ----------

  function suggestionsHtml(kind, items) {
    lastResults[kind] = items;
    if (!items.length) {
      return `<li class="smart-empty">${
        kind === "teacher"
          ? "لا توجد أسماء مطابقة — يمكنك كتابة الاسم يدوياً"
          : "لا توجد نتائج مطابقة"
      }</li>`;
    }
    return items
      .map((item, index) => {
        const label =
          kind === "subject"
            ? `${item.code ? item.code + " · " : ""}${item.name}`
            : item;
        return `<li class="smart-item" role="option" data-index="${index}">${e(label)}</li>`;
      })
      .join("");
  }

  function smartInput({ kind, name, placeholder, required, value = "" }) {
    return `
      <div class="smart-field" data-kind="${kind}">
        <input class="input" type="text" name="${name}" autocomplete="off"
               value="${e(value)}" ${required ? "required" : ""} placeholder="${placeholder}">
        <button type="button" class="smart-toggle" tabindex="-1" aria-label="عرض القائمة">
          ${icon("expand_more")}
        </button>
        <ul class="smart-list" role="listbox" hidden></ul>
      </div>`;
  }

  function render(preselectedSubjectId = "") {
    if (!store.canUpload()) {
      const user = store.getCurrentUser();
      const guestOrVisitor = store.isGuest() || !user;
      return `
        <div class="card max-w-lg mx-auto text-center py-10">
          <div class="text-p mb-3">${icon("lock")}</div>
          <h1 class="text-xl font-bold">${guestOrVisitor ? "سجّل الدخول لرفع ملف" : "ليس لديك صلاحية رفع الملفات"}</h1>
          <p class="text-xs text-mu mt-2">${guestOrVisitor ? "يمكنك التصفح والبحث وتحميل الملفات كضيف. رفع الملفات يتطلب حساب طالب أو مسؤول." : "حسابك الحالي لا يمتلك صلاحية رفع الملفات."}</p>
          ${guestOrVisitor ? `<a href="#auth" class="btn mt-4" onclick="App.setAuthTab('register')">${icon("login")} إنشاء حساب</a>` : ""}
        </div>`;
    }

    const categoryOptions = ui.optionsHtml(
      [{ value: "", label: "اختر النوع" }, ...config.CATEGORIES],
      ""
    );

    const preselected = preselectedSubjectId
      ? store.getSubjectById(preselectedSubjectId)
      : null;
    const preselectedLabel = preselected
      ? `${preselected.code ? preselected.code + " · " : ""}${preselected.name}`
      : "";

    return `
      <div class="max-w-2xl mx-auto">
        <h1 class="text-2xl font-extrabold mb-1">رفع ملف جديد</h1>
        <p class="upload-hint mb-5">الملفات المقبولة: PDF أو HTML، بحد أقصى 5 ميجابايت.</p>

        <form class="upload-form card grid" onsubmit="App.submitUpload(event)">
          ${ui.field("عنوان الملف", `<input class="input" name="title" required maxlength="200" placeholder="مثال: ملخص الفصل الأول">`)}

          ${ui.field(
            "اسم المادة (بحث ذكي)",
            `${smartInput({ kind: "subject", name: "subjectSearch", placeholder: "ابدأ بكتابة اسم المادة أو كودها…", required: true, value: preselectedLabel })}
             <input type="hidden" name="subjectId" value="${e(preselected ? preselected.id : "")}">`
          )}

          ${ui.field(
            "اسم المدرّس (بحث ذكي — اختياري)",
            smartInput({ kind: "teacher", name: "teacherName", placeholder: "ابدأ بكتابة اسم المدرّس…", required: false })
          )}

          ${ui.field("النوع", `<select class="input" name="category" required>${categoryOptions}</select>`)}
          ${ui.field("السنة الدراسية (اختياري)", `<input class="input" type="number" name="academicYear" min="1" max="2100" placeholder="مثال: 4 أو 2025">`)}
          ${ui.field("وصف (اختياري)", `<textarea class="input" name="description" rows="3" maxlength="1000" placeholder="وصف مختصر للملف"></textarea>`)}
          ${ui.field("الملف (PDF أو HTML)", `<input class="input" name="file" type="file" accept="application/pdf,text/html,.pdf,.html" required>`)}
          <button class="btn justify-center" type="submit">${icon("upload")} رفع الملف</button>
        </form>
      </div>
    `;
  }

  // ---------- Smart search actions ----------

  function showList(input, kind, query) {
    const list = input.parentElement.querySelector(".smart-list");
    const q = query.trim();

    let results;
    if (kind === "subject") {
      const all = [...getSubjects()].sort((a, b) =>
        String(a.name).localeCompare(String(b.name), "ar")
      );
      results = q
        ? smartSearch(q, all, (s) => [s.name, s.code || ""])
        : all;
    } else {
      const all = getTeacherNames().sort((a, b) => a.localeCompare(b, "ar"));
      results = q ? smartSearch(q, all, (t) => [t]) : all;
    }

    list.innerHTML = suggestionsHtml(kind, results);
    list.hidden = false;
  }

  /** Typing: a previously picked subject is no longer valid. */
  function smartSuggest(input, kind) {
    if (kind === "subject" && input.form.elements.subjectId) {
      input.form.elements.subjectId.value = "";
    }
    showList(input, kind, input.value);
  }

  /** Focus / click: open the menu without touching the current selection. */
  function openSuggestions(input, kind) {
    const hasPick = kind === "subject" && input.form.elements.subjectId?.value;
    showList(input, kind, hasPick ? "" : input.value);
  }

  function pickItem(li) {
    const wrapper = li.closest(".smart-field");
    const kind = wrapper.dataset.kind;
    const item = lastResults[kind][Number(li.dataset.index)];
    if (item === undefined) return;
    const input = wrapper.querySelector("input");

    if (kind === "subject") {
      input.value = `${item.code ? item.code + " · " : ""}${item.name}`;
      input.form.elements.subjectId.value = item.id;
    } else {
      input.value = item;
    }
    wrapper.querySelector(".smart-list").hidden = true;
  }

  // ---------- Delegated events (no dependency on App registration) ----------
  // The menu closes only when you click outside, press Esc or Tab, or pick an
  // item. Scrolling or dragging the list's scrollbar never closes it.

  function bindEvents() {
    if (window.CourseHub._smartUploadBound) return;
    window.CourseHub._smartUploadBound = true;

    const fieldOf = (el) => el?.closest?.(".smart-field");

    const closeAll = (except) => {
      document.querySelectorAll(".smart-field").forEach((wrapper) => {
        if (wrapper !== except) {
          const list = wrapper.querySelector(".smart-list");
          if (list) list.hidden = true;
        }
      });
    };

    document.addEventListener("input", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        smartSuggest(ev.target, wrapper.dataset.kind);
      }
    });

    document.addEventListener("focusin", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        closeAll(wrapper);
        openSuggestions(ev.target, wrapper.dataset.kind);
      }
    });

    document.addEventListener("click", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        openSuggestions(ev.target, wrapper.dataset.kind);
      }
    });

    document.addEventListener("mousedown", (ev) => {
      const wrapper = fieldOf(ev.target);

      // Clicked outside any smart field: close every menu.
      if (!wrapper) {
        closeAll();
        return;
      }
      closeAll(wrapper);

      const item = ev.target.closest(".smart-item");
      if (item) {
        ev.preventDefault();
        pickItem(item);
        return;
      }

      const toggle = ev.target.closest(".smart-toggle");
      if (toggle) {
        ev.preventDefault();
        const input = wrapper.querySelector("input");
        const list = wrapper.querySelector(".smart-list");
        if (!list.hidden) {
          list.hidden = true;
        } else {
          input.focus();
          openSuggestions(input, wrapper.dataset.kind);
        }
        return;
      }

      // Scrollbar, padding or the "no results" row: keep focus in the input.
      if (ev.target.closest(".smart-list")) ev.preventDefault();
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" || ev.key === "Tab") closeAll();
    });
  }

  bindEvents();

  // ---------- Submit ----------

  async function submitUpload(event) {
    event.preventDefault();
    if (!store.canUpload()) {
      return utils.toast("ليس لديك صلاحية رفع الملفات.", "err");
    }
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const file = form.file.files[0];

    if (!form.subjectId.value) {
      return utils.toast("اختر المادة من نتائج البحث", "err");
    }
    if (!file) return utils.toast("اختر ملفاً أولاً", "err");

    const extension = utils.fileExtension(file.name);
    if (!config.ALLOWED_EXTENSIONS.includes(extension)) {
      return utils.toast("الملفات المقبولة: PDF أو HTML فقط", "err");
    }
    if (file.size === 0) {
      return utils.toast("الملف فارغ. اختر ملف PDF أو HTML صالحاً.", "err");
    }
    if (file.size > config.MAX_FILE_SIZE) {
      return utils.toast("الحد الأقصى لحجم الملف هو 5 ميجابايت", "err");
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", form.title.value.trim());
    formData.append("subjectId", form.subjectId.value);
    formData.append("category", form.category.value);

    const teacherName = form.teacherName.value.trim();
    if (teacherName) formData.append("teacherName", teacherName);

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

  return {
    render,
    actions: { submitUpload },
  };
})();
