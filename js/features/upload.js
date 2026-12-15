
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
<<<<<<< HEAD

  const { icon, escapeHtml: e } = utils;

  // Auto-hide timers
  const suggestionTimers = {
    subject: null,
    teacher: null,
  };

  function clearSuggestionsTimer(type) {
    clearTimeout(suggestionTimers[type]);
    suggestionTimers[type] = null;
  }

  function hideUploadSuggestions(type) {
    clearSuggestionsTimer(type);

    const id = type === "subject"
      ? "upload-subject-suggestions"
      : "upload-teacher-suggestions";

    const container = document.getElementById(id);

    if (container) container.hidden = true;
  }

  function scheduleSuggestionsHide(type) {
    clearSuggestionsTimer(type);

    suggestionTimers[type] = setTimeout(() => {
      const id = type === "subject"
        ? "upload-subject-suggestions"
        : "upload-teacher-suggestions";

      const container = document.getElementById(id);

      if (container) container.hidden = true;

      suggestionTimers[type] = null;
    }, 1000);
  }

  // Sliding Window fuzzy matching
  function normalizeSearch(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[^\p{L}\p{N}]+/gu, "")
      .trim();
  }

  function editDistance(a, b) {
    const row = Array.from(
      { length: b.length + 1 },
      (_, i) => i
    );

    for (let i = 1; i <= a.length; i += 1) {
      let diagonal = row[0];
      row[0] = i;

      for (let j = 1; j <= b.length; j += 1) {
        const above = row[j];

        row[j] = Math.min(
          row[j] + 1,
          row[j - 1] + 1,
          diagonal + (a[i - 1] === b[j - 1] ? 0 : 1)
        );

        diagonal = above;
      }
    }

    return row[b.length];
  }

  function slidingWindowScore(query, candidate) {
    const q = normalizeSearch(query);
    const c = normalizeSearch(candidate);

    if (!q || !c) return 0;
    if (c.includes(q)) return 1;
    if (q.length < 2 || c.length < 2) return 0;

    let best = 0;

    const minLength = Math.max(1, q.length - 1);
    const maxLength = Math.min(c.length, q.length + 2);

    for (let length = minLength; length <= maxLength; length++) {
      for (let i = 0; i <= c.length - length; i++) {
        const window = c.slice(i, i + length);

        const score =
          1 -
          editDistance(q, window) /
          Math.max(q.length, window.length);

        if (score > best) best = score;
      }
    }

    return best;
  }

  // Collect teacher names from available data
  function getTeacherNames() {
    const state = store.getState();
    const names = [];

    const add = (value) => {
      if (typeof value === "string" && value.trim()) {
        names.push(value.trim());
      }
    };

    [
      ...(state.subjects || []),
      ...(state.resources || [])
    ].forEach((item) => {
      add(item.teacherName);
      add(item.professorName);
      add(item.instructorName);

      add(item.teacher?.fullName);
      add(item.professor?.fullName);
      add(item.instructor?.fullName);
    });

    return [...new Set(names)];
  }

  function eAttr(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/'/g, "&#39;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
=======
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
    return store.getState().subjects || [];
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
>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)
  }

  function render(preselectedSubjectId = "") {
    if (!store.canUpload()) {
      const user = store.getCurrentUser();
      const guestOrVisitor = store.isGuest() || !user;

      return `
        <div class="card max-w-lg mx-auto text-center py-10">
          <div class="text-p mb-3">${icon("lock")}</div>
<<<<<<< HEAD

          <h1 class="text-xl font-bold">
            ${guestOrVisitor
              ? "أنشئ حساب طالب لرفع ملف"
              : "ليس لديك صلاحية رفع الملفات"}
          </h1>

          <p class="text-xs text-mu mt-2">
            ${guestOrVisitor
              ? "يمكنك التصفح والبحث وتحميل الملفات كضيف. رفع الملفات يتطلب حساباً."
              : "رفع الملفات متاح للطلاب والمسؤولين فقط."}
          </p>

          ${guestOrVisitor
            ? `<a href="#auth" class="btn mt-4"
                 onclick="App.setAuthTab('register')">
                 ${icon("login")} إنشاء حساب
               </a>`
            : ""}
        </div>`;
    }

    const subjects = store.getState().subjects || [];

    const selectedSubject = subjects.find(
      (subject) =>
        String(subject.id) === String(preselectedSubjectId)
    );

=======
          <h1 class="text-xl font-bold">${guestOrVisitor ? "سجّل الدخول لرفع ملف" : "ليس لديك صلاحية رفع الملفات"}</h1>
          <p class="text-xs text-mu mt-2">${guestOrVisitor ? "يمكنك التصفح والبحث وتحميل الملفات كضيف. رفع الملفات يتطلب حساب طالب أو مسؤول." : "حسابك الحالي لا يمتلك صلاحية رفع الملفات."}</p>
          ${guestOrVisitor ? `<a href="#auth" class="btn mt-4" onclick="App.setAuthTab('register')">${icon("login")} إنشاء حساب</a>` : ""}
        </div>`;
    }

>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)
    const categoryOptions = ui.optionsHtml(
      [
        { value: "", label: "اختر النوع" },
        ...config.CATEGORIES
      ],
      ""
    );

<<<<<<< HEAD
    const subjectSuggestions = subjects.slice(0, 8).map((subject) => `
      <button
        type="button"
        class="upload-suggestion"
        onmousedown="event.preventDefault()"
        onclick="App.chooseUploadSubject('${eAttr(subject.id)}')"
      >
        <span>${e(subject.name)}</span>
        <small>${e(subject.code || "")}</small>
      </button>
    `).join("");

    const teacherSuggestions = getTeacherNames().slice(0, 8).map((name) => `
      <button
        type="button"
        class="upload-suggestion"
        onmousedown="event.preventDefault()"
        onclick="App.chooseUploadTeacher('${eAttr(name)}')"
      >
        ${e(name)}
      </button>
    `).join("");

    return `
      <div class="max-w-2xl mx-auto">

        <h1 class="text-2xl font-extrabold mb-1">
          رفع ملف جديد
        </h1>

        <p class="upload-hint mb-5">
          ${store.isAdmin()
            ? "يمكنك رفع الملفات بصفتك مسؤولاً."
            : "ساهم في إثراء مكتبة دفعتك."}
          الملفات المقبولة: PDF أو HTML، بحد أقصى 20 ميجابايت.
        </p>

        <form
          class="upload-form card grid"
          onsubmit="App.submitUpload(event)"
        >

          ${ui.field(
            "عنوان الملف",
            `<input
              class="input"
              name="title"
              required
              maxlength="200"
              placeholder="مثال: ملخص الفصل الأول"
            >`
          )}

          <div class="field upload-autocomplete">

            <label class="field-label" for="upload-subject-search">
              المادة
            </label>

            <input
              class="input"
              id="upload-subject-search"
              type="text"
              autocomplete="off"
              required
              placeholder="اكتب اسم المادة أو جزءاً منه..."
              value="${e(selectedSubject?.name || "")}"
              oninput="App.searchUploadSubject(this.value)"
              onfocus="App.searchUploadSubject(this.value)"
              onblur="App.hideUploadSuggestions('subject')"
            >

            <input
              type="hidden"
              name="subjectId"
              id="upload-subject-id"
              value="${e(selectedSubject?.id || "")}"
            >

            <div
              id="upload-subject-suggestions"
              class="upload-suggestions"
              hidden
            >
              ${subjectSuggestions}
            </div>

            <p class="upload-search-hint">
              بحث ذكي يتحمل الأخطاء البسيطة في كتابة اسم المادة.
            </p>

          </div>

          <div class="field upload-autocomplete">

            <label class="field-label" for="upload-teacher-search">
              اسم المدرس (Teacher)
            </label>

            <input
              class="input"
              id="upload-teacher-search"
              name="teacherName"
              type="text"
              maxlength="150"
              autocomplete="off"
              placeholder="اكتب اسم المدرس..."
              oninput="App.searchUploadTeacher(this.value)"
              onfocus="App.searchUploadTeacher(this.value)"
              onblur="App.hideUploadSuggestions('teacher')"
            >

            <div
              id="upload-teacher-suggestions"
              class="upload-suggestions"
              hidden
            >
              ${teacherSuggestions}
            </div>

            <p class="upload-search-hint">
              يمكنك كتابة الاسم مباشرة أو اختيار اقتراح.
            </p>

          </div>

          ${ui.field(
            "النوع",
            `<select class="input" name="category" required>
              ${categoryOptions}
            </select>`
          )}

          ${ui.field(
            "السنة الدراسية (اختياري)",
            `<input
              class="input"
              type="number"
              name="academicYear"
              min="1"
              max="2100"
              placeholder="مثال: 4 أو 2025"
            >`
          )}

          ${ui.field(
            "وصف (اختياري)",
            `<textarea
              class="input"
              name="description"
              rows="3"
              maxlength="1000"
              placeholder="وصف مختصر للملف"
            ></textarea>`
          )}

          ${ui.field(
            "الملف (PDF أو HTML)",
            `<input
              class="input"
              name="file"
              type="file"
              accept="application/pdf,text/html,.pdf,.html"
              required
            >`
          )}

          <button class="btn justify-center" type="submit">
            ${icon("upload")} رفع الملف
          </button>

=======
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
>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)
        </form>
      </div>
    `;
  }

<<<<<<< HEAD
  function renderSuggestions(containerId, items, onSelect) {
    const container = document.getElementById(containerId);

    if (!container) return;

    container.innerHTML = items.length
      ? items.map((item) => `
          <button
            type="button"
            class="upload-suggestion"
            onmousedown="event.preventDefault()"
            onclick="${onSelect}('${eAttr(item.value)}')"
          >
            <span>${e(item.label)}</span>
            ${item.meta ? `<small>${e(item.meta)}</small>` : ""}
          </button>
        `).join("")
      : `<div class="upload-no-suggestions">
           لا توجد نتائج مطابقة
         </div>`;

    container.hidden = false;
  }

  // Subject search
  function searchUploadSubject(query) {
    clearSuggestionsTimer("subject");

    const subjects = store.getState().subjects || [];

    const results = subjects.map((subject) => ({
      value: subject.id,
      label: subject.name,
      meta: subject.code || "",
      score: slidingWindowScore(
        query,
        `${subject.name} ${subject.code || ""}`
      ),
    }))
      .filter(
        (item) =>
          !normalizeSearch(query) || item.score >= 0.48
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    const hidden = document.getElementById("upload-subject-id");

    if (hidden) hidden.value = "";

    renderSuggestions(
      "upload-subject-suggestions",
      results,
      "App.chooseUploadSubject"
    );

    scheduleSuggestionsHide("subject");
  }

  function chooseUploadSubject(id) {
    clearSuggestionsTimer("subject");

    const subject = store.getSubjectById(id);

    if (!subject) return;

    const input = document.getElementById("upload-subject-search");
    const hidden = document.getElementById("upload-subject-id");

    if (input) input.value = subject.name;
    if (hidden) hidden.value = subject.id;

    hideUploadSuggestions("subject");
  }

  // Teacher search
  function searchUploadTeacher(query) {
    clearSuggestionsTimer("teacher");

    const results = getTeacherNames().map((name) => ({
      value: name,
      label: name,
      score: slidingWindowScore(query, name),
    }))
      .filter(
        (item) =>
          !normalizeSearch(query) || item.score >= 0.48
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    renderSuggestions(
      "upload-teacher-suggestions",
      results,
      "App.chooseUploadTeacher"
    );

    scheduleSuggestionsHide("teacher");
  }

  function chooseUploadTeacher(name) {
    clearSuggestionsTimer("teacher");

    const input = document.getElementById("upload-teacher-search");

    if (input) input.value = name;

    hideUploadSuggestions("teacher");
  }

  // Upload submission
=======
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

  function smartSuggest(input, kind) {
    if (kind === "subject" && input.form.elements.subjectId) {
      input.form.elements.subjectId.value = "";
    }
    showList(input, kind, input.value);
  }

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

  function bindEvents() {
    if (window.CourseHub._smartUploadBound) return;
    window.CourseHub._smartUploadBound = true;

    const fieldOf = (el) => el?.closest?.(".smart-field");

    document.addEventListener("input", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        smartSuggest(ev.target, wrapper.dataset.kind);
      }
    });

    document.addEventListener("focusin", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        openSuggestions(ev.target, wrapper.dataset.kind);
      }
    });

    document.addEventListener("click", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        openSuggestions(ev.target, wrapper.dataset.kind);
      }
    });

    // mousedown + preventDefault keeps focus in the input (no blur flicker)
    document.addEventListener("mousedown", (ev) => {
      const item = ev.target.closest?.(".smart-item");
      if (item) {
        ev.preventDefault();
        pickItem(item);
        return;
      }
      const toggle = ev.target.closest?.(".smart-toggle");
      if (toggle) {
        ev.preventDefault();
        const wrapper = fieldOf(toggle);
        const input = wrapper.querySelector("input");
        const list = wrapper.querySelector(".smart-list");
        if (!list.hidden) {
          list.hidden = true;
        } else {
          input.focus();
          openSuggestions(input, wrapper.dataset.kind);
        }
      }
    });

    document.addEventListener("focusout", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        wrapper.querySelector(".smart-list").hidden = true;
      }
    });
  }

  bindEvents();

  // ---------- Submit ----------

>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)
  async function submitUpload(event) {
    event.preventDefault();

    if (!store.canUpload()) {
<<<<<<< HEAD
      return utils.toast(
        "رفع الملفات متاح للطلاب والمسؤولين فقط.",
        "err"
      );
=======
      return utils.toast("ليس لديك صلاحية رفع الملفات.", "err");
>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)
    }

    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const file = form.file.files[0];

    if (!form.subjectId.value) {
<<<<<<< HEAD
      return utils.toast(
        "اختر المادة من نتائج البحث أولاً.",
        "err"
      );
    }

    if (!file) {
      return utils.toast("اختر ملفاً أولاً", "err");
    }
=======
      return utils.toast("اختر المادة من نتائج البحث", "err");
    }
    if (!file) return utils.toast("اختر ملفاً أولاً", "err");
>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)

    const extension = utils.fileExtension(file.name);

    if (!config.ALLOWED_EXTENSIONS.includes(extension)) {
      return utils.toast(
        "الملفات المقبولة: PDF أو HTML فقط",
        "err"
      );
    }

    if (file.size === 0) {
      return utils.toast(
        "الملف فارغ. اختر ملف PDF أو HTML صالحاً.",
        "err"
      );
    }

    if (file.size > config.MAX_FILE_SIZE) {
<<<<<<< HEAD
      return utils.toast(
        "الحد الأقصى لحجم الملف هو 20 ميجابايت",
        "err"
      );
=======
      return utils.toast("الحد الأقصى لحجم الملف هو 5 ميجابايت", "err");
>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)
    }

    const formData = new FormData();

    formData.append("file", file);
    formData.append("title", form.title.value.trim());
    formData.append("subjectId", form.subjectId.value);
    formData.append("category", form.category.value);

<<<<<<< HEAD
    const teacherName = form.teacherName?.value?.trim();

    if (teacherName) {
      formData.append("teacherName", teacherName);
    }
=======
    const teacherName = form.teacherName.value.trim();
    if (teacherName) formData.append("teacherName", teacherName);
>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)

    const description = form.description.value.trim();

    if (description) {
      formData.append("description", description);
    }

    const academicYear = form.academicYear?.value?.trim();

    if (academicYear) {
      formData.append("academicYear", academicYear);
    }

    utils.setLoading(button, true, "جارٍ الرفع...");

    try {
      await api.uploadResource(formData);

      await window.CourseHub.data.loadResources();

      utils.toast("تم رفع الملف بنجاح", "ok");

      form.reset();

      location.hash = "resources";

    } catch (error) {
      utils.toast(
        error.message || "فشل رفع الملف",
        "err"
      );

    } finally {
      utils.setLoading(button, false);
    }
  }

  return {
    render,
<<<<<<< HEAD

    actions: {
      submitUpload,

      searchUploadSubject,
      chooseUploadSubject,

      searchUploadTeacher,
      chooseUploadTeacher,

      hideUploadSuggestions,
    },
  };

})();
=======
    actions: { submitUpload },
  };
})();
>>>>>>> 5f50439 (el mara de bgad adding a smart search , handling UI of non loged in user, fix uploading issue of the Admin)
