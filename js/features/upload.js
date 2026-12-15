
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
  }

  function render(preselectedSubjectId = "") {
    if (!store.canUpload()) {
      const user = store.getCurrentUser();
      const guestOrVisitor = store.isGuest() || !user;

      return `
        <div class="card max-w-lg mx-auto text-center py-10">
          <div class="text-p mb-3">${icon("lock")}</div>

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

    const categoryOptions = ui.optionsHtml(
      [
        { value: "", label: "اختر النوع" },
        ...config.CATEGORIES
      ],
      ""
    );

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

        </form>
      </div>
    `;
  }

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

    const picked = hidden?.value ? store.getSubjectById(hidden.value) : null;
    if (picked && normalizeSearch(picked.name) !== normalizeSearch(query)) {
      hidden.value = "";
    } else if (!picked && hidden) {
      hidden.value = "";
    }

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
  async function submitUpload(event) {
    event.preventDefault();

    if (!store.canUpload()) {
      return utils.toast(
        "رفع الملفات متاح للطلاب والمسؤولين فقط.",
        "err"
      );
    }

    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const file = form.file.files[0];

    if (!form.subjectId.value) {
      return utils.toast(
        "اختر المادة من نتائج البحث أولاً.",
        "err"
      );
    }

    if (!file) {
      return utils.toast("اختر ملفاً أولاً", "err");
    }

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
      return utils.toast(
        "الحد الأقصى لحجم الملف هو 20 ميجابايت",
        "err"
      );
    }

    const formData = new FormData();

    formData.append("file", file);
    formData.append("title", form.title.value.trim());
    formData.append("subjectId", form.subjectId.value);
    formData.append("category", form.category.value);

    const teacherName = form.teacherName?.value?.trim();

    if (teacherName) {
      formData.append("teacherName", teacherName);
    }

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
