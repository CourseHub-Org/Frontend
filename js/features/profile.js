/**
 * Feature: Profile
 * Own account summary, plus a public uploader profile opened from a file card.
 * File lists are read with the existing search endpoint and are not written
 * back into the library store, so browsing a profile does not change loaded files.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.profile = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const { escapeHtml: e, icon } = utils;
  let profileSequence = 0;

  function item(symbol, label, value, direction = "") {
    return `
      <div class="profile-item">
        <span class="profile-icon">${icon(symbol)}</span>
        <div class="profile-copy">
          <div class="profile-label">${label}</div>
          <div class="profile-value" ${direction ? `dir="${direction}"` : ""}>${value}</div>
        </div>
      </div>`;
  }

  function decodeId(value) {
    try {
      return decodeURIComponent(String(value || "")).trim();
    } catch (_) {
      return String(value || "").trim();
    }
  }

  function sameId(left, right) {
    return String(left || "") === String(right || "");
  }

  function filesByUploader(resources, userId) {
    return (resources || []).filter((resource) => sameId(resource.uploader?.id, userId));
  }

  function personFromResources(resources, userId) {
    const match = filesByUploader(resources, userId)[0];
    if (!match?.uploader) return null;
    return {
      id: match.uploader.id,
      fullName: match.uploader.fullName || "—",
    };
  }

  function filesHtml(resources) {
    if (!resources.length) {
      return `<div class="card text-center text-mu py-10">لا توجد ملفات مرفوعة بعد.</div>`;
    }
    const card = window.CourseHub.features.resources.resourceCard;
    return `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${resources
      .map((resource) => card(resource, false))
      .join("")}</div>`;
  }

  /**
   * Read the same paged catalog the library already uses.
   * Results stay local to this page.
   */
  async function fetchCatalog() {
    const collected = [];
    let page = 1;
    let totalPages = 1;

    do {
      const result = await api.searchResources({
        page,
        pageSize: 50,
        order: "desc",
      });
      const items = Array.isArray(result) ? result : result?.items || [];
      collected.push(...items);
      totalPages = Number(result?.totalPages) || 1;
      page += 1;
    } while (page <= totalPages && page <= 20);

    return Array.from(new Map(collected.map((resource) => [resource.id, resource])).values());
  }

  function render(userId) {
    const viewId = ++profileSequence;
    const requestedId = decodeId(userId);
    const current = store.getCurrentUser();
    const isOwn = !requestedId || (current && sameId(current.id, requestedId));

    if (isOwn && !current) {
      return `<div class="card">سجّل الدخول لعرض ملفك الشخصي. <a href="#auth" class="text-p underline">تسجيل الدخول</a></div>`;
    }

    const knownResources = store.getState().resources || [];
    const targetId = isOwn ? current.id : requestedId;
    const person = isOwn ? current : personFromResources(knownResources, targetId);
    const uploaded = filesByUploader(knownResources, targetId);

    if (!isOwn && !person && !knownResources.length) {
      setTimeout(() => hydrate(viewId, targetId, false), 0);
      return `<div class="card">جارٍ تحميل الملف الشخصي...</div>`;
    }

    if (!isOwn && !person) {
      setTimeout(() => hydrate(viewId, targetId, false), 0);
      return `
        <div class="card" id="profile-missing">
          جارٍ البحث عن هذا الملف...
          <a href="#resources" class="text-p underline">العودة للملفات</a>
        </div>`;
    }

    setTimeout(() => hydrate(viewId, targetId, isOwn), 0);
    return pageHtml(person, uploaded, isOwn);
  }

  function pageHtml(person, uploaded, isOwn, managedStudent = null) {
    const student = isOwn ? person : managedStudent;
    const specialization = student
      ? store.getSpecializationById(student.specialization?.id)
      : null;
    const specializationName = specialization?.name || student?.specialization?.name || "—";
    const level = student?.suggestedLevel ? `Year ${e(student.suggestedLevel)}` : "—";
    const countLabel = isOwn ? "عدد الملفات التي رفعتها" : "عدد الملفات التي رفعها";
    const title = isOwn ? "ملفي الشخصي" : e(person.fullName || "ملف الطالب");

    const userName = person.fullName || student?.fullName || "—";
    const email = isOwn ? person.email : managedStudent?.email;
    const hasStudentDetails = isOwn || Boolean(managedStudent);
    const identityRow = `<div class="profile-row">
        ${item("person", "الاسم", e(userName))}
        ${email ? item("mail", "البريد الإلكتروني", e(email), "ltr") : item("school", countLabel, `<span id="profile-file-count">${uploaded.length}</span>`, "ltr")}
      </div>`;
    const details = hasStudentDetails
      ? `${identityRow}
        <div class="profile-row">
          ${item("badge", "كود الطالب", e(student?.studentCode || "—"), "ltr")}
          ${item("code", "التخصص", e(specializationName))}
        </div>
        <div class="profile-row">
          ${item("calendar_month", "المستوى المقترح", level, "ltr")}
          ${item("school", countLabel, `<span id="profile-file-count">${uploaded.length}</span>`, "ltr")}
        </div>`
      : `<div class="profile-row">
          ${item("school", countLabel, `<span id="profile-file-count">${uploaded.length}</span>`, "ltr")}
        </div>`;
    const adminViewingStudent = !isOwn && store.isSystemAdmin();
    const studentStatus = managedStudent
      ? `<section class="profile-account-status card" aria-label="حالة حساب الطالب">
          <div><h2 class="font-bold text-p">حالة الحساب</h2><p class="text-sm ${managedStudent.isActive ? "text-ok" : "text-er"} mt-1">${managedStudent.isActive ? "الحساب نشط" : "الحساب محظور"}</p></div>
          <button class="${managedStudent.isActive ? "btn2 !text-er" : "btn"}" type="button"
            onclick="App.setStudentProfileActive('${e(managedStudent.id)}',${!managedStudent.isActive})">
            ${managedStudent.isActive ? "حظر الطالب" : "إلغاء الحظر"}
          </button>
        </section>`
      : adminViewingStudent
        ? `<section class="profile-account-status card" aria-label="إدارة حساب الطالب">
            <div><h2 class="font-bold text-p">إدارة حساب الطالب</h2></div>
            <div class="flex flex-wrap gap-2">
              <button class="btn2 !text-er" type="button" onclick="App.setStudentProfileActive('${e(person.id)}',true)">حظر الطالب</button>
              <button class="btn2" type="button" onclick="App.setStudentProfileActive('${e(person.id)}',false)">إلغاء الحظر</button>
            </div>
          </section>`
        : "";

    const hasPassword = store.getCurrentUser()?.hasPassword !== false;
    return `
      <section class="profile-page" dir="rtl">
        <header class="profile-banner">
          <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" class="profile-university-logo">
          <div class="profile-banner-copy">
            <h1>${title}</h1>
            <p>جامعة 6 أكتوبر · O6U</p>
          </div>
          <div class="profile-avatar" aria-hidden="true">${icon("school")}</div>
        </header>

        <div class="profile-card card">
          ${details}
        </div>

        ${studentStatus}

        ${isOwn ? `
          <section class="profile-password card" aria-labelledby="password-heading">
            <h2 id="password-heading" class="font-bold text-p">تغيير كلمة المرور</h2>
            <p class="text-xs text-mu mt-1 mb-4">${hasPassword ? "أدخل كلمة المرور الحالية، ثم كلمة مرور جديدة." : "أنشئ كلمة مرور لحسابك؛ بعد ذلك يمكنك تسجيل الدخول بالبريد وكلمة المرور."} (8 أحرف على الأقل، وتتضمن حرفًا كبيرًا وصغيرًا ورقمًا).</p>
            <form class="grid gap-3" onsubmit="App.submitPasswordChange(event)">
              ${hasPassword ? `<label class="grid gap-1 text-sm font-semibold">كلمة المرور الحالية
                <input class="input" type="password" name="currentPassword" autocomplete="current-password" required>
              </label>` : ""}
              <label class="grid gap-1 text-sm font-semibold">كلمة المرور الجديدة
                <input class="input" type="password" name="newPassword" autocomplete="new-password" minlength="8" required>
              </label>
              <label class="grid gap-1 text-sm font-semibold">تأكيد كلمة المرور الجديدة
                <input class="input" type="password" name="confirmPassword" autocomplete="new-password" minlength="8" required>
              </label>
              <button class="btn justify-center" type="submit">حفظ كلمة المرور الجديدة</button>
            </form>
          </section>` : ""}

        <section class="profile-files">
          <h2>الملفات المرفوعة</h2>
          <div id="profile-files">${filesHtml(uploaded)}</div>
        </section>

        <footer class="profile-footer"><b>O6U</b></footer>
      </section>
    `;
  }

  async function submitPasswordChange(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form));
    if (values.newPassword !== values.confirmPassword) {
      utils.toast("تأكيد كلمة المرور الجديدة غير مطابق.", "err");
      return;
    }

    utils.setLoading(button, true, "جارٍ تغيير كلمة المرور...");
    try {
      await api.changePassword({
        currentPassword: String(values.currentPassword || ""),
        newPassword: String(values.newPassword || ""),
      });
      form.reset();
      utils.toast("تم تغيير كلمة المرور بنجاح.", "ok");
    } catch (error) {
      utils.toast(error?.message || "تعذر تغيير كلمة المرور.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  async function hydrate(viewId, targetId, isOwn) {
    try {
      const [catalog, managedStudentResult] = await Promise.all([
        fetchCatalog(),
        !isOwn && store.isAdmin()
          ? api.getAdminStudent(targetId).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (viewId !== profileSequence) return;
      if (!location.hash.startsWith("#profile")) return;

      const uploaded = filesByUploader(catalog, targetId);
      const person = isOwn
        ? store.getCurrentUser()
        : personFromResources(catalog, targetId);
      const managedStudent = !isOwn && store.isAdmin()
        ? managedStudentResult
        : null;

      if (!person) {
        const host = document.getElementById("app");
        if (host && viewId === profileSequence) {
          host.innerHTML = `<div class="card">هذا الملف غير موجود. <a href="#resources" class="text-p underline">العودة للملفات</a></div>`;
        }
        return;
      }

      if (!isOwn && store.isAdmin()) {
        const host = document.getElementById("app");
        if (host && viewId === profileSequence) {
          host.innerHTML = pageHtml(person, uploaded, false, managedStudent);
        }
        return;
      }

      const count = document.getElementById("profile-file-count");
      const files = document.getElementById("profile-files");
      if (!count || !files) {
        const host = document.getElementById("app");
        if (host && viewId === profileSequence) host.innerHTML = pageHtml(person, uploaded, isOwn);
        return;
      }

      count.textContent = String(uploaded.length);
      files.innerHTML = filesHtml(uploaded);
    } catch (_) {
      const files = document.getElementById("profile-files");
      if (viewId === profileSequence && files && !files.childElementCount) {
        files.innerHTML = `<div class="card text-center text-mu py-10">تعذر تحميل ملفات هذا الشخص.</div>`;
      }
    }
  }

  async function setStudentProfileActive(studentId, isActive) {
    const action = isActive ? "حظر" : "إلغاء حظر";
    if (!window.confirm(`هل تريد ${action} هذا الطالب؟`)) return;
    try {
      await api.setStudentActive(studentId, isActive);
      utils.toast(isActive ? "تم حظر الطالب." : "تم إلغاء حظر الطالب.", "ok");
      utils.refresh();
    } catch (error) {
      utils.toast(error?.message || `تعذر ${action} الطالب.`, "err");
    }
  }

  return { render, actions: { submitPasswordChange, setStudentProfileActive } };
})();
