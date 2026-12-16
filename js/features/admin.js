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
  const { escapeHtml: e } = utils;
  let studentsLoading = false;
  let studentsLoaded = false;
  let studentsLoadedForUser = null;
  let studentsLoadError = "";
  let cohortAdmins = [];
  let cohortAdminsLoading = false;
  let cohortAdminsLoaded = false;
  let cohortAdminsError = "";
  let pendingResources = [];
  let pendingLoading = false;
  let pendingLoaded = false;
  let pendingLoadedForUser = null;
  let pendingError = "";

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
                  <button class="btn2 !px-2 !py-1 !text-er" onclick="App.confirmDelete('specialization','${sp.id}',this)">حذف</button>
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
          <table class="admin-table w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
            <th class="py-2">المادة</th><th>الكود</th><th>التخصص</th><th>السنة/الفصل</th><th>إجراءات</th></tr></thead><tbody>
            ${list.map((subject) => {
              const sp = store.getSpecializationById(subject.specializations?.[0]?.specializationId);
              return `
                <tr class="border-b border-ov/60">
                  <td class="py-2 font-semibold">${e(subject.name)}</td>
                  <td class="mono">${e(subject.code)}</td>
                  <td>${e(sp?.code || "—")}</td>
                  <td>${e(store.subjectYear(subject))} / ${e(store.subjectTerm(subject))}</td>
                  <td class="py-2"><div class="admin-row-actions">
                    <button class="btn2 !px-2 !py-1" onclick="App.editSubject('${subject.id}')">تعديل</button>
                    <button class="btn2 !px-2 !py-1 !text-er" onclick="App.confirmDelete('subject','${subject.id}',this)">حذف</button>
                  </div></td>
                </tr>`;
            }).join("")}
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
                : e(resource.uploader?.fullName || "—")}</td>
              <td class="mono">${utils.formatFileSize(resource.fileSize)}</td>
              <td class="py-2"><div class="admin-row-actions">
                <button class="btn2 !px-2 !py-1" onclick="App.openFile('${resource.id}')">فتح</button>
                <button class="btn2 !px-2 !py-1 !text-er" onclick="App.confirmDelete('resource','${resource.id}',this)">حذف</button>
              </div></td>
            </tr>`).join("")}
        </tbody></table>
      </div>
    `;
  }

  function resourceList(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.resources)) return payload.resources;
    return [];
  }

  async function loadPendingResources(force = false) {
    const userId = String(store.getCurrentUser()?.id || "");
    if (pendingLoading || (pendingLoaded && pendingLoadedForUser === userId && !force)) return;
    pendingLoading = true;
    pendingError = "";
    try {
      pendingResources = resourceList(await api.listPendingResources());
      pendingLoaded = true;
      pendingLoadedForUser = userId;
    } catch (error) {
      pendingError = error.message || "تعذر تحميل الملفات قيد المراجعة";
      pendingLoaded = true;
      pendingLoadedForUser = userId;
    } finally {
      pendingLoading = false;
      if (window.CourseHub.router.currentRoute() === "admin") utils.refresh();
    }
  }

  function renderReviewQueue() {
    if (pendingError) {
      return `<div class="card text-center py-8 text-er">${e(pendingError)} <button class="btn2 mr-2" onclick="App.retryPendingResources()">إعادة المحاولة</button></div>`;
    }
    if (!pendingLoaded) {
      return `<div class="card text-center py-8 text-mu">جارٍ تحميل الملفات قيد المراجعة…</div>`;
    }
    if (!pendingResources.length) {
      return `<div class="card text-center py-8 text-mu">لا توجد ملفات قيد المراجعة.</div>`;
    }

    return `
      <div class="card overflow-x-auto">
        <p class="text-xs text-mu mb-3">ملفات الطلاب في دفعتك. القبول ينشر الملف، والرفض يبقيه غير ظاهر للجميع.</p>
        <table class="admin-table w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
          <th class="py-2">العنوان</th><th>المادة</th><th>النوع</th><th>الطالب</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>
          ${pendingResources.map((resource) => {
            const rejected = store.resourceReviewState(resource) === "rejected";
            return `
            <tr class="border-b border-ov/60">
              <td class="py-2 font-semibold">${e(resource.title)}</td>
              <td>${e(resource.subject?.name || store.getSubjectName(resource.subject?.id || resource.subjectId))}</td>
              <td>${e(resource.category || "—")}</td>
              <td>${e(resource.uploader?.fullName || resource.student?.fullName || "—")}</td>
              <td><span class="tag ${rejected ? "tag--rejected" : "tag--review"}">${rejected ? "مرفوض" : "قيد المراجعة"}</span></td>
              <td class="py-2"><div class="admin-row-actions">
                <button class="btn2 !px-2 !py-1" onclick="App.openFile('${resource.id}')">فتح</button>
                <button class="btn2 !px-2 !py-1 !text-ok" onclick="App.reviewPendingResource('${resource.id}','approve',this)">قبول</button>
                <button class="btn2 !px-2 !py-1 !text-er" onclick="App.reviewPendingResource('${resource.id}','reject',this)">رفض</button>
              </div></td>
            </tr>`;
          }).join("")}
        </tbody></table>
      </div>`;
  }

  function getManagedResources() {
    const published = store.getState().resources.filter((resource) => store.isPublishedResource(resource));
    return store.isCohortAdmin()
      ? published.filter((resource) => {
          const subject = store.getSubjectById(resource.subject?.id ?? resource.subjectId);
          return subject?.specializations?.some((link) => Number(link.level) === Number(store.getCurrentUser()?.suggestedLevel));
        })
      : published;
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
      <div class="card overflow-x-auto">
        <div class="admin-students-list" dir="rtl">
          <div class="admin-student-grid admin-students-header text-mu">
            <span>الطالب</span><span>الكود</span><span>سنة الالتحاق</span><span>المستوى</span>
            <span>التخصص</span><span>ملفات مرفوعة</span><span>الحساب</span><span>إجراء</span>
          </div>
          ${rows.map((student) => `
            <div class="admin-student-grid admin-student-row">
              <span class="student-name-cell"><b>${e(student.fullName)}</b><small>${e(student.email)}</small></span>
              <span class="mono student-code-cell" dir="ltr">${e(student.studentCode)}</span>
              <span class="mono student-year-cell">${e(student.enrollmentYear)}</span>
              <span class="student-level-cell">${student.suggestedLevel ? `Year ${e(student.suggestedLevel)}` : "—"}</span>
              <span class="student-specialization-cell">${e(student.specialization?.name || "—")}</span>
              <span class="mono student-files-cell">${e(student.uploadedFileCount)}</span>
              <span class="student-status-cell">${student.isActive ? "نشط" : "موقوف"}</span>
              <span class="student-action-cell"><button class="btn2 !px-2 !py-1 ${student.isActive ? "!text-er" : "!text-ok"}" onclick="App.setManagedStudentActive('${e(student.id)}',${!student.isActive},this)">${student.isActive ? "إيقاف" : "تفعيل"}</button></span>
            </div>`).join("")}
        </div>
      </div>`;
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
          <div class="grid gap-2">
            ${cohortAdmins.map((admin) => `
              <article class="cohort-admin-card">
                <div class="flex justify-between items-start gap-2"><b>${e(admin.fullName)}</b><span class="tag">أدمن دفعة</span></div>
                <div class="text-xs text-mu mt-1" dir="ltr">${e(admin.email)}</div>
                <div class="cohort-admin-meta">
                  <span>الكود: <b dir="ltr">${e(admin.studentCode || "—")}</b></span>
                  <span>سنة الالتحاق: <b>${e(admin.enrollmentYear || "—")}</b></span>
                  <span>التخصص: <b>${e(admin.specialization?.name || "—")}</b></span>
                </div>
              </article>`).join("")}
          </div>
        </section>

        <form class="card cohort-admin-form" onsubmit="App.submitCohortAdmin(event)" dir="rtl">
          <h2 class="font-bold mb-2">إنشاء أدمن دفعة</h2>
          <p class="text-xs text-mu mb-3">الأدمن الجديد يدير حسابات دفعته وملفات مواد مستواها الحالي حسب سنة الالتحاق.</p>
          <div class="grid gap-3">
            ${ui.field("الاسم الكامل", `<input class="input" name="fullName" required minlength="3" maxlength="150">`)}
            ${ui.field("البريد الإلكتروني", `<input class="input" name="email" type="email" required maxlength="256">`)}
            ${ui.field("كلمة المرور المؤقتة", `<input class="input" name="password" type="password" required minlength="8" autocomplete="new-password">`)}
            ${ui.field("الكود الجامعي", `<input class="input" name="studentCode" required pattern="[0-9]{8}" maxlength="8">`)}
            ${ui.field("سنة الالتحاق", `<input class="input" name="enrollmentYear" type="number" required min="2015" max="${thisYear}">`)}
            ${ui.field("التخصص", `<select class="input" name="specializationId" required>${specializations}</select>`)}
            <button class="btn justify-center" type="submit">إنشاء الحساب</button>
          </div>
        </form>
      </div>`;
  }

  function render() {
    if (!store.isAdmin()) {
      return `<div class="card text-center py-12 text-mu">هذه الصفحة متاحة للمسؤولين فقط.</div>`;
    }

    const cohortAdmin = store.isCohortAdmin();
    const allowedTabs = cohortAdmin
      ? ["review", "res", "students", "upload"]
      : ["review", "res", "sub", "spec", "students", "cohortAdmin", "upload"];
    let tab = store.adminTab.get();
    if (!allowedTabs.includes(tab)) {
      tab = "res";
      store.adminTab.set(tab);
    }
    if (tab === "students") loadManagedStudents();
    loadPendingResources();
    const state = store.getState();

    return `
      <div>
        <h1 class="text-2xl font-extrabold mb-4">لوحة الأدمن</h1>
        <div class="flex flex-wrap gap-1 mb-5 bg-lo border border-ov rounded-xl p-1 w-fit">
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "review" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('review')">قيد المراجعة (${pendingResources.length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "res" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('res')">الملفات (${getManagedResources().length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "students" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('students')">طلاب الدفعة (${state.adminStudents.length})</button>
          ${!cohortAdmin ? `
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "sub" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('sub')">المواد (${state.subjects.length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "spec" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('spec')">التخصصات (${state.specializations.length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "cohortAdmin" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('cohortAdmin')">أدمنز الدفعات</button>` : ""}
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "upload" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('upload')">رفع ملف جديد</button>
        </div>
        ${tab === "review" ? renderReviewQueue() : tab === "students" ? renderStudents() : tab === "cohortAdmin" ? renderCohortAdminForm() : tab === "spec" ? renderSpecializations() : tab === "sub" ? renderSubjects() : tab === "upload" ? window.CourseHub.features.upload.render() : renderResources()}
      </div>
    `;
  }

  function setAdminTab(tab) {
    store.adminTab.set(tab);
    utils.refresh();
  }

  function retryPendingResources() {
    pendingLoaded = false;
    pendingError = "";
    loadPendingResources(true);
  }

  async function reviewPendingResource(id, decision, button) {
    if (decision === "reject" && !confirm("رفض هذا الملف؟ لن يظهر في المكتبة.")) return;
    utils.setLoading(button, true, "...");
    try {
      if (decision === "approve") await api.approveResource(id);
      else await api.rejectResource(id);
      pendingLoaded = false;
      await loadPendingResources(true);
      await data.loadResources();
      utils.toast(decision === "approve" ? "تم قبول الملف" : "تم رفض الملف", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر تحديث حالة الملف", "err");
      utils.setLoading(button, false);
    }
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
    if (!confirm("هل أنت متأكد من الحذف؟")) return;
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
          : "تم الحذف";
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
      confirmDelete,
      submitSpecialization,
      editSpecialization,
      cancelSpecializationEdit,
      submitSubject,
      editSubject,
      cancelSubjectEdit,
      setManagedStudentActive,
      submitCohortAdmin,
      reloadCohortAdmins,
      retryManagedStudents,
      retryPendingResources,
      reviewPendingResource,
    },
  };
})();
