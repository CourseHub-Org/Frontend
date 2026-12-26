/**
 * Feature: Admin
 * Dashboard tabs plus specialization, subject and resource CRUD.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.admin = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const data = window.CourseHub.data;
  const config = window.CourseHub.config;
  const { escapeHtml: e } = utils;
  let studentsLoading = false;
  let studentsLoaded = false;
  let studentsLoadedForUser = null;
  let studentsLoadError = "";
  let cohortAdmins = [];
  let cohortAdminsLoading = false;
  let cohortAdminsLoaded = false;
  let cohortAdminsError = "";
  let auditLogs = null;
  let auditLogsLoading = false;
  let auditLogsError = "";
  let auditLogsQuery = "";
  let auditLogsPage = 1;
  let analyticsData = null;
  let analyticsLoading = false;
  let analyticsError = "";

  async function loadAnalytics() {
    if (analyticsLoading) return;
    analyticsLoading = true;
    analyticsError = "";
    try {
      analyticsData = await api.getAdminAnalytics(14);
    } catch (error) {
      analyticsError = error.message || "تعذر تحميل الإحصائيات";
    } finally {
      analyticsLoading = false;
      utils.refresh();
    }
  }

  function renderAnalytics() {
    if (!analyticsData && !analyticsLoading && !analyticsError) loadAnalytics();
    if (analyticsLoading && !analyticsData) return `<section class="card text-center py-10 text-mu">جارٍ تحميل إحصائيات الموقع…</section>`;
    if (analyticsError && !analyticsData) return `<section class="card text-center py-8 text-er">${e(analyticsError)} <button class="btn2 mr-2" onclick="App.reloadAnalytics()">إعادة المحاولة</button></section>`;

    const data = analyticsData || { daily: [] };
    const cards = [
      ["زوار النهارده", data.visitors ?? 0, "👥"],
      ["زوار جدد النهارده", data.daily?.at(-1)?.newVisitors ?? 0, "✨"],
      ["مشاهدات الصفحات", data.daily?.at(-1)?.pageViews ?? 0, "📄"],
      ["حسابات اتسجلت النهارده", data.daily?.at(-1)?.registrations ?? 0, "🆕"],
      ["تسجيلات دخول ناجحة النهارده", data.daily?.at(-1)?.signIns ?? 0, "🔐"],
    ];
    const maxVisitors = Math.max(1, ...(data.daily || []).map(day => day.visitors || 0));
    return `
      <section class="card p-4 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div><h2 class="text-xl font-extrabold">إحصائيات الموقع</h2><p class="text-sm text-mu mt-1">الزوار بيتحسبوا كمتصفحات فريدة، من غير تسجيل أسماء أو إيميلات.</p></div>
          <button class="btn2" onclick="App.reloadAnalytics()">تحديث الأرقام</button>
        </div>
        ${analyticsError ? `<p class="text-er text-sm mb-3">${e(analyticsError)}</p>` : ""}
        <div class="grid grid-cols-2 xl:grid-cols-5 gap-3 mb-6">
          ${cards.map(([label, value, emoji]) => `<article class="bg-lo border border-ov rounded-2xl p-4"><div class="flex justify-between items-center gap-2"><span class="text-sm text-mu">${label}</span><span aria-hidden="true">${emoji}</span></div><strong class="block text-2xl mt-2 text-p">${Number(value).toLocaleString("en-US")}</strong></article>`).join("")}
        </div>
        <div class="border border-ov rounded-2xl p-4">
          <h3 class="font-bold mb-4">الزوار خلال آخر 14 يوم</h3>
          <div class="flex items-end gap-2 min-h-40 overflow-x-auto pb-1" role="img" aria-label="رسم بياني لعدد الزوار يومياً">
            ${(data.daily || []).map(day => `<div class="flex flex-col items-center justify-end gap-2 min-w-9 flex-1 h-36" title="${e(day.date)}: ${day.visitors} زائر، ${day.newVisitors} جديد"><span class="text-[10px] text-mu">${Number(day.visitors).toLocaleString("en-US")}</span><div class="w-full max-w-8 rounded-t-lg bg-p transition-all" style="height:${Math.max(4, Math.round((day.visitors / maxVisitors) * 92))}%"></div><span class="text-[10px] text-mu">${e(day.date.slice(5))}</span></div>`).join("")}
          </div>
        </div>
        <p class="text-xs text-mu mt-4">المعرّف عشوائي ومحفوظ على جهاز الزائر. مسح بيانات المتصفح قد يظهره كزائر جديد.</p>
      </section>`;
  }
  let editingResourceId = null;

  async function loadAuditLogs({ page = auditLogsPage, query = auditLogsQuery } = {}) {
    if (auditLogsLoading) return;
    auditLogsLoading = true;
    auditLogsError = "";
    auditLogsPage = page;
    auditLogsQuery = query;
    try {
      auditLogs = await api.listAuditLogs({ page, pageSize: 50, query });
    } catch (error) {
      auditLogsError = error.message || "تعذر تحميل سجل التغييرات";
    } finally {
      auditLogsLoading = false;
      utils.refresh();
    }
  }

  function renderAuditLogs() {
    if (!auditLogs && !auditLogsLoading && !auditLogsError) loadAuditLogs();
    if (auditLogsLoading && !auditLogs) return `<section class="card text-center py-8 text-mu">جارٍ تحميل سجل التغييرات…</section>`;
    if (auditLogsError && !auditLogs) return `<section class="card text-center py-8 text-er">${e(auditLogsError)} <button class="btn2 mr-2" onclick="App.loadAuditLogs()">إعادة المحاولة</button></section>`;
    const page = auditLogs || { items: [], totalCount: 0, page: 1, totalPages: 1 };
    const methodLabels = { POST: "إضافة / تنفيذ", PUT: "تعديل", PATCH: "تعديل", DELETE: "حذف" };
    return `<section class="card" dir="rtl">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div><h2 class="font-bold">سجل التغييرات</h2><p class="text-xs text-mu mt-1">${Number(page.totalCount || 0)} عملية مسجلة</p></div>
        <button class="btn2 !px-3 !py-2" type="button" onclick="App.loadAuditLogs({force:true})">تحديث</button>
      </div>
      <form class="flex flex-wrap gap-2 mb-4" onsubmit="App.searchAuditLogs(event)">
        <input class="input flex-1 min-w-56" name="query" value="${e(auditLogsQuery)}" placeholder="ابحث باسم المنفذ أو الكود أو المسار" aria-label="البحث في سجل التغييرات">
        <button class="btn2" type="submit">بحث</button>
      </form>
      ${auditLogsError ? `<p class="text-er text-sm mb-3">${e(auditLogsError)}</p>` : ""}
      ${!page.items?.length ? `<p class="text-center text-mu py-8">لا توجد تغييرات مسجلة حتى الآن.</p>` : `<div class="overflow-x-auto"><table class="admin-table w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov"><th class="py-2">المنفذ</th><th>الصلاحية</th><th>العملية</th><th>المسار</th><th>النتيجة</th><th>التاريخ والوقت</th></tr></thead><tbody>
        ${page.items.map((item) => `<tr class="border-b border-ov/60"><td class="py-3 font-semibold">${e(item.actorName)}<div class="text-xs text-mu mono" dir="ltr">${e(item.actorId)}</div></td><td>${e(item.actorRole)}</td><td>${e(methodLabels[item.httpMethod] || item.httpMethod)} <span class="mono text-xs">${e(item.httpMethod)}</span></td><td class="mono text-xs" dir="ltr">${e(item.path)}</td><td>${e(item.statusCode)}</td><td dir="ltr" class="whitespace-nowrap">${e(new Date(item.occurredAtUtc).toLocaleString())}</td></tr>`).join("")}
      </tbody></table></div>`}
      <div class="flex items-center justify-between mt-4 text-sm"><span class="text-mu">صفحة ${e(page.page || 1)} من ${e(page.totalPages || 1)}</span><div class="flex gap-2"><button class="btn2 !px-3 !py-1" type="button" ${page.page <= 1 ? "disabled" : ""} onclick="App.loadAuditLogs({page:${Math.max(1, (page.page || 1) - 1)}})">السابق</button><button class="btn2 !px-3 !py-1" type="button" ${page.page >= page.totalPages ? "disabled" : ""} onclick="App.loadAuditLogs({page:${Math.min(page.totalPages || 1, (page.page || 1) + 1)}})">التالي</button></div></div>
    </section>`;
  }

  function searchAuditLogs(event) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("query") || "").trim();
    auditLogs = null;
    loadAuditLogs({ page: 1, query });
  }

  async function loadCohortAdmins(force = false) {
    if (cohortAdminsLoading || (cohortAdminsLoaded && !force)) return;
    cohortAdminsLoading = true;
    cohortAdminsError = "";
    try {
      const admins = await api.listCohortAdmins();
      cohortAdmins = Array.isArray(admins) ? admins : [];
      cohortAdminsLoaded = true;
    } catch (error) {
      cohortAdminsError = error.message || "تعذر تحميل أدمنز الدفعات";
    } finally {
      cohortAdminsLoading = false;
      utils.refresh();
    }
  }

  async function loadManagedStudents() {
    const userId = String(store.getCurrentUser()?.id || "");
    if (studentsLoading || (studentsLoaded && studentsLoadedForUser === userId)) return;
    studentsLoading = true;
    studentsLoadError = "";
    try {
      const students = await api.listAdminStudents();
      store.patchState({ adminStudents: Array.isArray(students) ? students : [] });
      studentsLoaded = true;
      studentsLoadedForUser = userId;
    } catch (error) {
      studentsLoadError = error.message || "تعذر تحميل الطلاب";
    } finally {
      studentsLoading = false;
      utils.refresh();
    }
  }

  function renderSpecializations() {
    const list = store.getState().specializations;

    return `
      <div class="grid md:grid-cols-[1fr_320px] gap-5">
        <div class="card overflow-x-auto">
          <table class="admin-table w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
            <th class="py-2">الاسم</th><th>الكود</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>
            ${list.map((sp) => `
              <tr class="border-b border-ov/60">
                <td class="py-2 font-semibold">${e(sp.name)}</td>
                <td class="mono">${e(sp.code)}</td>
                <td>${sp.isActive === false ? `<span class="text-er">Inactive</span>` : `<span class="text-ok">Active</span>`}</td>
                <td class="py-2"><div class="admin-row-actions">
                  <button class="btn2 !px-2 !py-1" onclick="App.editSpecialization('${sp.id}')">تعديل</button>
                  <button class="btn2 btn2--danger !px-2 !py-1" onclick="App.confirmDelete('specialization','${sp.id}',this)">حذف</button>
                </div></td>
              </tr>`).join("")}
          </tbody></table>
        </div>

        <form class="card h-fit" onsubmit="App.submitSpecialization(event)">
          <h2 class="font-bold mb-3" id="spec-form-title">إضافة تخصص</h2>
          <input type="hidden" name="id">
          <div class="grid gap-3">
            ${ui.field("الاسم", `<input class="input" name="name" required maxlength="150">`)}
            ${ui.field("الكود", `<input class="input" name="code" required maxlength="20" placeholder="CS">`)}
            ${ui.field("الوصف", `<textarea class="input" name="description" rows="2" maxlength="500"></textarea>`)}
            <label class="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" checked> نشط</label>
            <div class="flex gap-2">
              <button class="btn flex-1 justify-center" type="submit">حفظ</button>
              <button class="btn2" type="button" hidden onclick="App.cancelSpecializationEdit()">إلغاء</button>
            </div>
          </div>
        </form>
      </div>
    `;
  }

  function renderSubjects() {
    const list = store.getState().subjects;
    const specializationOptions = ui.optionsHtml(
      [
        ["", "اختر التخصص"],
        ...store.getUniqueSpecializations().map((sp) => [sp.id, sp.name]),
      ],
      ""
    );

    return `
      <div class="grid md:grid-cols-[1fr_340px] gap-5">
        <div class="card overflow-x-auto">
          <label class="grid gap-2 mb-3 text-sm font-semibold" for="admin-subject-name-search">
            البحث باسم المادة
            <input id="admin-subject-name-search" class="input" type="search" placeholder="اكتب اسم المادة" oninput="App.filterAdminSubjectsByName(this.value)">
          </label>
          <table class="admin-table w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
            <th class="py-2">المادة</th><th>الكود</th><th>التخصص</th><th>السنة/الفصل</th><th>إجراءات</th></tr></thead><tbody>
            ${list.map((subject) => {
              const sp = store.getSpecializationById(subject.specializations?.[0]?.specializationId);
              return `
                <tr class="border-b border-ov/60 admin-subject-row" data-subject-name="${e(subject.name)}">
                  <td class="py-2 font-semibold">${e(subject.name)}</td>
                  <td class="mono">${e(subject.code)}</td>
                  <td>${e(sp?.code || "—")}</td>
                  <td>${e(store.subjectYear(subject))} / ${e(store.subjectTerm(subject))}</td>
                  <td class="py-2"><div class="admin-row-actions">
                    <button class="btn2 !px-2 !py-1" onclick="App.editSubject('${subject.id}')">تعديل</button>
                    <button class="btn2 btn2--danger !px-2 !py-1" onclick="App.confirmDelete('subject','${subject.id}',this)">حذف</button>
                  </div></td>
                </tr>`;
            }).join("")}
            <tr><td colspan="5"><p id="admin-subject-search-empty" class="text-center text-mu py-4" hidden>لا توجد مادة بهذا الاسم.</p></td></tr>
          </tbody></table>
        </div>

        <form class="card h-fit" onsubmit="App.submitSubject(event)">
          <h2 class="font-bold mb-3" id="subject-form-title">إضافة مادة</h2>
          <input type="hidden" name="id">
          <div class="grid gap-3">
            ${ui.field("الاسم", `<input class="input" name="name" required maxlength="150">`)}
            ${ui.field("الكود", `<input class="input" name="code" required maxlength="50">`)}
            ${ui.field("الوصف", `<textarea class="input" name="description" rows="2" maxlength="1000"></textarea>`)}
            ${ui.field("التخصص", `<select class="input" name="specializationId" required>${specializationOptions}</select>`)}
            <div class="grid grid-cols-2 gap-2">
              ${ui.field("السنة (1-4)", `<input class="input" type="number" name="level" required min="1" max="4" value="1">`)}
              ${ui.field("الفصل (1-2)", `<input class="input" type="number" name="semester" required min="1" max="2" value="1">`)}
            </div>
            <label class="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" checked> نشط</label>
            <div class="flex gap-2">
              <button class="btn flex-1 justify-center" type="submit">حفظ</button>
              <button class="btn2" type="button" hidden onclick="App.cancelSubjectEdit()">إلغاء</button>
            </div>
          </div>
        </form>
      </div>
    `;
  }

  function renderResources() {
    const list = getManagedResources();

    return `
      <div class="card overflow-x-auto">
        <table class="admin-table w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
          <th class="py-2">العنوان</th><th>المادة</th><th>النوع</th><th>المالك</th><th>الحجم</th><th>إجراءات</th></tr></thead><tbody>
          ${list.map((resource) => `
            <tr class="border-b border-ov/60">
              <td class="py-2 font-semibold">${e(resource.title)}</td>
              <td>${e(resource.subject?.name || store.getSubjectName(resource.subject?.id))}</td>
              <td>${e(resource.category || "—")}</td>
              <td>${resource.uploader?.id
                ? `<a class="tag tag--uploader" href="#profile/${encodeURIComponent(resource.uploader.id)}">${e(resource.uploader.fullName || "—")}</a>`
                : e(resource.uploader?.fullName || "—")}
                ${resource.approvedBy?.id ? `<div class="mt-1"><a class="tag tag--blue" href="#profile/${encodeURIComponent(resource.approvedBy.id)}">وافق: ${e(resource.approvedBy.fullName || "الأدمن")}</a></div>` : ""}</td>
              <td class="mono">${utils.formatFileSize(resource.fileSize)}</td>
              <td class="py-2"><div class="admin-row-actions">
                <button class="btn2 !px-2 !py-1" onclick="App.openFile('${resource.id}')">فتح</button>
                <button class="btn2 !px-2 !py-1" onclick="App.editResourceMetadata('${resource.id}')">تعديل البيانات</button>
                <button class="btn2 btn2--danger !px-2 !py-1" onclick="App.confirmDelete('resource','${resource.id}',this)">حذف</button>
              </div></td>
            </tr>${editingResourceId === String(resource.id) ? renderResourceEditor(resource) : ""}`).join("")}
        </tbody></table>
      </div>
    `;
  }

  function getManagedResources() {
    return store.isCohortAdmin()
      ? store.getState().resources.filter((resource) => {
          const subject = store.getSubjectById(resource.subject?.id ?? resource.subjectId);
          return subject?.specializations?.some((link) => Number(link.level) === Number(store.getCurrentUser()?.suggestedLevel));
        })
      : store.getState().resources;
  }

  function renderStudents() {
    const rows = store.getState().adminStudents || [];
    if (studentsLoadError) {
      return `<div class="card text-center py-8 text-er">${e(studentsLoadError)} <button class="btn2 mr-2" onclick="App.retryManagedStudents()">إعادة المحاولة</button></div>`;
    }
    if (!studentsLoaded) {
      loadManagedStudents();
      return `<div class="card text-center py-8 text-mu">جارٍ تحميل طلاب الدفعة…</div>`;
    }
    if (!rows.length) return `<div class="card text-center py-8 text-mu">لا يوجد طلاب في هذه الدفعة.</div>`;

    return `
      <label class="card grid gap-2 mb-3 text-sm font-semibold" for="admin-student-code-search">
        البحث بكود الطالب
        <input id="admin-student-code-search" class="input" type="search" inputmode="numeric" dir="ltr" placeholder="اكتب الكود الجامعي" oninput="App.filterManagedStudentsByCode(this.value)">
      </label>
      <div class="card overflow-x-auto">
        <div class="admin-students-list" dir="rtl">
          <div class="admin-student-grid admin-students-header text-mu">
            <span>الطالب</span><span>الكود</span><span>سنة الالتحاق</span><span>المستوى</span>
            <span>التخصص</span><span>ملفات مرفوعة</span><span>الحساب</span><span>${store.isCohortAdmin() ? "إجراء" : "إجراءات"}</span>
          </div>
          ${rows.map((student) => `
            <div class="admin-student-grid admin-student-row" data-student-code="${e(student.studentCode)}">
              <span class="student-name-cell"><b>${e(student.fullName)}</b><small>${e(student.email)}</small></span>
              <span class="mono student-code-cell" dir="ltr">${e(student.studentCode)}</span>
              <span class="mono student-year-cell">${e(student.enrollmentYear)}</span>
              <span class="student-level-cell">${student.suggestedLevel ? `Year ${e(student.suggestedLevel)}` : "—"}</span>
              <span class="student-specialization-cell">${e(student.specialization?.name || "—")}</span>
              <span class="mono student-files-cell">${e(student.uploadedFileCount)}</span>
              <span class="student-status-cell">${student.isBanned ? "محظور" : student.isActive ? "نشط" : "موقوف"}</span>
              <span class="student-action-cell">
                ${store.isSystemAdmin() ? `<button class="btn2 !px-2 !py-1 ${student.isBanned ? "btn2--success" : "btn2--danger"}" onclick="App.setManagedStudentBan('${e(student.id)}',${!student.isBanned},this)">${student.isBanned ? "رفع الحظر" : student.hasKnownIp ? "حظر الحساب وIP" : "حظر الحساب"}</button>` : ""}
                <button class="btn2 !px-2 !py-1 ${student.isActive ? "btn2--danger" : "btn2--success"}" onclick="App.setManagedStudentActive('${e(student.id)}',${!student.isActive},this)">${student.isActive ? "إيقاف" : "تفعيل"}</button>
                ${!store.isCohortAdmin() ? `<button class="btn2 !px-2 !py-1" onclick="App.promoteStudentToCohortAdmin('${e(student.studentCode)}',this)">ترقية</button>
                <button class="btn2 btn2--danger !px-2 !py-1" onclick="App.deleteManagedStudent('${e(student.id)}',this)">حذف نهائي</button>` : ""}
              </span>
            </div>`).join("")}
          <p id="admin-student-search-empty" class="text-center text-mu py-5" hidden>لا يوجد طالب بهذا الكود.</p>
        </div>
      </div>`;
  }

  function filterManagedStudentsByCode(value) {
    const query = String(value || "").replace(/\s/g, "");
    let visibleCount = 0;
    document.querySelectorAll(".admin-student-row").forEach((row) => {
      const matches = !query || String(row.dataset.studentCode || "").includes(query);
      row.hidden = !matches;
      if (matches) visibleCount += 1;
    });
    const empty = document.getElementById("admin-student-search-empty");
    if (empty) empty.hidden = visibleCount > 0;
  }

  function filterAdminSubjectsByName(value) {
    const query = String(value || "").trim().toLocaleLowerCase();
    let visibleCount = 0;
    document.querySelectorAll(".admin-subject-row").forEach((row) => {
      const matches = !query || String(row.dataset.subjectName || "").toLocaleLowerCase().includes(query);
      row.hidden = !matches;
      if (matches) visibleCount += 1;
    });
    const empty = document.getElementById("admin-subject-search-empty");
    if (empty) empty.hidden = visibleCount > 0;
  }

  async function promoteStudentToCohortAdmin(studentCode, button) {
    if (!await utils.confirm(`هل تريد ترقية صاحب الكود ${studentCode} ليصبح أدمن دفعته؟ سيحتاج لتسجيل الدخول مرة أخرى.`, {
      title: "ترقية الطالب", confirmText: "ترقية",
    })) return;
    utils.setLoading(button, true, "جارٍ الترقية...");
    try {
      const promoted = await api.promoteStudentToCohortAdmin(studentCode);
      store.patchState({ adminStudents: (store.getState().adminStudents || []).filter((student) => student.studentCode !== studentCode) });
      studentsLoaded = false;
      cohortAdminsLoaded = false;
      await Promise.all([loadManagedStudents(), loadCohortAdmins(true)]);
      utils.toast(`تمت ترقية ${promoted?.fullName || "الطالب"} إلى أدمن دفعته.`, "ok");
    } catch (error) {
      utils.toast(error.message || "تعذرت ترقية الطالب.", "err");
      utils.setLoading(button, false);
    }
  }

  function renderCohortAdminForm() {
    const thisYear = new Date().getFullYear();
    if (!cohortAdminsLoaded && !cohortAdminsLoading && !cohortAdminsError) loadCohortAdmins();
    const specializations = ui.optionsHtml(
      [["", "اختر التخصص"], ...store.getUniqueSpecializations()
        .filter((item) => item.isActive !== false)
        .map((item) => [item.id, item.name])],
      ""
    );
    return `
      <div class="cohort-admin-layout" dir="ltr">
        <section class="card cohort-admin-list" dir="rtl">
          <div class="flex items-center justify-between gap-2 mb-3">
            <div><h2 class="font-bold">أدمنز الدفعات</h2><p class="text-xs text-mu mt-1">${cohortAdmins.length} أدمن</p></div>
            <button class="btn2 !px-2 !py-1" type="button" onclick="App.reloadCohortAdmins()">تحديث</button>
          </div>
          ${cohortAdminsLoading && !cohortAdminsLoaded ? `<p class="text-sm text-mu py-6 text-center">جارٍ تحميل الأدمنز…</p>` : ""}
          ${cohortAdminsError ? `<div class="text-sm text-er py-4">${e(cohortAdminsError)} <button class="btn2" onclick="App.reloadCohortAdmins()">إعادة المحاولة</button></div>` : ""}
          ${cohortAdminsLoaded && !cohortAdmins.length ? `<p class="text-sm text-mu py-6 text-center">لا يوجد أدمنز دفعات حتى الآن.</p>` : ""}
          ${cohortAdmins.length ? `<label class="grid gap-2 mb-3 text-sm font-semibold">ابحث بكود أدمن الدفعة
            <input class="input" type="search" inputmode="numeric" dir="ltr" placeholder="اكتب الكود الجامعي" oninput="App.filterCohortAdminsByCode(this.value)">
          </label>` : ""}
          <div class="grid gap-2">
            ${cohortAdmins.map((admin) => {
              const isSuperAdmin = admin.adminScope === "System";
              const isCurrentUser = String(admin.id) === String(store.getCurrentUser()?.id);
              return `
              <article class="cohort-admin-card cohort-admin-search-row" data-admin-code="${e(admin.studentCode || "")}">
                <div class="flex justify-between items-start gap-2"><b>${e(admin.fullName)}</b><span class="tag">${isSuperAdmin ? "Super Admin" : "أدمن دفعة"}</span></div>
                <div class="text-xs text-mu mt-1" dir="ltr">${e(admin.email)}</div>
                <div class="cohort-admin-meta">
                  <span>الكود: <b dir="ltr">${e(admin.studentCode || "—")}</b></span>
                  <span>سنة الالتحاق: <b>${e(admin.enrollmentYear || "—")}</b></span>
                  <span>التخصص: <b>${e(admin.specialization?.name || "—")}</b></span>
                </div>
                ${isCurrentUser ? `<p class="text-xs text-mu mt-3">لا يمكنك تغيير صلاحيات حسابك من هنا.</p>` : `<div class="mt-3 flex flex-wrap gap-2">
                  ${isSuperAdmin
                    ? `<button class="btn2 btn2--danger !px-2 !py-1" type="button" onclick="App.demoteSystemAdminToCohortAdmin('${e(admin.id)}',this)">إرجاع لـ Cohort Admin</button>`
                    : `<button class="btn2 !px-2 !py-1" type="button" onclick="App.promoteCohortAdminToSystemAdmin('${e(admin.id)}',this)">ترقية لـ Super Admin</button>
                       <button class="btn2 btn2--danger !px-2 !py-1" type="button" onclick="App.demoteCohortAdmin('${e(admin.id)}',this)">إزالة ترقية الأدمن</button>`}
                </div>`}
              </article>`;
            }).join("")}
            ${cohortAdmins.length ? `<p id="cohort-admin-search-empty" class="text-center text-mu py-4" hidden>لا يوجد أدمن بهذا الكود.</p>` : ""}
          </div>
        </section>

        <form class="card cohort-admin-form" onsubmit="App.submitCohortAdmin(event)" dir="rtl">
          <h2 class="font-bold mb-2">إنشاء أدمن دفعة</h2>
          <p class="text-xs text-mu mb-3">الأدمن الجديد يدير حسابات دفعته وملفات مواد مستواها الحالي حسب سنة الالتحاق.</p>
          <div class="grid gap-3">
            ${ui.field("الاسم الكامل", `<input class="input" name="fullName" required minlength="3" maxlength="150">`)}
            ${ui.field("البريد الإلكتروني (Gmail)", `<input class="input" name="email" type="email" required maxlength="254" placeholder="name@gmail.com" pattern="[A-Za-z0-9]+([.][A-Za-z0-9]+)*([+][A-Za-z0-9]+([._-][A-Za-z0-9]+)*)?@gmail[.]com" title="اكتب عنوان Gmail صحيحًا؛ بدون نقاط متكررة أو في بداية/نهاية الاسم">`)}
            ${ui.field("كلمة المرور المؤقتة", ui.passwordInput("password", { autocomplete: "new-password", minLength: 8 }))}
            ${ui.field("الكود الجامعي", `<input class="input" name="studentCode" required pattern="[0-9]{8}" maxlength="8">`)}
            ${ui.field("سنة الالتحاق", `<input class="input" name="enrollmentYear" type="number" required min="2015" max="${thisYear}">`)}
            ${ui.field("التخصص", `<select class="input" name="specializationId" required>${specializations}</select>`)}
            <button class="btn justify-center" type="submit">إنشاء الحساب</button>
          </div>
        </form>
      </div>`;
  }

  function renderCohortPeers() {
    if (!cohortAdminsLoaded && !cohortAdminsLoading && !cohortAdminsError) loadCohortAdmins();
    if (cohortAdminsLoading && !cohortAdminsLoaded)
      return `<div class="card text-center py-8 text-mu">جارٍ تحميل أدمنز دفعتك…</div>`;
    if (cohortAdminsError)
      return `<div class="card text-center py-8 text-er">${e(cohortAdminsError)} <button class="btn2 mr-2" onclick="App.reloadCohortAdmins()">إعادة المحاولة</button></div>`;
    const peers = cohortAdmins.filter((admin) => String(admin.id) !== String(store.getCurrentUser()?.id));
    if (!peers.length)
      return `<div class="card text-center py-8 text-mu">لا يوجد أدمنز آخرون مسجلون في دفعتك حاليًا.</div>`;

    return `<section class="card" dir="rtl">
      <div class="flex items-center justify-between gap-2 mb-4">
        <div><h2 class="font-bold">أدمنز دفعتك</h2><p class="text-xs text-mu mt-1">${peers.length} أدمن · نفس سنة الالتحاق</p></div>
        <button class="btn2 !px-2 !py-1" type="button" onclick="App.reloadCohortAdmins()">تحديث</button>
      </div>
      <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        ${peers.map((admin) => `<article class="cohort-admin-card">
          <div class="flex justify-between items-start gap-2"><a class="font-bold text-p hover:underline" href="#profile/${encodeURIComponent(admin.id)}">${e(admin.fullName)}</a><span class="tag">أدمن دفعة</span></div>
          <div class="text-xs text-mu mt-2" dir="ltr">${e(admin.email)}</div>
          <div class="cohort-admin-meta mt-3">
            <span>الكود: <b dir="ltr">${e(admin.studentCode || "—")}</b></span>
            <span>التخصص: <b>${e(admin.specialization?.name || "—")}</b></span>
            <span>سنة الالتحاق: <b>${e(admin.enrollmentYear || "—")}</b></span>
          </div>
        </article>`).join("")}
      </div>
    </section>`;
  }

  function render() {
    if (!store.isAdmin()) {
      return `<div class="card text-center py-12 text-mu">هذه الصفحة متاحة للمسؤولين فقط.</div>`;
    }

    const cohortAdmin = store.isCohortAdmin();
    const systemAdmin = store.isSystemAdmin();
    const allowedTabs = cohortAdmin
      ? ["res", "students", "cohortPeers", "upload", "reports", "changes"]
      : ["res", "sub", "spec", "students", "cohortAdmin", "upload", "reports", "changes", ...(systemAdmin ? ["audit", "analytics"] : [])];
    let tab = store.adminTab.get();
    if (!allowedTabs.includes(tab)) {
      tab = "res";
      store.adminTab.set(tab);
    }
    if (tab === "students") loadManagedStudents();
    if (tab === "cohortPeers") loadCohortAdmins();
    const state = store.getState();

    return `
      <div>
        <h1 class="text-2xl font-extrabold mb-4">لوحة الأدمن</h1>
        <div class="flex flex-wrap gap-1 mb-5 bg-lo border border-ov rounded-xl p-1 w-fit">
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "res" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('res')">الملفات (${getManagedResources().length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "changes" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('changes')">طلبات الملفات</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "reports" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('reports')">بلاغات الملفات</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "students" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('students')">طلاب الدفعة (${state.adminStudents.length})</button>
          ${cohortAdmin ? `<button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "cohortPeers" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('cohortPeers')">أدمنز دفعتي</button>` : ""}
          ${!cohortAdmin ? `
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "sub" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('sub')">المواد (${state.subjects.length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "spec" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('spec')">التخصصات (${state.specializations.length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "cohortAdmin" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('cohortAdmin')">أدمنز الدفعات</button>` : ""}
          ${systemAdmin ? `<button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "audit" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('audit')">سجل التغييرات</button>` : ""}
          ${systemAdmin ? `<button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "analytics" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('analytics')">إحصائيات الموقع</button>` : ""}
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "upload" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('upload')">رفع ملف جديد</button>
        </div>
        ${tab === "changes" ? window.CourseHub.changes.renderAdmin() : tab === "reports" ? window.CourseHub.reports.renderAdmin() : tab === "analytics" ? renderAnalytics() : tab === "audit" ? renderAuditLogs() : tab === "students" ? renderStudents() : tab === "cohortPeers" ? renderCohortPeers() : tab === "cohortAdmin" ? renderCohortAdminForm() : tab === "spec" ? renderSpecializations() : tab === "sub" ? renderSubjects() : tab === "upload" ? window.CourseHub.features.upload.render() : renderResources()}
      </div>
    `;
  }

  function setAdminTab(tab) {
    store.adminTab.set(tab);
    utils.refresh();
  }

  function reloadAnalytics() {
    analyticsData = null;
    analyticsError = "";
    loadAnalytics();
  }

  function retryManagedStudents() {
    studentsLoaded = false;
    studentsLoadError = "";
    loadManagedStudents();
  }

  function reloadCohortAdmins() {
    cohortAdminsLoaded = false;
    cohortAdminsError = "";
    loadCohortAdmins(true);
  }

  function filterCohortAdminsByCode(value) {
    const query = String(value || "").replace(/\s/g, "");
    let visible = 0;
    document.querySelectorAll(".cohort-admin-search-row").forEach((row) => {
      const matches = !query || String(row.dataset.adminCode || "").includes(query);
      row.hidden = !matches;
      if (matches) visible += 1;
    });
    const empty = document.getElementById("cohort-admin-search-empty");
    if (empty) empty.hidden = visible > 0;
  }

  async function demoteCohortAdmin(id, button) {
    const admin = cohortAdmins.find((item) => String(item.id) === String(id));
    if (!admin || !await utils.confirm(`إزالة صلاحية أدمن الدفعة من ${admin.fullName} وإرجاعه لحساب طالب؟`, {
      title: "إزالة صلاحية الأدمن", danger: true, confirmText: "إزالة الصلاحية",
    })) return;
    utils.setLoading(button, true, "جارٍ الإزالة...");
    try {
      await api.demoteCohortAdmin(id);
      cohortAdmins = cohortAdmins.filter((item) => String(item.id) !== String(id));
      utils.refresh();
      studentsLoaded = false;
      utils.toast("تمت إزالة صلاحية أدمن الدفعة", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذرت إزالة صلاحية الأدمن", "err");
      utils.setLoading(button, false);
    }
  }

  async function promoteCohortAdminToSystemAdmin(id, button) {
    const admin = cohortAdmins.find((item) => String(item.id) === String(id));
    if (!admin || !await utils.confirm(`ترقية ${admin.fullName} إلى Super Admin؟ سيتمكن من إدارة النظام بالكامل.`, {
      title: "ترقية إلى Super Admin", confirmText: "ترقية",
    })) return;
    utils.setLoading(button, true, "جارٍ الترقية...");
    try {
      await api.promoteCohortAdminToSystemAdmin(id);
      cohortAdminsLoaded = false;
      await loadCohortAdmins(true);
      utils.toast("تمت الترقية. على المستخدم تسجيل الدخول مجددًا لتحديث صلاحياته.", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذرت ترقية أدمن الدفعة.", "err");
      utils.setLoading(button, false);
    }
  }

  async function demoteSystemAdminToCohortAdmin(id, button) {
    const admin = cohortAdmins.find((item) => String(item.id) === String(id));
    if (!admin || !await utils.confirm(`إرجاع ${admin.fullName} إلى Cohort Admin؟ سيفقد صلاحيات Super Admin ويعود لإدارة دفعته فقط.`, {
      title: "تغيير صلاحية الأدمن", danger: true, confirmText: "تغيير الصلاحية",
    })) return;
    utils.setLoading(button, true, "جارٍ تغيير الصلاحية...");
    try {
      await api.demoteSystemAdminToCohortAdmin(id);
      cohortAdminsLoaded = false;
      await loadCohortAdmins(true);
      utils.toast("تم إرجاعه إلى Cohort Admin. عليه تسجيل الدخول مجددًا لتحديث صلاحياته.", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر إرجاعه إلى أدمن دفعة.", "err");
      utils.setLoading(button, false);
    }
  }

  async function setManagedStudentActive(id, isActive, button) {
    utils.setLoading(button, true, "...");
    try {
      await api.setStudentActive(id, isActive);
      studentsLoaded = false;
      await loadManagedStudents();
      utils.toast(isActive ? "تم تفعيل الحساب" : "تم إيقاف الحساب", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر تحديث الحساب", "err");
      utils.setLoading(button, false);
    }
  }

  async function deleteManagedStudent(id, button) {
    const student = (store.getState().adminStudents || []).find((item) => String(item.id) === String(id));
    if (!student || store.isCohortAdmin()) return;
    const count = Number(student.uploadedFileCount) || 0;
    if (!await utils.confirm(`حذف حساب ${student.fullName} نهائيًا؟ سيتم حذف الحساب وملفاته المرفوعة (${count}) ولا يمكن التراجع.`, {
      title: "حذف حساب الطالب", danger: true, confirmText: "حذف الحساب نهائيًا",
    })) return;
    utils.setLoading(button, true, "جارٍ الحذف...");
    try {
      await api.deleteStudentAccount(id);
      store.patchState({ adminStudents: (store.getState().adminStudents || []).filter((item) => String(item.id) !== String(id)) });
      utils.refresh();
      utils.toast("تم حذف حساب الطالب وملفاته", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر حذف حساب الطالب", "err");
      utils.setLoading(button, false);
    }
  }

  async function setManagedStudentBan(id, isBanned, button) {
    const student = (store.getState().adminStudents || []).find((item) => String(item.id) === String(id));
    if (!student || !store.isSystemAdmin()) return;
    const lastIp = student.lastKnownIpAddress ? ` (${student.lastKnownIpAddress})` : "";
    const action = isBanned ? `حظر حساب ${student.fullName}${lastIp} ومنع التسجيل والدخول من هذا الـIP؟` : `رفع الحظر عن حساب ${student.fullName}${lastIp} والـIP المرتبط به؟`;
    if (!await utils.confirm(action, {
      title: isBanned ? "حظر الحساب" : "رفع الحظر", danger: isBanned,
      confirmText: isBanned ? "حظر الحساب" : "رفع الحظر",
    })) return;
    utils.setLoading(button, true, isBanned ? "جارٍ الحظر..." : "جارٍ رفع الحظر...");
    try {
      await api.setStudentBan(id, isBanned, isBanned ? Boolean(student.hasKnownIp) : true);
      store.patchState({ adminStudents: (store.getState().adminStudents || []).map((item) => String(item.id) === String(id)
        ? { ...item, isBanned, isIpBanned: isBanned }
        : item) });
      utils.refresh();
      utils.toast(isBanned ? (student.hasKnownIp ? "تم حظر الحساب وآخر IP معروف له" : "تم حظر الحساب، ولا يوجد IP مسجل لحظره") : "تم رفع الحظر عن الحساب والـIP", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر تحديث الحظر", "err");
      utils.setLoading(button, false);
    }
  }

  function editResourceMetadata(id) {
    editingResourceId = String(id);
    utils.refresh();
  }

  function cancelResourceMetadataEdit() {
    editingResourceId = null;
    utils.refresh();
  }

  async function submitResourceMetadata(event) {
    event.preventDefault();
    const form = event.target;
    const values = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"]');
    utils.setLoading(button, true, "جارٍ الحفظ...");
    try {
      await api.updateResourceMetadata(values.id, {
        title: String(values.title || "").trim(),
        description: String(values.description || "").trim() || null,
        category: values.category,
        academicYear: values.academicYear ? Number(values.academicYear) : null,
        subjectId: Number(values.subjectId),
      });
      editingResourceId = null;
      await data.loadAllData();
      utils.refresh();
      utils.toast("تم تحديث بيانات الملف", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر تحديث بيانات الملف", "err");
      utils.setLoading(button, false);
    }
  }

  function renderResourceEditor(resource) {
    const categories = ui.optionsHtml(config.CATEGORIES, resource.category);
    const subjects = ui.optionsHtml((store.getState().subjects || []).map((subject) => [subject.id, `${subject.code} · ${subject.name}`]), resource.subject?.id);
    const academicYearMax = new Date().getFullYear() + 1;
    return `<tr><td colspan="6" class="p-3"><form class="card grid md:grid-cols-2 gap-3" onsubmit="App.submitResourceMetadata(event)">
      <input type="hidden" name="id" value="${e(resource.id)}">
      ${ui.field("العنوان", `<input class="input" name="title" required maxlength="55" value="${e(resource.title)}">`)}
      ${ui.field("النوع", `<select class="input" name="category" required>${categories}</select>`)}
      ${ui.field("المادة", `<select class="input" name="subjectId" required>${subjects}</select>`)}
      ${ui.field("السنة الدراسية", `<input class="input" type="number" name="academicYear" min="2000" max="${academicYearMax}" step="1" inputmode="numeric" value="${e(utils.formatAcademicYear(resource.academicYear))}">`)}
      <div class="md:col-span-2">${ui.field("الوصف", `<textarea class="input" name="description" rows="2" maxlength="1000">${e(resource.description || "")}</textarea>`)}</div>
      <div class="md:col-span-2 flex gap-2"><button class="btn2" type="submit">حفظ التعديلات</button><button class="btn2" type="button" onclick="App.cancelResourceMetadataEdit()">إلغاء</button></div>
    </form></td></tr>`;
  }

  async function submitCohortAdmin(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form));
    utils.setLoading(button, true, "جارٍ الإنشاء...");
    try {
      await api.createCohortAdmin({
        fullName: String(values.fullName || "").trim(),
        email: String(values.email || "").trim(),
        password: String(values.password || ""),
        studentCode: String(values.studentCode || "").trim(),
        enrollmentYear: Number(values.enrollmentYear),
        specializationId: Number(values.specializationId),
      });
      form.reset();
      cohortAdminsLoaded = false;
      await loadCohortAdmins(true);
      utils.toast("تم إنشاء أدمن الدفعة", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر إنشاء الحساب", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  function fillForm(form, values) {
    Object.entries(values).forEach(([key, value]) => {
      const input = form.elements[key];
      if (!input) return;
      if (input.type === "checkbox") input.checked = Boolean(value);
      else input.value = value ?? "";
    });
  }

  async function confirmDelete(kind, id, button) {
    const itemName = kind === "resource" ? "الملف" : kind === "subject" ? "المادة" : "التخصص";
    if (!await utils.confirm(`هل أنت متأكد من حذف ${itemName}؟`, {
      title: `حذف ${itemName}`, danger: true, confirmText: "حذف",
    })) return;
    utils.setLoading(button, true, "...");
    try {
      let result = null;
      if (kind === "resource") result = await api.deleteResource(id);
      else if (kind === "subject") result = await api.deleteSubject(id);
      else result = await api.deleteSpecialization(id);
      await data.loadAllData();
      utils.refresh();
      const message =
        kind === "subject" && result?.outcome === "deactivated"
          ? "تم إيقاف نشاط المادة لوجود ملفات مرتبطة بها"
          : kind === "resource" ? "اترسل طلب الحذف للمراجعة" : "تم الحذف";
      utils.toast(message, "ok");
    } catch (error) {
      utils.toast(error.message || "فشل الحذف", "err");
      utils.setLoading(button, false);
    }
  }

  async function submitSpecialization(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form));
    const description = String(values.description || "").trim();
    const payload = {
      name: String(values.name || "").trim(),
      code: String(values.code || "").trim(),
      description: description || null,
      isActive: form.elements.isActive.checked,
    };

    utils.setLoading(button, true, "جارٍ الحفظ...");
    try {
      if (values.id) await api.updateSpecialization(values.id, payload);
      else await api.createSpecialization(payload);
      await data.loadAllData();
      cancelSpecializationEdit();
      utils.refresh();
      utils.toast("تم حفظ التخصص", "ok");
    } catch (error) {
      utils.toast(error.message || "فشل الحفظ", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  function editSpecialization(id) {
    const sp = store.getSpecializationById(id);
    const form = document.querySelector("#app form[onsubmit='App.submitSpecialization(event)']");
    if (!sp || !form) return;
    fillForm(form, {
      id: sp.id,
      name: sp.name,
      code: sp.code,
      description: sp.description || "",
      isActive: sp.isActive !== false,
    });
    document.getElementById("spec-form-title").textContent = "تعديل التخصص";
    form.querySelector('button[type="button"]').hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelSpecializationEdit() {
    const form = document.querySelector("#app form[onsubmit='App.submitSpecialization(event)']");
    if (!form) return;
    form.reset();
    if (form.elements.id) form.elements.id.value = "";
    const title = document.getElementById("spec-form-title");
    if (title) title.textContent = "إضافة تخصص";
    const cancelBtn = form.querySelector('button[type="button"]');
    if (cancelBtn) cancelBtn.hidden = true;
  }

  async function submitSubject(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form));
    const description = String(values.description || "").trim();
    const primaryLink = {
      specializationId: Number(values.specializationId),
      level: Number(values.level),
      semester: Number(values.semester),
    };

    // Preserve additional specialization links when editing a multi-mapped subject.
    const existing = values.id ? store.getSubjectById(values.id) : null;
    const extraLinks = Array.isArray(existing?.specializations)
      ? existing.specializations.slice(1).map((link) => ({
          specializationId: Number(link.specializationId),
          level: Number(link.level),
          semester: Number(link.semester),
        }))
      : [];
    const seen = new Set([
      `${primaryLink.specializationId}-${primaryLink.level}-${primaryLink.semester}`,
    ]);
    const specializations = [primaryLink];
    for (const link of extraLinks) {
      const key = `${link.specializationId}-${link.level}-${link.semester}`;
      if (!seen.has(key)) {
        seen.add(key);
        specializations.push(link);
      }
    }

    const payload = {
      name: String(values.name || "").trim(),
      code: String(values.code || "").trim(),
      description: description || null,
      isActive: form.elements.isActive.checked,
      specializations,
    };

    utils.setLoading(button, true, "جارٍ الحفظ...");
    try {
      if (values.id) await api.updateSubject(values.id, payload);
      else await api.createSubject(payload);
      await data.loadAllData();
      cancelSubjectEdit();
      utils.refresh();
      utils.toast("تم حفظ المادة", "ok");
    } catch (error) {
      utils.toast(error.message || "فشل الحفظ", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  function editSubject(id) {
    const subject = store.getSubjectById(id);
    const form = document.querySelector("#app form[onsubmit='App.submitSubject(event)']");
    if (!subject || !form) return;
    const link = subject.specializations?.[0] || {};
    fillForm(form, {
      id: subject.id,
      name: subject.name,
      code: subject.code,
      description: subject.description || "",
      specializationId: link.specializationId,
      level: link.level,
      semester: link.semester,
      isActive: subject.isActive !== false,
    });
    document.getElementById("subject-form-title").textContent = "تعديل المادة";
    form.querySelector('button[type="button"]').hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelSubjectEdit() {
    const form = document.querySelector("#app form[onsubmit='App.submitSubject(event)']");
    if (!form) return;
    form.reset();
    if (form.elements.id) form.elements.id.value = "";
    const title = document.getElementById("subject-form-title");
    if (title) title.textContent = "إضافة مادة";
    const cancelBtn = form.querySelector('button[type="button"]');
    if (cancelBtn) cancelBtn.hidden = true;
  }

  return {
    render,
    actions: {
      setAdminTab,
      loadAuditLogs,
      reloadAnalytics,
      searchAuditLogs,
      confirmDelete,
      submitSpecialization,
      editSpecialization,
      cancelSpecializationEdit,
      submitSubject,
      editSubject,
      cancelSubjectEdit,
      setManagedStudentActive,
      setManagedStudentBan,
      deleteManagedStudent,
      editResourceMetadata,
      submitResourceMetadata,
      cancelResourceMetadataEdit,
      filterManagedStudentsByCode,
      filterAdminSubjectsByName,
      promoteStudentToCohortAdmin,
      submitCohortAdmin,
      reloadCohortAdmins,
      filterCohortAdminsByCode,
      demoteCohortAdmin,
      promoteCohortAdminToSystemAdmin,
      demoteSystemAdminToCohortAdmin,
      retryManagedStudents,
    },
  };
})();
