/**
 * Feature: Profile
 * Own account summary, plus a public user profile opened from system references.
 * File lists are read with the existing search endpoint and are not written
 * back into the library store, so browsing a profile does not change loaded files.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.profile = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const { escapeHtml: e, icon } = utils;
  let profileSequence = 0;
  let filePage = 1;
  let displayedFiles = [];
  let hasPendingProfileChange = false;
  let profileChangeNoteTimer = 0;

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
      ...match.uploader,
      id: match.uploader.id,
      fullName: match.uploader.fullName || "—",
    };
  }

  function filesHtml(resources) {
    displayedFiles = resources;
    if (!resources.length) {
      return `<div class="card text-center text-mu py-10">لا توجد ملفات مرفوعة بعد.</div>`;
    }
    const card = window.CourseHub.features.resources.resourceCard;
    const page = ui.paginate(resources, filePage, 12);
    filePage = page.page;
    return `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${page.items
      .map((resource) => card(resource, false))
      .join("")}</div>${ui.paginationHtml(page.page, page.totalPages, "setProfileFilesPage")}`;
  }

  function setProfileFilesPage(page) {
    filePage = page;
    const host = document.getElementById("profile-files");
    if (host) { host.innerHTML = filesHtml(displayedFiles); host.scrollIntoView({ block: "start", behavior: "smooth" }); }
  }

  let requestsTab = "all";

  function setRequestsTab(tab) {
    requestsTab = ["all", "files", "profile"].includes(tab) ? tab : "all";
    utils.refresh();
  }

  function renderCollection(kind) {
    const currentUser = store.getCurrentUser();
    if (!currentUser || store.isGuest()) return `<div class="card">سجّل الدخول أولًا.</div>`;
    if (kind === "requests") {
      if (requestsTab !== "files") queueMicrotask(() => loadMyProfileChanges());
      const tabs = [
        ["all", "الكل"],
        ["files", "طلبات رفع الملفات"],
        ["profile", "طلبات التعديل"],
      ];
      return `<section class="profile-page"><a class="btn2" href="#profile">${icon("arrow_forward")} العودة للبروفايل</a>
        <nav class="card flex flex-wrap gap-2" aria-label="تصفية الطلبات">
          ${tabs.map(([key, label]) => `<button type="button" class="btn2 ${requestsTab === key ? "!bg-p !text-white" : ""}" aria-pressed="${requestsTab === key}" onclick="App.setRequestsTab('${key}')">${label}</button>`).join("")}
        </nav>
        ${requestsTab !== "profile" ? window.CourseHub.changes.renderMine() : ""}
        ${requestsTab !== "files" ? `<section class="card grid gap-3"><h2 class="text-xl font-bold">طلبات تعديل بياناتي</h2><div id="my-profile-changes" class="grid gap-2 text-sm"></div></section>` : ""}
      </section>`;
    }
    const uploaded = (store.getState().resources || []).filter((resource) => String(resource.uploader?.id || "") === String(currentUser.id));
    return `<section class="profile-page"><a class="btn2" href="#profile">${icon("arrow_forward")} العودة للبروفايل</a>
      ${window.CourseHub.personalFiles.renderSection()}
      <section class="card grid gap-3"><h2 class="text-xl font-bold">الملفات التي رفعتها (${uploaded.length})</h2><div id="profile-files">${filesHtml(uploaded)}</div></section>
    </section>`;
  }

  function formatBytes(bytes) {
    const value = Math.max(0, Number(bytes) || 0);
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} كيلوبايت`;
    return `${(value / (1024 * 1024)).toFixed(1)} ميجابايت`;
  }

  function uploadQuotaHtml(quota) {
    if (!quota) return `<section class="profile-upload-quota card" id="profile-upload-quota"><span class="text-mu">تعذر تحميل مساحة الرفع.</span></section>`;
    const limit = Math.max(1, Number(quota.limitBytes) || window.CourseHub.config.MAX_USER_UPLOAD_SIZE);
    const used = Math.min(limit, Math.max(0, Number(quota.usedBytes) || 0));
    const remaining = Math.max(0, limit - used);
    const percentage = Math.min(100, Math.round((used / limit) * 100));
    return `<section class="profile-upload-quota card" id="profile-upload-quota" aria-label="مساحة رفع الملفات">
      <div class="profile-upload-quota__heading"><h2>مساحة رفع الملفات</h2>
        <div class="profile-upload-quota__numbers" dir="rtl">
          <span><small>المستخدم</small><b dir="ltr">${formatBytes(used)}</b></span>
          <span><small>الإجمالي</small><b dir="ltr">${formatBytes(limit)}</b></span>
        </div>
      </div>
      <div class="profile-upload-quota__track" role="progressbar" aria-label="المساحة المستخدمة" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percentage}"><span style="width:${percentage}%"></span></div>
      <p>المتبقي لك <b>${formatBytes(remaining)}</b> من إجمالي 50 ميجابايت.</p>
    </section>`;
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
    filePage = 1;
    const viewId = ++profileSequence;
    const requestedId = decodeId(userId);
    if (window.CourseHub.data.isLocalPreview && requestedId) {
      const person = window.CourseHub.data.previewLeaderboard().items.find(item => String(item.id) === requestedId);
      if (person) {
        const uploaded = store.getState().resources.filter(item => String(item.uploader?.id) === requestedId);
        return pageHtml(person, uploaded, false, null, person);
      }
    }
    const current = store.getCurrentUser();
    const isOwn = !requestedId || (current && sameId(current.id, requestedId));

    if (isOwn && !current) {
      return `<div class="card">سجّل الدخول لعرض ملفك الشخصي. <a href="#auth" class="text-p underline">تسجيل الدخول</a></div>`;
    }
    if (!isOwn && !current) {
      return `<div class="card">سجّل الدخول لعرض ملفات المستخدمين. <a href="#auth" class="text-p underline">تسجيل الدخول</a></div>`;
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

  function pageHtml(person, uploaded, isOwn, managedStudent = null, publicProfile = null, uploadQuota = null) {
    const student = isOwn ? person : (publicProfile || managedStudent);
    const specialization = student
      ? store.getSpecializationById(student.specialization?.id)
      : null;
    const specializationName = specialization?.name || student?.specialization?.name || "—";
    const enrollmentYear = Number(student?.enrollmentYear);
    const dateParts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo", year: "numeric", month: "numeric"
    }).formatToParts(new Date()).map(part => [part.type, part.value]));
    const academicYear = Number(dateParts.year) - (Number(dateParts.month) <= 6 ? 1 : 0);
    const rawLevel = academicYear - enrollmentYear + 1;
    const hasEnrollment = Number.isInteger(enrollmentYear) && enrollmentYear > 0;
    const standingLevel = hasEnrollment ? Math.min(4, Math.max(1, rawLevel)) : student?.suggestedLevel;
    const level = standingLevel ? e(standingLevel) : "—";
    const countLabel = isOwn ? "عدد الملفات التي رفعتها" : "عدد الملفات التي رفعها";
    const title = e(person.fullName || (isOwn ? "ملفي الشخصي" : "ملف الطالب"));

    const userName = person.fullName || student?.fullName || "—";
    const badgePerson = { ...person, ...(managedStudent || {}) };
    const email = isOwn ? person.email : (publicProfile?.email || managedStudent?.email);
    const hasStudentDetails = isOwn || Boolean(student?.studentCode || managedStudent);
    const identityRow = `<div class="profile-row">
        ${item("person", "الاسم", e(userName))}
        ${email ? item("mail", "البريد الإلكتروني", e(email), "ltr") : item("school", countLabel, `<span id="profile-file-count">${uploaded.length}</span> ملفاً`)}
      </div>`;
    const details = hasStudentDetails
      ? `${identityRow}
        <div class="profile-row">
          ${item("badge", "كود الطالب", e(student?.studentCode || "—"), "ltr")}
          ${item("code", "التخصص", e(specializationName))}
        </div>
        <div class="profile-row">
          ${item("calendar_month", "المستوى المقترح", level)}
          ${item("school", countLabel, `<span id="profile-file-count">${uploaded.length}</span> ملفاً`)}
        </div>`
      : `<div class="profile-row">
          ${item("school", countLabel, `<span id="profile-file-count">${uploaded.length}</span> ملفاً`)}
        </div>`;
    const adminViewingStudent = !isOwn && store.isSystemAdmin() && Boolean(managedStudent);
    const studentStatus = adminViewingStudent
      ? `<section class="profile-account-status card" aria-label="حالة حساب الطالب">
          <div><h2 class="font-bold text-p">حالة الحساب</h2><p class="text-sm ${managedStudent.isActive ? "text-ok" : "text-er"} mt-1">${managedStudent.isActive ? "الحساب نشط" : "الحساب محظور"}</p></div>
          <button class="${managedStudent.isActive ? "btn2 btn2--danger" : "btn2 btn2--success"}" type="button"
            onclick="App.setStudentProfileActive('${e(managedStudent.id)}',${!managedStudent.isActive})">
            ${managedStudent.isActive ? "إيقاف الحساب" : "تفعيل الحساب"}
          </button>
        </section>`
      : "";

    const currentUser = store.getCurrentUser();
    const hasPassword = currentUser?.hasPassword !== false;
    const isGoogleAccount = currentUser?.isGoogleAccount === true;
    return `
      <section class="profile-page" dir="rtl">
        <header class="profile-banner">
          <img src="assets/coursehub-logo.webp?v=brand-3" alt="شعار CourseHub" class="profile-brand-logo">
          <div class="profile-banner-copy">
            <h1><span class="profile-banner-name">${title}</span></h1>
            <p>منصة CourseHub التعليمية</p>
          </div>
          <div class="profile-avatar profile-avatar--role">${window.CourseHub.roleBadges.profileBadge(badgePerson)}</div>
        </header>

        <div class="profile-card card">
          ${isOwn ? `<div class="profile-card__header">
            <h2 class="profile-card__title">${icon("badge")} بيانات الحساب</h2>
            <button type="button" class="btn profile-edit-btn" id="profile-edit-btn" onclick="App.toggleProfileChangeForm(true)">${icon("edit")} تعديل البيانات</button>
          </div>` : ""}
          ${details}
        </div>

        ${isOwn ? `<section class="card grid gap-2" id="profile-change-section" aria-labelledby="profile-change-heading" hidden style="display:none">
          <div id="profile-change-panel" class="profile-change-panel" hidden>
            <div class="profile-change-panel__header">
              <div>
                <h2 class="font-bold text-p flex items-center gap-2" id="profile-change-heading">${icon("edit")} تعديل البيانات</h2>
                <p class="text-xs text-mu mt-1">أي تعديل بيتم إرساله للمراجعة ويفضل <b>معلّق (Pending)</b> لحد ما الأدمن يوافق عليه.</p>
              </div>
              <button type="button" class="btn2 !px-2.5 !py-1.5" onclick="App.toggleProfileChangeForm(false)">${icon("close")} إغلاق</button>
            </div>
            <form class="grid sm:grid-cols-2 gap-3 mt-3" onsubmit="App.submitProfileChangeRequest(event)">
              ${ui.field("الاسم الكامل", `<input class="input" name="fullName" minlength="3" maxlength="150" value="${e(person.fullName || "")}">`)}
              ${ui.field("كود الطالب (8 أرقام)", `<input class="input" name="studentCode" pattern="[0-9]{8}" maxlength="8" inputmode="numeric" dir="ltr" value="${e(student?.studentCode || "")}">`)}
              <div class="sm:col-span-2">${ui.field("التخصص", `<select class="input" name="specializationId">${ui.optionsHtml([["", "بدون تغيير"], ...store.getUniqueSpecializations().filter(sp => sp.isActive !== false).map(sp => [sp.id, `${sp.name}${sp.code ? ` (${sp.code})` : ""}`])], student?.specialization?.id || "")}</select>`)}</div>
              <div class="sm:col-span-2 flex flex-wrap gap-2 justify-end">
                <button class="btn2" type="button" onclick="App.toggleProfileChangeForm(false)">إلغاء</button>
                <button class="btn justify-center" type="submit">${icon("send")} إرسال طلب التعديل</button>
              </div>
            </form>
          </div>
          <p id="profile-change-success" class="profile-change-note" role="status" hidden>${icon("check_circle")} تم إرسال الطلب بنجاح — مش هتقدر تبعت طلب تاني لحد ما الأدمن يقبله أو يرفضه.</p>
        </section>` : ""}

        ${isOwn ? uploadQuotaHtml(uploadQuota) : ""}

        ${studentStatus}

        ${isOwn ? `<nav class="flex flex-wrap gap-2" aria-label="مجموعات البروفايل">
          <a class="btn2" href="#my-requests">${icon("assignment")} طلباتي</a>
          <a class="btn2" href="#personal-files">${icon("lock")} ملفاتي الشخصية</a>
        </nav>` : ""}

        ${isOwn && !isGoogleAccount ? `
          <section class="profile-password card" aria-labelledby="password-heading">
            <h2 id="password-heading" class="font-bold text-p">تغيير كلمة المرور</h2>
            <p class="text-xs text-mu mt-1 mb-4">${hasPassword ? "أدخل كلمة المرور الحالية، ثم كلمة مرور جديدة." : "أنشئ كلمة مرور لحسابك؛ بعد ذلك يمكنك تسجيل الدخول بالبريد وكلمة المرور."} (8 أحرف على الأقل، وتتضمن حرفًا كبيرًا وصغيرًا ورقمًا).</p>
            <form class="grid gap-3" onsubmit="App.submitPasswordChange(event)">
              ${hasPassword ? `<label class="grid gap-1 text-sm font-semibold">كلمة المرور الحالية
                ${ui.passwordInput("currentPassword")}
              </label>` : ""}
              <label class="grid gap-1 text-sm font-semibold">كلمة المرور الجديدة
                ${ui.passwordInput("newPassword", { autocomplete: "new-password", minLength: 8 })}
              </label>
              <label class="grid gap-1 text-sm font-semibold">تأكيد كلمة المرور الجديدة
                ${ui.passwordInput("confirmPassword", { autocomplete: "new-password", minLength: 8 })}
              </label>
              <button class="btn justify-center" type="submit">حفظ كلمة المرور الجديدة</button>
            </form>
          </section>` : ""}

        <section class="profile-files">
          <h2>الملفات المرفوعة</h2>
          <div id="profile-files">${filesHtml(uploaded)}</div>
        </section>

        <footer class="profile-footer"><b>CourseHub</b></footer>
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
      api.setAccessToken(null);
      store.setCurrentUser(null);
      store.authTab.set("login");
      utils.toast("تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.", "ok");
      location.hash = "auth";
    } catch (error) {
      utils.toast(error?.message || "تعذر تغيير كلمة المرور.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  async function hydrate(viewId, targetId, isOwn) {
    try {
      const [catalog, publicProfile, managedStudentResult, uploadQuota] = await Promise.all([
        isOwn ? fetchCatalog() : Promise.resolve([]),
        !isOwn ? api.getPublicProfile(targetId).catch(() => null) : Promise.resolve(null),
        !isOwn && store.isSystemAdmin()
          ? api.getAdminStudent(targetId).catch(() => null)
          : Promise.resolve(null),
        isOwn ? api.getMyUploadQuota().catch(() => null) : Promise.resolve(null),
      ]);
      if (viewId !== profileSequence) return;
      if (!location.hash.startsWith("#profile")) return;

      const uploaded = isOwn
        ? filesByUploader(catalog, targetId)
        : (publicProfile?.uploadedResources || []);
      const person = isOwn ? store.getCurrentUser() : (publicProfile || personFromResources(store.getState().resources || [], targetId));
      const managedStudent = !isOwn && store.isSystemAdmin()
        ? managedStudentResult
        : null;

      if (!person) {
        const host = document.getElementById("app");
        if (host && viewId === profileSequence) {
          host.innerHTML = `<div class="card">هذا الملف غير موجود. <a href="#resources" class="text-p underline">العودة للملفات</a></div>`;
        }
        return;
      }

      if (!isOwn) {
        const host = document.getElementById("app");
        if (host && viewId === profileSequence) {
          host.innerHTML = pageHtml(person, uploaded, false, managedStudent, publicProfile);
        }
        return;
      }

      const quota = document.getElementById("profile-upload-quota");
      if (quota) quota.outerHTML = uploadQuotaHtml(uploadQuota);
      loadMyProfileChanges();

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
    const action = isActive ? "تفعيل" : "إيقاف";
    if (!await utils.confirm(`هل تريد ${action} هذا الطالب؟`, {
      title: `${action} حساب الطالب`, confirmText: action, danger: !isActive,
    })) return;
    try {
      await api.setStudentActive(studentId, isActive);
      utils.toast(isActive ? "تم حظر الطالب." : "تم إلغاء حظر الطالب.", "ok");
      utils.refresh();
    } catch (error) {
      utils.toast(error?.message || `تعذر ${action} الطالب.`, "err");
    }
  }

  const profileChangeStatuses = { Pending: "مستني موافقة الأدمن", Approved: "تمت الموافقة", Rejected: "مرفوض" };

  function syncProfileChangeSectionVisibility() {
    const section = document.getElementById("profile-change-section");
    if (!section) return;
    const panel = document.getElementById("profile-change-panel");
    const success = document.getElementById("profile-change-success");
    const list = document.getElementById("my-profile-changes");
    const hasContent = (panel && !panel.hidden) || (success && !success.hidden) || Boolean(list?.innerHTML?.trim());
    section.hidden = !hasContent;
    section.style.display = hasContent ? "" : "none";
  }

  function syncEditButtonState() {
    const btn = document.getElementById("profile-edit-btn");
    if (!btn) return;
    btn.disabled = hasPendingProfileChange;
    btn.title = hasPendingProfileChange ? "عندك طلب تعديل بيانات مستني موافقة الأدمن" : "";
    btn.innerHTML = hasPendingProfileChange
      ? `${icon("hourglass_top")} طلب التعديل معلّق`
      : `${icon("edit")} تعديل البيانات`;
  }

  function toggleProfileChangeForm(open) {
    const panel = document.getElementById("profile-change-panel");
    const success = document.getElementById("profile-change-success");
    if (!panel) return;
    const nextOpen = typeof open === "boolean" ? open : panel.hidden;
    if (nextOpen && hasPendingProfileChange) {
      utils.toast("عندك طلب تعديل بيانات مستني موافقة الأدمن بالفعل.", "err");
      return;
    }
    panel.hidden = !nextOpen;
    if (nextOpen && success) success.hidden = true;
    syncProfileChangeSectionVisibility();
    if (nextOpen) {
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      panel.querySelector('input[name="fullName"]')?.focus({ preventScroll: true });
    }
  }

  async function loadMyProfileChanges() {
    const host = document.getElementById("my-profile-changes");
    if (!host) return;
    try {
      const rows = await api.request("/api/profile-changes/mine");
      if (!host.isConnected) return;
      const list = Array.isArray(rows) ? rows : [];
      hasPendingProfileChange = list.some(r => r.status === "Pending");
      syncEditButtonState();
      if (hasPendingProfileChange) {
        const panel = document.getElementById("profile-change-panel");
        if (panel) panel.hidden = true;
      }
      if (!list.length) {
        host.innerHTML = "";
        syncProfileChangeSectionVisibility();
        return;
      }
      host.innerHTML = `<h3 class="font-bold text-sm mt-1">طلبات تعديل بياناتي</h3>` + list.map(r => {
        const changes = [];
        if (r.requestedFullName) changes.push(`الاسم: <b>${e(r.previousFullName)}</b> ← <b>${e(r.requestedFullName)}</b>`);
        if (r.requestedStudentCode) changes.push(`الكود: <b dir="ltr">${e(r.previousStudentCode || "—")}</b> ← <b dir="ltr">${e(r.requestedStudentCode)}</b>`);
        if (r.requestedSpecializationId) changes.push(`التخصص: <b>${e(r.previousSpecializationName || "—")}</b> ← <b>${e(r.requestedSpecializationName || "—")}</b>`);
        return `<article class="feedback-entry grid gap-1">
          <div class="flex flex-wrap justify-between gap-2"><strong>طلب تعديل بيانات</strong><span class="tag">${e(profileChangeStatuses[r.status] || r.status)}</span></div>
          <div class="text-xs text-mu">${e(utils.formatDate(r.createdAtUtc))}</div>
          <div class="text-xs">${changes.join(" · ")}</div>
          ${r.rejectionReason ? `<p class="text-xs text-er"><b>سبب الرفض:</b> ${e(r.rejectionReason)}</p>` : ""}
        </article>`;
      }).join("");
      syncProfileChangeSectionVisibility();
    } catch (_) {
      syncProfileChangeSectionVisibility();
    }
  }

  async function submitProfileChangeRequest(event) {
    event.preventDefault();
    if (hasPendingProfileChange) {
      utils.toast("عندك طلب تعديل بيانات مستني موافقة الأدمن بالفعل.", "err");
      return;
    }
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form));
    utils.setLoading(button, true, "جارٍ إرسال الطلب...");
    try {
      await api.request("/api/profile-changes", {
        method: "POST",
        body: {
          fullName: String(values.fullName || "").trim() || null,
          studentCode: String(values.studentCode || "").trim() || null,
          specializationId: values.specializationId ? Number(values.specializationId) : null,
        },
      });
      hasPendingProfileChange = true;
      syncEditButtonState();
      utils.toast("تم إرسال الطلب بنجاح", "ok");
      const panel = document.getElementById("profile-change-panel");
      if (panel) panel.hidden = true;
      const success = document.getElementById("profile-change-success");
      if (success) {
        success.hidden = false;
        window.clearTimeout(profileChangeNoteTimer);
        profileChangeNoteTimer = window.setTimeout(() => {
          const note = document.getElementById("profile-change-success");
          if (note) note.hidden = true;
          syncProfileChangeSectionVisibility();
        }, 4000);
      }
      syncProfileChangeSectionVisibility();
      await loadMyProfileChanges();
    } catch (error) {
      utils.toast(error?.message || "تعذر إرسال طلب تعديل البيانات.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return { render, renderCollection, actions: { setProfileFilesPage, setRequestsTab, submitPasswordChange, setStudentProfileActive, toggleProfileChangeForm, submitProfileChangeRequest } };
})();
