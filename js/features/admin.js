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
  let unverifiedAccounts = [];
  let unverifiedAccountsLoading = false;
  let unverifiedAccountsLoaded = false;
  let unverifiedAccountsError = "";
  let blockedRegistrationEmails = [];
  let blockedRegistrationEmailsLoading = false;
  let blockedRegistrationEmailsLoaded = false;
  let blockedRegistrationEmailsError = "";
  let cohortAdmins = [];
  let cohortAdminsLoading = false;
  let cohortAdminsLoaded = false;
  let cohortAdminsError = "";
  let auditLogs = null;
  let auditLogsLoading = false;
  let auditLogsError = "";
  let auditLogsQuery = "";
  let auditLogsPage = 1;
  let auditLogsFilters = { operation: "", role: "", statusCode: "", fromDate: "", toDate: "" };
  let analyticsData = null;
  let analyticsLoading = false;
  let analyticsError = "";
  const adminDataPages = Object.create(null);
  const adminPageSize = 10;
  let adminStudentQuery = "";
  let adminSubjectQuery = "";
  let cohortAdminQuery = "";

  function paginateAdminData(items, key) {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / adminPageSize));
    const page = Math.max(1, Math.min(adminDataPages[key] || 1, totalPages));
    adminDataPages[key] = page;
    const start = (page - 1) * adminPageSize;
    return { items: items.slice(start, start + adminPageSize), total, page, totalPages };
  }

  function renderAdminDataPagination(key, result) {
    if (result.totalPages <= 1) return "";
    const first = (result.page - 1) * adminPageSize + 1;
    const last = Math.min(result.page * adminPageSize, result.total);
    return `<nav class="admin-data-pagination" aria-label="صفحات البيانات"><span class="admin-data-pagination__summary">عرض ${first}–${last} من ${result.total}</span><div class="admin-data-pagination__controls"><button type="button" class="btn2" onclick="App.setAdminDataPage('${key}', ${result.page - 1})" ${result.page <= 1 ? "disabled" : ""}>السابق</button><span>صفحة ${result.page} من ${result.totalPages}</span><button type="button" class="btn2" onclick="App.setAdminDataPage('${key}', ${result.page + 1})" ${result.page >= result.totalPages ? "disabled" : ""}>التالي</button></div></nav>`;
  }

  function setAdminDataPage(key, page) {
    adminDataPages[key] = Math.max(1, Number(page) || 1);
    utils.refresh();
  }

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
    const daily = Array.isArray(data.daily) ? data.daily : [];
    const today = daily.at(-1) || {};
    const number = (value) => Number(value || 0).toLocaleString("en-US");
    const series = (key) => daily.map((day) => Number(day[key] || 0));
    const cards = [
      { label: "زوار النهارده", value: data.visitors ?? 0, icon: "groups", key: "visitors", note: "إجمالي الزوار" },
      { label: "زوار جدد النهارده", value: today.newVisitors ?? 0, icon: "person_add", key: "newVisitors", note: "زيارة لأول مرة" },
      { label: "حسابات اتسجلت النهارده", value: today.registrations ?? 0, icon: "how_to_reg", key: "registrations", note: "حساب جديد" },
      { label: "تسجيلات دخول ناجحة النهارده", value: today.signIns ?? 0, icon: "login", key: "signIns", note: "دخول ناجح" },
    ];
    const maxVisitors = Math.max(1, ...series("visitors"));
    const chartLeft = 44;
    const chartRight = 976;
    const chartTop = 24;
    const chartBottom = 214;
    const chartPoints = daily.map((day, index) => {
      const x = daily.length < 2 ? 510 : chartLeft + (index / (daily.length - 1)) * (chartRight - chartLeft);
      const y = chartBottom - (Math.max(0, Number(day.visitors || 0)) / maxVisitors) * (chartBottom - chartTop);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), day };
    });
    const linePath = chartPoints.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
    const areaPath = chartPoints.length ? `M ${chartPoints[0].x} ${chartBottom} ${chartPoints.map((point) => `L ${point.x} ${point.y}`).join(" ")} L ${chartPoints.at(-1).x} ${chartBottom} Z` : "";
    const peakDay = daily.reduce((peak, day) => Number(day.visitors || 0) > Number(peak?.visitors || 0) ? day : peak, null);
    const gridValues = [1, .75, .5, .25, 0].map((ratio) => Math.round(maxVisitors * ratio));
    const sparkline = (values) => {
      if (!values.length) return "";
      const max = Math.max(1, ...values);
      const points = values.map((value, index) => `${values.length < 2 ? 50 : 3 + index * (94 / (values.length - 1))},${27 - (Math.max(0, value) / max) * 22}`).join(" ");
      return `<svg class="admin-kpi-card__sparkline" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" /></svg>`;
    };
    return `
      <section class="admin-analytics" dir="rtl">
        <header class="admin-analytics__hero">
          <div class="admin-analytics__identity">
            <span class="admin-analytics__hero-icon" aria-hidden="true">${utils.icon("monitoring")}</span>
            <div><span class="admin-analytics__eyebrow">مركز المتابعة</span><h2>إحصائيات الموقع</h2><p>نظرة سريعة على حركة CourseHub وتفاعل المستخدمين.</p></div>
          </div>
          <div class="admin-analytics__controls"><span class="admin-analytics__range">${utils.icon("calendar_month")} آخر 14 يوم</span><button class="admin-analytics__refresh" type="button" onclick="App.reloadAnalytics()">${utils.icon("refresh")} تحديث الأرقام</button></div>
        </header>
        ${analyticsError ? `<p class="admin-analytics__error">${e(analyticsError)}</p>` : ""}
        <section class="admin-user-summary" aria-label="إجمالي حسابات النظام">
          <div class="admin-user-summary__heading"><div><span class="admin-analytics__eyebrow">مجتمع CourseHub</span><h3>حسابات النظام</h3><p>إجمالي الحسابات المسجلة موزعة حسب نوع المستخدم.</p></div><span class="admin-user-summary__total">${utils.icon("groups")} <strong>${number(data.registeredUsers ?? ((data.users || 0) + (data.admins || 0)))}</strong><small>حساب مسجل</small></span></div>
          <div class="admin-user-summary__cards">
            <article class="admin-user-summary__card admin-user-summary__card--students"><span class="admin-user-summary__icon" aria-hidden="true">${utils.icon("person")}</span><div><span>المستخدمون</span><strong>${number(data.users ?? data.students ?? 0)}</strong><small>حساب مستخدم مسجل</small></div><span class="admin-user-summary__mark" aria-hidden="true">01</span></article>
            <article class="admin-user-summary__card admin-user-summary__card--admins"><span class="admin-user-summary__icon" aria-hidden="true">${utils.icon("admin_panel_settings")}</span><div><span>الأدمنز</span><strong>${number(data.admins ?? 0)}</strong><small>حساب أدمن مسجل</small></div><span class="admin-user-summary__mark" aria-hidden="true">02</span></article>
          </div>
          <div class="admin-user-summary__heading"><h3>الطلاب حسب المستوى</h3></div>
          <div class="admin-analytics__kpis">
            ${[1, 2, 3, 4, 0].map(level => {
              const count = (data.academicLevels || []).find(entry => level === 0 ? entry.isGraduated : !entry.isGraduated && entry.level === level)?.count || 0;
              return `<article class="admin-kpi-card"><p class="admin-kpi-card__label">${level ? `المستوى ${level}` : "الخريجون"}</p><strong>${number(count)}</strong></article>`;
            }).join("")}
          </div>
        </section>
        <div class="admin-analytics__kpis">
          ${cards.map((card, index) => `<article class="admin-kpi-card admin-kpi-card--${index + 1}">
            <div class="admin-kpi-card__top"><span class="admin-kpi-card__icon" aria-hidden="true">${utils.icon(card.icon)}</span><span class="admin-kpi-card__trend">${sparkline(series(card.key))}</span></div>
            <p class="admin-kpi-card__label">${card.label}</p>
            <div class="admin-kpi-card__value-row"><strong>${number(card.value)}</strong><span>${card.note}</span></div>
            <div class="admin-kpi-card__footer"><span class="admin-kpi-card__live-dot"></span>ملخص النهارده</div>
          </article>`).join("")}
        </div>
        <section class="admin-analytics__chart-card">
          <div class="admin-analytics__chart-head">
            <div><span class="admin-analytics__eyebrow">الاتجاه العام</span><h3>حركة الزوار</h3><p>عدد الزوار يوم بيوم خلال آخر أسبوعين.</p></div>
            <div class="admin-analytics__chart-summary"><span>أعلى يوم</span><strong>${peakDay ? `${number(peakDay.visitors)} <small>زائر</small>` : "—"}</strong><small>${peakDay?.date ? e(utils.formatDate(peakDay.date, { month: "2-digit", day: "2-digit" })) : ""}</small></div>
          </div>
          <div class="admin-analytics__chart" role="img" aria-label="رسم بياني لحركة الزوار خلال آخر 14 يوم">
            <svg class="admin-analytics__chart-svg" viewBox="0 0 1000 244" preserveAspectRatio="none" aria-hidden="true">
              <defs><linearGradient id="admin-visitors-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#0876e5" stop-opacity=".24"/><stop offset="100%" stop-color="#0876e5" stop-opacity=".015"/></linearGradient></defs>
              ${gridValues.map((value, index) => { const y = chartTop + index * ((chartBottom - chartTop) / 4); return `<line x1="${chartLeft}" x2="${chartRight}" y1="${y}" y2="${y}" class="admin-analytics__gridline"/><text x="7" y="${y + 4}" class="admin-analytics__gridlabel">${number(value)}</text>`; }).join("")}
              ${areaPath ? `<path d="${areaPath}" fill="url(#admin-visitors-fill)"/><path d="${linePath}" class="admin-analytics__line"/>${chartPoints.map((point) => `<circle cx="${point.x}" cy="${point.y}" r="4.5" class="admin-analytics__point"><title>${e(utils.formatDate(point.day.date))}: ${number(point.day.visitors)} زائر</title></circle>`).join("")}` : `<text x="500" y="120" text-anchor="middle" class="admin-analytics__empty">مفيش بيانات كفاية لعرض الاتجاه</text>`}
            </svg>
          </div>
          <div class="admin-analytics__axis" style="grid-template-columns:repeat(${Math.max(1, daily.length)},minmax(0,1fr))" aria-hidden="true">${daily.map((day) => `<span>${e(utils.formatDate(day.date, { month: "2-digit", day: "2-digit" }))}</span>`).join("")}</div>
          <div class="admin-analytics__chart-foot"><span><i></i>عدد الزوار</span><span>المجموع اليومي: <b>${number(daily.reduce((sum, day) => sum + Number(day.visitors || 0), 0))}</b></span></div>
        </section>
        <p class="admin-analytics__privacy">${utils.icon("shield_lock")} المعرّف عشوائي ومحفوظ على جهاز الزائر؛ مسح بيانات المتصفح قد يظهره كزائر جديد.</p>
      </section>`;
  }
  let editingResourceId = null;

  async function loadAuditLogs({ page = auditLogsPage, query = auditLogsQuery, filters = auditLogsFilters } = {}) {
    if (auditLogsLoading) return;
    auditLogsLoading = true;
    auditLogsError = "";
    auditLogsPage = page;
    auditLogsQuery = query;
    auditLogsFilters = { ...auditLogsFilters, ...filters };
    try {
      auditLogs = await api.listAuditLogs({ page, pageSize: 10, query, ...auditLogsFilters });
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
      <form class="admin-audit-filters mb-4" onsubmit="App.searchAuditLogs(event)">
        <label class="admin-audit-filters__search"><span>بحث</span><input class="input" name="query" value="${e(auditLogsQuery)}" placeholder="اسم المنفذ أو الكود أو المسار" aria-label="البحث في سجل التغييرات"></label>
        <label><span>العملية</span><select class="input" name="operation"><option value="" ${!auditLogsFilters.operation ? "selected" : ""}>كل العمليات</option><option value="create" ${auditLogsFilters.operation === "create" ? "selected" : ""}>إضافة / تنفيذ</option><option value="edit" ${auditLogsFilters.operation === "edit" ? "selected" : ""}>تعديل</option><option value="delete" ${auditLogsFilters.operation === "delete" ? "selected" : ""}>حذف</option></select></label>
        <label><span>الصلاحية</span><select class="input" name="role"><option value="" ${!auditLogsFilters.role ? "selected" : ""}>كل الصلاحيات</option><option value="Student" ${auditLogsFilters.role === "Student" ? "selected" : ""}>طالب</option><option value="CohortAdmin" ${auditLogsFilters.role === "CohortAdmin" ? "selected" : ""}>أدمن دفعة</option><option value="Admin" ${auditLogsFilters.role === "Admin" ? "selected" : ""}>أدمن النظام</option></select></label>
        <label><span>كود النتيجة</span><input class="input" lang="en" name="statusCode" type="number" min="100" max="599" inputmode="numeric" value="${e(auditLogsFilters.statusCode)}" placeholder="مثال: 200"></label>
        <label><span>من تاريخ</span><input class="input" lang="en" name="fromDate" type="date" value="${e(auditLogsFilters.fromDate)}"></label>
        <label><span>إلى تاريخ</span><input class="input" lang="en" name="toDate" type="date" value="${e(auditLogsFilters.toDate)}"></label>
        <div class="admin-audit-filters__actions"><button class="btn" type="submit">${utils.icon("filter_alt")} تطبيق</button><button class="btn2" type="button" onclick="App.resetAuditLogFilters()">مسح الفلاتر</button></div>
      </form>
      ${auditLogsError ? `<p class="text-er text-sm mb-3">${e(auditLogsError)}</p>` : ""}
      ${!page.items?.length ? `<p class="text-center text-mu py-8">لا توجد تغييرات مسجلة حتى الآن.</p>` : `<div class="admin-audit-table-wrap"><table class="admin-table admin-table--mobile-cards admin-audit-table text-sm"><colgroup><col class="admin-audit-col-actor"><col class="admin-audit-col-role"><col class="admin-audit-col-action"><col class="admin-audit-col-path"><col class="admin-audit-col-result"><col class="admin-audit-col-date"></colgroup><thead><tr class="text-right text-mu border-b border-ov"><th>المنفذ</th><th>الصلاحية</th><th>العملية</th><th>المسار</th><th>النتيجة</th><th>التاريخ والوقت</th></tr></thead><tbody>
        ${page.items.map((item) => `<tr class="border-b border-ov/60"><td data-label="المنفذ"><div class="admin-audit-actor"><a class="text-p underline" href="#profile/${encodeURIComponent(item.actorId)}">${e(item.actorName)}</a><code class="admin-audit-actor-id mono" dir="ltr">${e(item.actorId)}</code></div></td><td data-label="الصلاحية">${e(item.actorRole)}</td><td data-label="العملية"><span class="admin-audit-action-label">${e(methodLabels[item.httpMethod] || item.httpMethod)}</span><code class="admin-audit-method mono" dir="ltr">${e(item.httpMethod)}</code></td><td data-label="المسار"><code class="admin-audit-path mono" dir="ltr" title="${e(item.path)}">${e(item.path)}</code></td><td data-label="النتيجة"><span class="admin-audit-status">${e(item.statusCode)}</span></td><td data-label="التاريخ والوقت" class="admin-audit-date" dir="ltr">${e(utils.formatDateTime(item.occurredAtUtc))}</td></tr>`).join("")}
      </tbody></table></div>`}
      <div class="flex items-center justify-between mt-4 text-sm"><span class="text-mu">صفحة ${e(page.page || 1)} من ${e(page.totalPages || 1)}</span><div class="flex gap-2"><button class="btn2 !px-3 !py-1" type="button" ${page.page <= 1 ? "disabled" : ""} onclick="App.loadAuditLogs({page:${Math.max(1, (page.page || 1) - 1)}})">السابق</button><button class="btn2 !px-3 !py-1" type="button" ${page.page >= page.totalPages ? "disabled" : ""} onclick="App.loadAuditLogs({page:${Math.min(page.totalPages || 1, (page.page || 1) + 1)}})">التالي</button></div></div>
    </section>`;
  }

  function searchAuditLogs(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const query = String(values.get("query") || "").trim();
    const filters = {
      operation: String(values.get("operation") || ""),
      role: String(values.get("role") || ""),
      statusCode: String(values.get("statusCode") || ""),
      fromDate: String(values.get("fromDate") || ""),
      toDate: String(values.get("toDate") || ""),
    };
    if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
      utils.toast("تاريخ البداية لازم يكون قبل تاريخ النهاية.", "err");
      return;
    }
    auditLogs = null;
    loadAuditLogs({ page: 1, query, filters });
  }

  function resetAuditLogFilters() {
    auditLogs = null;
    auditLogsQuery = "";
    auditLogsFilters = { operation: "", role: "", statusCode: "", fromDate: "", toDate: "" };
    loadAuditLogs({ page: 1, query: "", filters: auditLogsFilters });
  }

  async function loadCohortAdmins(force = false) {
    if (cohortAdminsLoading || (!force && (cohortAdminsLoaded || cohortAdminsError))) return;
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

  async function loadManagedStudents(force = false) {
    const userId = String(store.getCurrentUser()?.id || "");
    if (studentsLoading || (!force && studentsLoadedForUser === userId && (studentsLoaded || studentsLoadError))) return;
    studentsLoading = true;
    studentsLoadError = "";
    try {
      const students = await api.listAdminStudents();
      store.patchState({ adminStudents: Array.isArray(students) ? students : [] });
      studentsLoaded = true;
      studentsLoadedForUser = userId;
    } catch (error) {
      studentsLoadError = error.message || "تعذر تحميل الطلاب";
      studentsLoadedForUser = userId;
    } finally {
      studentsLoading = false;
      utils.refresh();
    }
  }

  async function loadUnverifiedAccounts(force = false) {
    if (!store.isSystemAdmin() || unverifiedAccountsLoading || (!force && (unverifiedAccountsLoaded || unverifiedAccountsError))) return;
    unverifiedAccountsLoading = true;
    unverifiedAccountsError = "";
    try {
      const accounts = await api.listUnverifiedAccounts();
      unverifiedAccounts = Array.isArray(accounts) ? accounts : [];
      unverifiedAccountsLoaded = true;
    } catch (error) {
      unverifiedAccountsError = error.message || "تعذر تحميل الحسابات غير المؤكدة";
    } finally {
      unverifiedAccountsLoading = false;
      utils.refresh();
    }
  }

  async function loadBlockedRegistrationEmails(force = false) {
    if (!store.isSystemAdmin() || blockedRegistrationEmailsLoading || (!force && (blockedRegistrationEmailsLoaded || blockedRegistrationEmailsError))) return;
    blockedRegistrationEmailsLoading = true;
    blockedRegistrationEmailsError = "";
    try {
      const emails = await api.listBlockedRegistrationEmails();
      blockedRegistrationEmails = Array.isArray(emails) ? emails : [];
      blockedRegistrationEmailsLoaded = true;
    } catch (error) {
      blockedRegistrationEmailsError = error.message || "تعذر تحميل الإيميلات المحظورة من التسجيل";
    } finally {
      blockedRegistrationEmailsLoading = false;
      utils.refresh();
    }
  }

  async function refreshManagedStudentLists(button) {
    if (studentsLoading || unverifiedAccountsLoading || blockedRegistrationEmailsLoading) return;
    if (button) utils.setLoading(button, true, "جارٍ التحديث...");
    studentsLoaded = false;
    studentsLoadError = "";
    const tasks = [loadManagedStudents()];
    if (store.isSystemAdmin()) {
      unverifiedAccountsLoaded = false;
      unverifiedAccountsError = "";
      blockedRegistrationEmailsLoaded = false;
      blockedRegistrationEmailsError = "";
      tasks.push(loadUnverifiedAccounts(true), loadBlockedRegistrationEmails(true));
    }
    await Promise.all(tasks);
    const error = studentsLoadError || unverifiedAccountsError || blockedRegistrationEmailsError;
    if (error) utils.toast(error, "err");
    else utils.toast("تم تحديث قائمة الطلاب", "ok");
    if (button) utils.setLoading(button, false);
  }

  function renderUnverifiedAccounts() {
    if (!store.isSystemAdmin()) return "";
    const matchingAccounts = unverifiedAccounts.filter((account) => !adminStudentQuery
      || String(account.studentCode || "").replace(/\s/g, "").includes(adminStudentQuery)
      || String(account.email || "").toLocaleLowerCase().includes(adminStudentQuery.toLocaleLowerCase()));
    let content;
    if (unverifiedAccountsError) {
      content = `<p class="text-er text-sm">${e(unverifiedAccountsError)} <button type="button" class="btn2 !px-2 !py-1 mr-2" onclick="App.retryUnverifiedAccounts()">إعادة المحاولة</button></p>`;
    } else if (unverifiedAccountsLoading || !unverifiedAccountsLoaded) {
      content = `<p class="text-mu text-sm">جارٍ تحميل الحسابات غير المؤكدة…</p>`;
    } else if (!unverifiedAccounts.length) {
      content = `<p class="text-mu text-sm">لا توجد حسابات بانتظار تأكيد البريد.</p>`;
    } else if (!matchingAccounts.length) {
      content = `<p class="text-mu text-sm">لا يوجد حساب غير مؤكد بهذا الكود أو البريد.</p>`;
    } else {
      content = `
        <div class="admin-table-holder mt-3">
          <table class="admin-table admin-table--mobile-cards w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
            <th class="py-2">الاسم والبريد</th><th>الكود الجامعي</th><th>تاريخ الإنشاء</th><th>إجراءات</th>
          </tr></thead><tbody>
            ${matchingAccounts.map((account) => `
              <tr class="border-b border-ov/60">
                <td data-label="الاسم والبريد" class="py-2 font-semibold">${e(account.fullName || "—")}<small class="block font-normal text-mu" dir="ltr">${e(account.email)}</small></td>
                <td data-label="الكود الجامعي" class="mono">${e(account.studentCode || "—")}</td>
                <td data-label="تاريخ الإنشاء">${e(account.createdAt ? String(account.createdAt).slice(0, 10) : "—")}</td>
                <td data-label="إجراءات"><div class="admin-row-actions">
                  <button type="button" class="btn2 btn2--success !px-2 !py-1" onclick="App.verifyUnverifiedAccount('${e(account.id)}',this)">تأكيد الحساب</button>
                  <button type="button" class="btn2 btn2--danger !px-2 !py-1" onclick="App.deleteUnverifiedAccount('${e(account.id)}',this)">حذف</button>
                </div></td>
              </tr>`).join("")}
          </tbody></table>
        </div>`;
    }
    return `<section id="admin-unverified-accounts" class="card mt-5" aria-labelledby="admin-unverified-title">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div><h2 id="admin-unverified-title" class="font-bold">حسابات لم تؤكد البريد</h2><p class="text-xs text-mu mt-1">يمكنك تأكيد الحساب يدويًا أو حذفه للسماح بإعادة التسجيل.</p></div>
        <span class="admin-tab__count">${utils.formatNumber(adminStudentQuery ? matchingAccounts.length : unverifiedAccounts.length)}</span>
      </div>
      ${content}
    </section>`;
  }

  function renderBlockedRegistrationEmails() {
    if (!store.isSystemAdmin()) return "";
    const matchingEmails = blockedRegistrationEmails;
    let content;
    if (blockedRegistrationEmailsError) {
      content = `<p class="text-er text-sm">${e(blockedRegistrationEmailsError)} <button type="button" class="btn2 !px-2 !py-1 mr-2" onclick="App.retryBlockedRegistrationEmails()">إعادة المحاولة</button></p>`;
    } else if (blockedRegistrationEmailsLoading || !blockedRegistrationEmailsLoaded) {
      content = `<p class="text-mu text-sm">جارٍ تحميل الإيميلات المحظورة…</p>`;
    } else if (!blockedRegistrationEmails.length) {
      content = `<p class="text-mu text-sm">مافيش إيميلات محظورة من التسجيل.</p>`;
    } else if (!matchingEmails.length) {
    } else {
      content = `<div class="admin-table-holder mt-3"><table class="admin-table admin-table--mobile-cards w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov"><th class="py-2">البريد الإلكتروني</th><th>تاريخ الحظر</th><th>إجراءات</th></tr></thead><tbody>
        ${matchingEmails.map((item) => `<tr class="border-b border-ov/60"><td data-label="البريد الإلكتروني" class="py-2 font-semibold" dir="ltr">${e(item.email)}</td><td data-label="تاريخ الحظر">${e(item.blockedAtUtc ? String(item.blockedAtUtc).slice(0, 10) : "—")}</td><td data-label="إجراءات"><button type="button" class="btn2 btn2--success !px-2 !py-1" onclick="App.releaseBlockedRegistrationEmail('${e(item.email)}',this)">السماح بالتسجيل</button></td></tr>`).join("")}
      </tbody></table></div>`;
    }
    return `<section id="admin-blocked-registration-emails" class="card mt-3" aria-labelledby="admin-blocked-registration-title"><div class="flex flex-wrap items-center justify-between gap-2"><div><h2 id="admin-blocked-registration-title" class="font-bold">إيميلات محظورة من التسجيل</h2><p class="text-xs text-mu mt-1">تقدر تسمح لأي بريد محذوف يرجع يسجل. ده يرفع حظر التسجيل عن البريد المحدد.</p></div><span class="admin-tab__count">${utils.formatNumber(blockedRegistrationEmails.length)}</span></div>${content}</section>`;
  }

  function renderBlockedEmailsShortcut() {
    if (!store.isSystemAdmin()) return "";
    const count = blockedRegistrationEmailsLoaded ? blockedRegistrationEmails.length : null;
    return `<button id="admin-blocked-registration-shortcut" type="button" class="card mt-3 w-full text-right transition hover:border-p" aria-label="فتح صفحة الإيميلات المحظورة" onclick="App.setAdminTab('blockedEmails')"><span class="flex flex-wrap items-center justify-between gap-3"><span><strong class="block">إيميلات محظورة من التسجيل</strong><span class="text-xs text-mu">عرض وإدارة الإيميلات التي مُنع أصحابها من إعادة التسجيل.</span></span><span class="flex items-center gap-2"><span class="admin-tab__count">${count === null ? "عرض" : utils.formatNumber(count)}</span><span class="btn2 !px-3 !py-1">فتح القائمة ${utils.icon("arrow_forward")}</span></span></span></button>`;
  }

  function renderBlockedEmailsPage() {
    if (!store.isSystemAdmin()) return `<div class="card text-center py-8 text-mu">هذه الصفحة متاحة لمسؤولي النظام فقط.</div>`;
    if (!blockedRegistrationEmailsLoaded && !blockedRegistrationEmailsLoading && !blockedRegistrationEmailsError) loadBlockedRegistrationEmails();
    return `<div class="flex flex-wrap items-center justify-between gap-3 mb-3"><button type="button" class="btn2" onclick="App.setAdminTab('students')">${utils.icon("arrow_back")}<span>العودة إلى طلاب الدفعة</span></button><button type="button" class="btn2" onclick="App.retryBlockedRegistrationEmails()">${utils.icon("refresh")}<span>تحديث القائمة</span></button></div>${renderBlockedRegistrationEmails()}`;
  }

  function renderSpecializations() {
    const list = store.getState().specializations;
    const page = paginateAdminData(list, "specializations");

    return `
      <div class="grid md:grid-cols-[1fr_320px] gap-5">
        <div class="card admin-table-holder">
          <table class="admin-table admin-table--mobile-cards w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
            <th class="py-2">الاسم</th><th>الكود</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>
            ${page.items.map((sp) => `
              <tr class="border-b border-ov/60">
                <td data-label="الاسم" class="py-2 font-semibold">${e(sp.name)}</td>
                <td data-label="الكود" class="mono">${e(sp.code)}</td>
                <td data-label="الحالة">${sp.isActive === false ? `<span class="text-er">Inactive</span>` : `<span class="text-ok">Active</span>`}</td>
                <td data-label="إجراءات" class="py-2"><div class="admin-row-actions">
                  <button class="btn2 btn2--edit !px-2 !py-1" onclick="App.editSpecialization('${sp.id}')">تعديل</button>
                  <button class="btn2 btn2--danger !px-2 !py-1" onclick="App.confirmDelete('specialization','${sp.id}',this)">حذف</button>
                </div></td>
              </tr>`).join("")}
          </tbody></table>
          ${renderAdminDataPagination("specializations", page)}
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

  function subjectsResultsHtml() {
    const list = store.getState().subjects;
    const matchingSubjects = list.filter((subject) => !adminSubjectQuery || String(subject.name || "").toLocaleLowerCase().includes(adminSubjectQuery));
    const page = paginateAdminData(matchingSubjects, "subjects");

    return `
      <table class="admin-table admin-table--mobile-cards w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
        <th class="py-2">المادة</th><th>الكود</th><th>التخصص</th><th>السنة/الفصل</th><th>إجراءات</th></tr></thead><tbody>
        ${page.items.map((subject) => {
          const sp = store.getSpecializationById(subject.specializations?.[0]?.specializationId);
          return `
            <tr class="border-b border-ov/60 admin-subject-row" data-subject-name="${e(subject.name)}">
              <td data-label="المادة" class="py-2 font-semibold">${e(subject.name)}</td>
              <td data-label="الكود" class="mono">${e(subject.code)}</td>
              <td data-label="التخصص">${e(sp?.code || "—")}</td>
              <td data-label="السنة / الفصل">${e(store.subjectYear(subject))} / ${e(store.subjectTerm(subject))}</td>
              <td data-label="إجراءات" class="py-2"><div class="admin-row-actions">
                <button class="btn2 btn2--edit !px-2 !py-1" onclick="App.editSubject('${subject.id}')">تعديل</button>
                <button class="btn2 btn2--danger !px-2 !py-1" onclick="App.confirmDelete('subject','${subject.id}',this)">حذف</button>
              </div></td>
            </tr>`;
        }).join("")}
        <tr class="admin-table-empty-row"><td colspan="5"><p id="admin-subject-search-empty" class="text-center text-mu py-4" ${matchingSubjects.length ? "hidden" : ""}>لا توجد مادة بهذا الاسم.</p></td></tr>
      </tbody></table>
      ${renderAdminDataPagination("subjects", page)}
    `;
  }

  function renderSubjects() {
    const specializationOptions = ui.optionsHtml(
      [
        ["", "اختر التخصص"],
        ...store.getUniqueSpecializations().map((sp) => [sp.id, sp.name]),
      ],
      ""
    );

    return `
      <div class="grid md:grid-cols-[1fr_340px] gap-5">
        <div class="card admin-table-holder">
          <label class="grid gap-2 mb-3 text-sm font-semibold" for="admin-subject-name-search">
            البحث باسم المادة
            <input id="admin-subject-name-search" class="input" type="search" value="${e(adminSubjectQuery)}" placeholder="اكتب اسم المادة" oninput="App.filterAdminSubjectsByName(this.value)">
          </label>
          <div id="admin-subjects-results">${subjectsResultsHtml()}</div>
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
    const page = paginateAdminData(list, "resources");

    return `
      <div class="card admin-table-holder">
        <table class="admin-table admin-table--mobile-cards w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
          <th class="py-2">العنوان</th><th>المادة</th><th>النوع</th><th>المالك</th><th>الحجم</th><th>إجراءات</th></tr></thead><tbody>
          ${page.items.map((resource) => `
            <tr class="border-b border-ov/60">
              <td data-label="العنوان" class="py-2 font-semibold">${e(resource.title)}</td>
              <td data-label="المادة">${e(resource.subject?.name || store.getSubjectName(resource.subject?.id))}</td>
              <td data-label="النوع">${e(resource.category || "—")}</td>
              <td data-label="المالك">${resource.uploader?.id
                  ? `<a class="tag tag--uploader" href="#profile/${encodeURIComponent(resource.uploader.id)}">${e(resource.uploader.fullName || "—")} ${window.CourseHub.roleBadges.badge(resource.uploader)}</a>`
                : e(resource.uploader?.fullName || "—")}
                  ${resource.approvedBy?.id ? `<div class="mt-1"><a class="tag tag--blue" href="#profile/${encodeURIComponent(resource.approvedBy.id)}">وافق: ${e(resource.approvedBy.fullName || "الأدمن")} ${window.CourseHub.roleBadges.badge(resource.approvedBy)}</a></div>` : ""}</td>
              <td data-label="الحجم" class="mono">${utils.formatFileSize(resource.fileSize)}</td>
              <td data-label="إجراءات" class="py-2"><div class="admin-row-actions">
                <button class="btn2 !px-2 !py-1" onclick="App.openFile('${resource.id}')">فتح</button>
                <button class="btn2 btn2--edit !px-2 !py-1" onclick="App.editResourceMetadata('${resource.id}')">تعديل البيانات</button>
                ${store.isSystemAdmin() && !resource.externalUrl ? `<button class="btn2 ${resource.isWebOnly ? "btn2--success" : ""} !px-2 !py-1" onclick="App.setResourceWebOnly('${resource.id}',${!resource.isWebOnly},this)">${resource.isWebOnly ? "السماح بالتنزيل" : "منع التنزيل"}</button>` : ""}
                <button class="btn2 btn2--danger !px-2 !py-1" onclick="App.confirmDelete('resource','${resource.id}',this)">حذف</button>
              </div></td>
            </tr>${editingResourceId === String(resource.id) ? renderResourceEditor(resource) : ""}`).join("")}
        </tbody></table>
        ${renderAdminDataPagination("resources", page)}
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

  function studentsResultsHtml() {
    const rows = store.getState().adminStudents || [];
    const matchingRows = rows.filter((student) => !adminStudentQuery || String(student.studentCode || "").replace(/\s/g, "").includes(adminStudentQuery));
    const page = paginateAdminData(matchingRows, "students");

    return `
      <div class="admin-students-list" dir="rtl">
        <div class="admin-student-grid admin-students-header text-mu">
          <span>الطالب</span><span>الكود</span><span>سنة الالتحاق</span><span>المستوى</span>
          <span>التخصص</span><span>ملفات مرفوعة</span><span>الحساب</span><span>${store.isCohortAdmin() ? "إجراء" : "إجراءات"}</span>
        </div>
        ${page.items.map((student) => `
        <div class="admin-student-grid admin-student-row" data-student-code="${e(student.studentCode)}">
            <span class="student-name-cell" data-label="الطالب"><a class="text-p underline" href="#profile/${encodeURIComponent(student.id)}" title="${e(student.fullName)}">${e(student.fullName)} ${window.CourseHub.roleBadges.badge(student)}</a><small title="${e(student.email)}">${e(student.email)}</small></span>
            <span class="mono student-code-cell" data-label="الكود" dir="ltr">${e(student.studentCode)}</span>
            <span class="mono student-year-cell" data-label="سنة الالتحاق">${e(student.enrollmentYear)}</span>
            <span class="student-level-cell" data-label="المستوى">${student.suggestedLevel ? `Year ${e(student.suggestedLevel)}${student.isGraduated ? ` · خريج دفعة ${e(student.graduationYear || "—")}` : ""}` : "—"}</span>
            <span class="student-specialization-cell" data-label="التخصص">${e(student.specialization?.name || "—")}</span>
            <span class="mono student-files-cell" data-label="الملفات المرفوعة">${e(student.uploadedFileCount)}</span>
            <span class="student-status-cell ${student.isBanned ? "is-banned" : student.isActive ? "is-active" : "is-paused"}" data-label="الحساب">${student.isBanned ? "محظور" : student.isActive ? "نشط" : "موقوف"}</span>
            <span class="student-action-cell" data-label="إجراءات">
              ${store.isSystemAdmin() ? `<button type="button" class="btn2 admin-student-action-btn ${student.isBanned ? "btn2--success" : "btn2--danger"}" onclick="App.setManagedStudentBan('${e(student.id)}',${!student.isBanned},this)">${utils.icon(student.isBanned ? "lock_open" : "block")}<span>${student.isBanned ? "رفع الحظر" : student.hasKnownIp ? "حظر الحساب وIP" : "حظر الحساب"}</span></button>` : ""}
              <button type="button" class="btn2 admin-student-action-btn ${student.isActive ? "btn2--danger" : "btn2--success"}" onclick="App.setManagedStudentActive('${e(student.id)}',${!student.isActive},this)">${utils.icon(student.isActive ? "pause_circle" : "play_circle")}<span>${student.isActive ? "إيقاف" : "تفعيل"}</span></button>
              ${!store.isCohortAdmin() ? `<button type="button" class="btn2 btn2--edit admin-student-action-btn" onclick="App.promoteStudentToCohortAdmin('${e(student.studentCode)}',this)">${utils.icon("admin_panel_settings")}<span>ترقية</span></button>
              <button type="button" class="btn2 btn2--danger admin-student-action-btn" onclick="App.deleteManagedStudent('${e(student.id)}',this)">${utils.icon("delete_forever")}<span>حذف نهائي</span></button>` : ""}
            </span>
          </div>`).join("")}
        <p id="admin-student-search-empty" class="text-center text-mu py-5" ${matchingRows.length ? "hidden" : ""}>لا يوجد طالب بهذا الكود.</p>
      </div>
      ${renderAdminDataPagination("students", page)}
    `;
  }

  function renderStudents() {
    const rows = store.getState().adminStudents || [];
    const unverifiedSection = renderUnverifiedAccounts();
    const blockedEmailsSection = renderBlockedEmailsShortcut();
    const refreshButton = `<div class="flex justify-start mb-3"><button type="button" class="btn2" onclick="App.refreshManagedStudentLists(this)">${utils.icon("refresh")}<span>تحديث</span></button></div>`;
    if (studentsLoadError) {
      return `${refreshButton}${unverifiedSection}${blockedEmailsSection}<div class="card text-center py-8 text-er">${e(studentsLoadError)} <button class="btn2 mr-2" onclick="App.retryManagedStudents()">إعادة المحاولة</button></div>`;
    }
    if (!studentsLoaded) {
      loadManagedStudents();
      return `${refreshButton}${unverifiedSection}${blockedEmailsSection}<div class="card text-center py-8 text-mu">جارٍ تحميل طلاب الدفعة…</div>`;
    }
    if (!rows.length) return `${refreshButton}${unverifiedSection}${blockedEmailsSection}<div class="card text-center py-8 text-mu"><strong class="block text-2xl text-p mb-1">0</strong>إجمالي الطلاب المسجلين في هذه الدفعة</div>`;

    return `${refreshButton}${unverifiedSection}${blockedEmailsSection}
      <label class="card grid gap-2 mb-3 text-sm font-semibold" for="admin-student-code-search">
        <span class="flex items-center justify-between gap-3"><span>البحث بكود الطالب</span><span class="admin-student-total">إجمالي الطلاب المسجلين: <b>${utils.formatNumber(rows.length)}</b></span></span>
        <input id="admin-student-code-search" class="input" type="search" inputmode="numeric" dir="ltr" value="${e(adminStudentQuery)}" placeholder="اكتب الكود الجامعي" oninput="App.filterManagedStudentsByCode(this.value)">
      </label>
      <div id="admin-students-results" class="card admin-student-table-holder">${studentsResultsHtml()}</div>`;
  }

  function filterManagedStudentsByCode(value) {
    adminStudentQuery = String(value || "").replace(/\s/g, "");
    adminDataPages.students = 1;
    const results = document.getElementById("admin-students-results");
    if (results) results.innerHTML = studentsResultsHtml();
    const unverified = document.getElementById("admin-unverified-accounts");
    if (unverified) unverified.outerHTML = renderUnverifiedAccounts();
    const blockedEmails = document.getElementById("admin-blocked-registration-shortcut");
    if (blockedEmails) blockedEmails.outerHTML = renderBlockedEmailsShortcut();
  }

  function filterAdminSubjectsByName(value) {
    adminSubjectQuery = String(value || "").trim().toLocaleLowerCase();
    adminDataPages.subjects = 1;
    const results = document.getElementById("admin-subjects-results");
    if (results) results.innerHTML = subjectsResultsHtml();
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

  function cohortAdminsResultsHtml() {
    const matchingCohortAdmins = cohortAdmins.filter((admin) => !cohortAdminQuery || String(admin.studentCode || "").replace(/\s/g, "").includes(cohortAdminQuery));
    const cohortAdminPage = paginateAdminData(matchingCohortAdmins, "cohortAdmins");

    return `
      <div class="grid gap-2">
        ${cohortAdminPage.items.map((admin) => {
          const isSuperAdmin = admin.adminScope === "System";
          const isCurrentUser = String(admin.id) === String(store.getCurrentUser()?.id);
          return `
          <article class="cohort-admin-card cohort-admin-search-row" data-admin-code="${e(admin.studentCode || "")}">
            <div class="flex justify-between items-start gap-2"><a class="text-p underline" href="#profile/${encodeURIComponent(admin.id)}">${e(admin.fullName)} ${window.CourseHub.roleBadges.badge(admin)}</a><span class="tag">${isSuperAdmin ? "Super Admin" : "أدمن دفعة"}</span></div>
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
        ${cohortAdmins.length && !matchingCohortAdmins.length ? `<p id="cohort-admin-search-empty" class="text-center text-mu py-4">لا يوجد أدمن بهذا الكود.</p>` : ""}
      </div>
      ${renderAdminDataPagination("cohortAdmins", cohortAdminPage)}
    `;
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
            <input id="cohort-admin-code-search" class="input" type="search" inputmode="numeric" dir="ltr" value="${e(cohortAdminQuery)}" placeholder="اكتب الكود الجامعي" oninput="App.filterCohortAdminsByCode(this.value)">
          </label>` : ""}
          <div id="cohort-admins-results">${cohortAdminsResultsHtml()}</div>
        </section>

        ${store.isSystemAdmin() ? `<form class="card cohort-admin-form" onsubmit="App.submitCohortAdmin(event)" dir="rtl">
          <h2 class="font-bold mb-2">إنشاء حساب جديد</h2>
          <p class="text-xs text-mu mb-3">متاح للسوبر أدمن فقط. اختار نوع الحساب وهيتفعّل مباشرة بدون OTP.</p>
          <div class="grid gap-3">
            ${ui.field("نوع الحساب", `<select class="input" name="role" required onchange="App.syncAdminCreateAccountRole(this.form)"><option value="CohortAdmin" selected>أدمن دفعة</option><option value="Student">طالب</option></select>`)}
            ${ui.field("الاسم الكامل", `<input class="input" name="fullName" required minlength="3" maxlength="150">`)}
            ${ui.field("البريد الإلكتروني (Gmail)", `<input class="input" name="email" type="email" required maxlength="254" placeholder="name@gmail.com" dir="ltr" pattern="[A-Za-z0-9]+([.][A-Za-z0-9]+)*([+][A-Za-z0-9]+([._-][A-Za-z0-9]+)*)?@gmail[.]com" title="اكتب عنوان Gmail صحيحًا؛ بدون نقاط متكررة أو في بداية/نهاية الاسم">`)}
            ${ui.field("كلمة المرور المؤقتة", ui.passwordInput("password", { autocomplete: "new-password", minLength: 8, pattern: "[A-Za-z].*", title: "ابدأ كلمة المرور بحرف إنجليزي، ثم استخدم 8 أحرف على الأقل مع حرف كبير وصغير ورقم" }))}
            ${ui.field("الكود الجامعي", `<input class="input" name="studentCode" required pattern="[0-9]{8}" maxlength="8" inputmode="numeric" dir="ltr">`)}
            ${ui.field("سنة الالتحاق", `<input class="input" name="enrollmentYear" type="number" required min="2015" max="${thisYear}" oninput="App.syncAdminCreateAccountRole(this.form)">`)}
            ${ui.field("التخصص", `<select class="input" name="specializationId" required>${specializations}</select><p id="admin-create-spec-hint" class="text-[11px] text-mu mt-1" hidden>التخصص اختياري لطلاب السنة الأولى والثانية.</p>`)}
            <button class="btn justify-center" type="submit">إنشاء الحساب</button>
          </div>
        </form>` : ""}
      </div>`;
  }

  function renderCohortPeers() {
    if (!cohortAdminsLoaded && !cohortAdminsLoading && !cohortAdminsError) loadCohortAdmins();
    if (cohortAdminsLoading && !cohortAdminsLoaded)
      return `<div class="card text-center py-8 text-mu">جارٍ تحميل أدمنز دفعتك…</div>`;
    if (cohortAdminsError)
      return `<div class="card text-center py-8 text-er">${e(cohortAdminsError)} <button class="btn2 mr-2" onclick="App.reloadCohortAdmins()">إعادة المحاولة</button></div>`;
    const peers = cohortAdmins.filter((admin) => String(admin.id) !== String(store.getCurrentUser()?.id));
    const page = paginateAdminData(peers, "cohortPeers");
    if (!peers.length)
      return `<div class="card text-center py-8 text-mu">لا يوجد أدمنز آخرون مسجلون في دفعتك حاليًا.</div>`;

    return `<section class="card" dir="rtl">
      <div class="flex items-center justify-between gap-2 mb-4">
        <div><h2 class="font-bold">أدمنز دفعتك</h2><p class="text-xs text-mu mt-1">${peers.length} أدمن · نفس سنة الالتحاق</p></div>
        <button class="btn2 !px-2 !py-1" type="button" onclick="App.reloadCohortAdmins()">تحديث</button>
      </div>
      <div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        ${page.items.map((admin) => `<article class="cohort-admin-card">
            <div class="flex justify-between items-start gap-2"><a class="font-bold text-p hover:underline" href="#profile/${encodeURIComponent(admin.id)}">${e(admin.fullName)} ${window.CourseHub.roleBadges.badge(admin)}</a><span class="tag">أدمن دفعة</span></div>
          <div class="text-xs text-mu mt-2" dir="ltr">${e(admin.email)}</div>
          <div class="cohort-admin-meta mt-3">
            <span>الكود: <b dir="ltr">${e(admin.studentCode || "—")}</b></span>
            <span>التخصص: <b>${e(admin.specialization?.name || "—")}</b></span>
            <span>سنة الالتحاق: <b>${e(admin.enrollmentYear || "—")}</b></span>
          </div>
        </article>`).join("")}
      </div>
      ${renderAdminDataPagination("cohortPeers", page)}
    </section>`;
  }

  function toggleReleaseTargetEmail(select) {
    const wrap = document.getElementById("release-target-email-wrap");
    const input = document.getElementById("release-target-email");
    const show = select?.value === "specific";
    if (wrap) wrap.hidden = !show;
    if (input) input.required = show;
  }

  function renderReleaseAnnouncement() {
    return `<section class="card grid gap-3" dir="rtl">
      <div><h2 class="text-xl font-bold">إشعار إصدار جديد</h2><p class="text-sm text-mu mt-1">اختار طريقة الإرسال والمستلمين، واكتب ملخص الإشعار.</p></div>
      <form class="grid gap-3" onsubmit="App.broadcastReleaseAnnouncement(event)">
        <label>طريقة الإرسال<select class="input" name="delivery" required><option value="notification">إشعار داخل الموقع</option><option value="email">إشعار بالبريد الإلكتروني</option><option value="both">إشعار داخل الموقع والبريد معًا</option></select><small class="text-mu">البريد يُرسل للحسابات النشطة التي أكدت عنوانها.</small></label>
        <label>المستلمين<select class="input" name="audience" required onchange="App.toggleReleaseTargetEmail(this)"><option value="students">الطلاب</option><option value="admins">الأدمنز</option><option value="all">الجميع: الطلاب والأدمنز</option><option value="specific">حساب معيّن (Gmail)</option></select></label>
        <label id="release-target-email-wrap" hidden>بريد الحساب المستهدف (Gmail)<input id="release-target-email" class="input" name="targetEmail" type="email" maxlength="254" dir="ltr" placeholder="name@gmail.com"></label>
        <label>عنوان الإشعار<input class="input" name="title" required maxlength="150" placeholder="نزل تحديث جديد لـ CourseHub"></label>
        <label>الجديد في الإصدار<textarea class="input" name="message" required maxlength="500" rows="6" placeholder="اكتب كل نقطة في سطر لوحدها، وابدأها بـ - أو •. مثال:\n- ملاحظاتك بتتحفظ على جهازك\n- تقدر تستخدمها من غير إنترنت"></textarea><small class="text-mu">ابدأ كل نقطة بـ - أو • عشان تظهر مرتبة تحت بعض في الإشعار.</small></label>
        <label>رابط داخلي اختياري<input class="input" name="link" maxlength="300" placeholder="#home"></label>
        <div><button class="btn" type="submit">${utils.icon("notifications_active")} إرسال الإشعار</button></div>
      </form>
    </section>`;
  }

  async function broadcastReleaseAnnouncement(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const isSpecific = values.audience === "specific";
    const targetEmail = isSpecific ? String(values.targetEmail || "").trim().toLowerCase() : null;
    if (isSpecific && !targetEmail) {
      utils.toast("اكتب إيميل الحساب المستهدف الأول.", "err");
      return;
    }
    const audienceName = isSpecific ? targetEmail : values.audience === "admins" ? "الأدمنز" : values.audience === "all" ? "الطلاب والأدمنز" : "الطلاب";
    const deliveryName = values.delivery === "email" ? "بريد إلكتروني" : values.delivery === "both" ? "إشعار داخل الموقع وبريد إلكتروني" : "إشعار داخل الموقع";
    const confirmMsg = isSpecific
      ? `هيتم إرسال ${deliveryName} إلى الحساب ${targetEmail}. متأكد؟`
      : `هيتم إرسال ${deliveryName} لكل ${audienceName} النشطين. متأكد إن النص جاهز للإرسال؟`;
    if (!await utils.confirm(confirmMsg, {
      title: isSpecific ? "إرسال إشعار لحساب معيّن" : "إرسال إشعار إصدار", confirmText: "تأكيد الإرسال",
    })) return;
    const button = form.querySelector('button[type="submit"]');
    utils.setLoading(button, true, "جارٍ الإرسال...");
    try {
      const result = await api.broadcastReleaseNotification({
        delivery: values.delivery,
        audience: values.audience,
        targetEmail,
        title: String(values.title || "").trim(),
        message: String(values.message || "").trim(),
        link: String(values.link || "").trim() || null,
      });
      const message = isSpecific
        ? (values.delivery === "email"
          ? `تم تجهيز الإيميل للإرسال إلى ${result.recipientName || targetEmail}.`
          : values.delivery === "both"
            ? `تم إرسال الإشعار وتجهيز الإيميل إلى ${result.recipientName || targetEmail}.`
            : `وصل الإشعار إلى ${result.recipientName || targetEmail}.`)
        : (values.delivery === "email"
          ? `تم تجهيز البريد الإلكتروني للإرسال إلى ${result.emailQueuedCount} من ${audienceName}.`
          : values.delivery === "both"
            ? `تم نشر الإشعار إلى ${result.recipientCount} من ${audienceName} وتجهيز ${result.emailQueuedCount} بريدًا للإرسال.`
            : `وصل الإشعار إلى ${result.recipientCount} ${audienceName}.`);
      utils.toast(message, "ok");
      form.reset();
      toggleReleaseTargetEmail(form.elements.audience);
    } catch (error) {
      utils.toast(error.message || "تعذر إرسال الإشعار.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  function filterCohortAdminsByCode(value) {
    cohortAdminQuery = String(value || "").replace(/\s/g, "");
    adminDataPages.cohortAdmins = 1;
    const results = document.getElementById("cohort-admins-results");
    if (results) results.innerHTML = cohortAdminsResultsHtml();
  }

  function changeAttemptLabel(num) {
    const n = Math.max(1, Number(num) || 1);
    if (n === 1) return "أول مرة يغيّر بياناته (رقم 1)";
    if (n === 2) return "تاني مرة يغيّر بياناته (رقم 2)";
    if (n === 3) return "تالت مرة يغيّر بياناته (رقم 3)";
    return `المرة رقم ${n}`;
  }

  function renderProfileChanges() {
    queueMicrotask(() => {
      const host = document.getElementById("admin-profile-changes");
      if (host) loadProfileChanges(host, 1, "Pending");
    });
    return `<section id="admin-profile-changes" class="card grid gap-3" dir="rtl">جارٍ تحميل طلبات تعديل البيانات...</section>`;
  }

  async function loadProfileChanges(host, page = 1, status = "Pending") {
    const views = { Pending: "مستنية الموافقة", Approved: "تمت الموافقة عليها", Rejected: "المرفوضة" };
    const statusLabels = { Pending: "مستني المراجعة", Approved: "مقبول", Rejected: "مرفوض" };
    try {
      const data = await api.request(`/api/profile-changes?page=${page}&pageSize=10&status=${encodeURIComponent(status)}`);
      if (!host.isConnected) return;
      const rows = data?.items || [];
      host.innerHTML = `
        <h2 class="text-xl font-bold">طلبات تعديل البيانات</h2>
        <p class="text-mu">راجع طلبات تغيير الاسم أو الكود أو التخصص وشوف دي المرة رقم كام لكل طالب.</p>
        <nav class="flex flex-wrap gap-2" aria-label="حالة الطلبات">
          ${Object.entries(views).map(([key, label]) => `<button type="button" class="btn2 ${status === key ? "!bg-p !text-white" : ""}" data-pc-status="${key}">${label}${status === key ? ` (${data.totalCount || 0})` : ""}</button>`).join("")}
        </nav>
        ${rows.length ? rows.map((r) => {
          const diffs = [];
          if (r.requestedFullName) diffs.push(`<li><b>الاسم:</b> ${e(r.previousFullName)} ← <b>${e(r.requestedFullName)}</b></li>`);
          if (r.requestedStudentCode) diffs.push(`<li><b>الكود:</b> <span dir="ltr">${e(r.previousStudentCode || "—")}</span> ← <b dir="ltr">${e(r.requestedStudentCode)}</b></li>`);
          if (r.requestedSpecializationId) diffs.push(`<li><b>التخصص:</b> ${e(r.previousSpecializationName || "—")} ← <b>${e(r.requestedSpecializationName || "—")}</b></li>`);
          return `<article class="feedback-entry grid gap-2">
            <div class="flex flex-wrap justify-between items-center gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <a class="font-bold text-p underline" href="#profile/${encodeURIComponent(r.userId)}">${e(r.previousFullName)}</a>
                <span class="tag">${e(changeAttemptLabel(r.changeNumber))}</span>
              </div>
              <span class="tag">${e(statusLabels[r.status] || r.status)}</span>
            </div>
            <p class="text-xs text-mu" dir="ltr">${e(r.userEmail)} · <span dir="rtl">${e(utils.formatDate(r.createdAtUtc))} · تغييرات سابقة مقبولة: ${r.approvedChangesCount}</span></p>
            <ul class="text-sm list-disc pr-5 grid gap-1">${diffs.join("")}</ul>
            ${r.reviewedByName ? `<p class="text-xs text-mu">${r.status === "Approved" ? "وافق عليه" : "راجعه"}: <b>${e(r.reviewedByName)}</b></p>` : ""}
            ${r.rejectionReason ? `<p class="text-sm text-er"><b>سبب الرفض:</b> ${e(r.rejectionReason)}</p>` : ""}
            ${r.status === "Pending" ? `<div class="flex flex-wrap gap-2">
              <button type="button" class="btn" data-pc-review="${r.id}" data-pc-approve="true">موافقة</button>
              <button type="button" class="btn2 btn2--danger" data-pc-review="${r.id}" data-pc-approve="false">رفض بسبب</button>
            </div>` : ""}
          </article>`;
        }).join("") : `<p class="text-mu">مفيش طلبات تعديل بيانات في القسم ده دلوقتي.</p>`}
        ${(data?.totalPages || 0) > 1 ? `<div class="flex justify-center gap-2">
          <button type="button" class="btn2" data-pc-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>السابق</button>
          <span>صفحة ${page} من ${data.totalPages}</span>
          <button type="button" class="btn2" data-pc-page="${page + 1}" ${page >= data.totalPages ? "disabled" : ""}>التالي</button>
        </div>` : ""}`;
      host.querySelectorAll("[data-pc-status]").forEach((b) => b.onclick = () => loadProfileChanges(host, 1, b.dataset.pcStatus));
      host.querySelectorAll("[data-pc-page]").forEach((b) => b.onclick = () => loadProfileChanges(host, Number(b.dataset.pcPage), status));
      host.querySelectorAll("[data-pc-review]").forEach((b) => b.onclick = async () => {
        const approve = b.dataset.pcApprove === "true";
        let reason = null;
        if (approve) {
          if (!await utils.confirm("متأكد إنك عايز توافق على تعديل البيانات؟", { title: "موافقة على تعديل البيانات" })) return;
        } else {
          reason = await utils.prompt("اكتب سبب الرفض عشان الطالب يشوفه.", {
            title: "سبب رفض تعديل البيانات", placeholder: "اكتب سببًا واضحًا", multiline: true,
            required: true, confirmText: "رفض الطلب", danger: true,
          });
          if (!reason?.trim()) return;
          reason = reason.trim().slice(0, 1000);
        }
        b.disabled = true;
        try {
          await api.request(`/api/profile-changes/${b.dataset.pcReview}/review`, { method: "PUT", body: { approve, reason } });
          utils.toast(approve ? "تمت الموافقة وتحديث بيانات الطالب." : "تم رفض طلب تعديل البيانات.", "ok");
          await loadProfileChanges(host, 1, status);
        } catch (error) {
          utils.toast(error?.message || "تعذر مراجعة الطلب.", "err");
          b.disabled = false;
        }
      });
    } catch (error) {
      if (host.isConnected) host.textContent = error?.message || "تعذر تحميل طلبات تعديل البيانات.";
    }
  }

  function getAllowedAdminTabKeys() {
    const cohortAdmin = store.isCohortAdmin();
    const systemAdmin = store.isSystemAdmin();
    return cohortAdmin
      ? ["res", "students", "cohortPeers", "reports", "changes", "profileChanges"]
      : ["res", "sub", "spec", "students", "cohortAdmin", "reports", "changes", "profileChanges", ...(systemAdmin ? ["fileTypes", "blockedEmails", "audit", "analytics", "release"] : [])];
  }

  function render() {
    if (!store.isAdmin()) {
      return `<div class="card text-center py-12 text-mu">هذه الصفحة متاحة للمسؤولين فقط.</div>`;
    }

    const allowedTabs = getAllowedAdminTabKeys();
    let tab = store.adminTab.get();
    if (!allowedTabs.includes(tab)) {
      tab = "res";
      store.adminTab.set(tab);
    }
    if (tab === "students") {
      loadManagedStudents();
      if (store.isSystemAdmin()) {
        loadUnverifiedAccounts();
      }
    }
    if (tab === "blockedEmails") loadBlockedRegistrationEmails();
    if (tab === "cohortPeers") loadCohortAdmins();
    if (tab === "fileTypes") loadFileTypes();
    const state = store.getState();
    const adminTabs = [
      { key: "res", label: "الملفات", count: getManagedResources().length, icon: "folder_open" },
      { key: "changes", label: "طلبات الملفات", icon: "edit_note" },
      { key: "profileChanges", label: "طلبات تعديل البيانات", icon: "manage_accounts" },
      { key: "reports", label: "بلاغات الملفات", icon: "report" },
      { key: "students", label: "طلاب الدفعة", icon: "groups" },
      { key: "blockedEmails", label: "إيميلات محظورة", count: blockedRegistrationEmailsLoaded ? blockedRegistrationEmails.length : undefined, icon: "block" },
      { key: "cohortPeers", label: "أدمنز دفعتي", icon: "admin_panel_settings" },
      { key: "sub", label: "المواد", count: state.subjects.length, icon: "menu_book" },
      { key: "spec", label: "التخصصات", count: state.specializations.length, icon: "school" },
      { key: "fileTypes", label: "أنواع الملفات", count: fileTypesLoaded ? fileTypesList.length : undefined, icon: "category" },
      { key: "cohortAdmin", label: "أدمنز الدفعات", icon: "manage_accounts" },
      { key: "audit", label: "سجل التغييرات", icon: "history" },
      { key: "analytics", label: "إحصائيات الموقع", icon: "monitoring" },
      { key: "release", label: "إشعار إصدار", icon: "campaign" },
    ].filter((item) => allowedTabs.includes(item.key));
    return `
      <div class="admin-layout">
        <aside class="admin-sidebar" aria-label="التنقل في لوحة الأدمن">
          <div class="admin-sidebar__panel">
            <div class="admin-sidebar__heading">أقسام لوحة الأدمن</div>
            <nav class="admin-tabs" aria-label="أقسام لوحة الأدمن">
              ${adminTabs.map((item) => `<button type="button" aria-current="${tab === item.key ? "page" : "false"}" class="admin-tab ${tab === item.key ? "admin-tab--active" : ""}" onclick="App.setAdminTab('${item.key}')"><span class="admin-tab__icon">${utils.icon(item.icon)}</span><span class="admin-tab__label">${item.label}</span>${item.count !== undefined ? `<span class="admin-tab__count">${item.count}</span>` : ""}</button>`).join("")}
            </nav>
          </div>
        </aside>
        <section class="admin-content">
          <h1 class="text-2xl font-extrabold mb-4">لوحة الأدمن</h1>
          <label class="admin-mobile-nav">
            <span class="admin-mobile-nav__label">قسم لوحة الأدمن</span>
            <span class="admin-mobile-nav__control"><select class="input" aria-label="اختيار قسم لوحة الأدمن" onchange="App.setAdminTab(this.value)">${adminTabs.map((item) => `<option value="${item.key}" data-icon="${item.icon}" ${tab === item.key ? "selected" : ""}>${item.label}</option>`).join("")}</select></span>
          </label>
          ${tab === "changes" ? window.CourseHub.changes.renderAdmin() : tab === "profileChanges" ? renderProfileChanges() : tab === "reports" ? window.CourseHub.reports.renderAdmin() : tab === "analytics" ? renderAnalytics() : tab === "audit" ? renderAuditLogs() : tab === "release" ? renderReleaseAnnouncement() : tab === "blockedEmails" ? renderBlockedEmailsPage() : tab === "students" ? renderStudents() : tab === "cohortPeers" ? renderCohortPeers() : tab === "cohortAdmin" ? renderCohortAdminForm() : tab === "fileTypes" ? renderFileTypes() : tab === "spec" ? renderSpecializations() : tab === "sub" ? renderSubjects() : renderResources()}
        </section>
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
    const registrationNote = student.isBanned
      ? "البريد سيظل محظورًا ولن يستطيع التسجيل به مرة أخرى."
      : "يمكن استخدام البريد والكود الجامعي مرة أخرى للتسجيل.";
    if (!await utils.confirm(`حذف حساب ${student.fullName} نهائيًا؟ سيتم حذف الحساب وملفاته المرفوعة (${count}). ${registrationNote}`, {
      title: "حذف حساب الطالب", danger: true, confirmText: "حذف الحساب نهائيًا",
    })) return;
    utils.setLoading(button, true, "جارٍ الحذف...");
    try {
      await api.deleteStudentAccount(id);
      store.patchState({ adminStudents: (store.getState().adminStudents || []).filter((item) => String(item.id) !== String(id)) });
      if (store.isSystemAdmin()) await loadBlockedRegistrationEmails(true);
      utils.refresh();
      utils.toast(student.isBanned
        ? "تم حذف الحساب وملفاته، وبقي البريد محظورًا"
        : "تم حذف الحساب وملفاته ويمكن استخدام البريد والكود الجامعي للتسجيل من جديد", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر حذف حساب الطالب", "err");
      utils.setLoading(button, false);
    }
  }

  async function verifyUnverifiedAccount(id, button) {
    if (!store.isSystemAdmin()) return;
    const account = unverifiedAccounts.find((item) => String(item.id) === String(id));
    if (!account || !await utils.confirm(`تأكيد البريد للحساب ${account.email} والسماح له بتسجيل الدخول؟`, {
      title: "تأكيد حساب الطالب", confirmText: "تأكيد الحساب",
    })) return;
    utils.setLoading(button, true, "جارٍ التأكيد...");
    try {
      await api.verifyUnverifiedAccount(id);
      unverifiedAccounts = unverifiedAccounts.filter((item) => String(item.id) !== String(id));
      unverifiedAccountsLoaded = true;
      studentsLoaded = false;
      await loadManagedStudents();
      utils.toast("تم تأكيد الحساب ويمكنه تسجيل الدخول الآن", "ok");
      utils.refresh();
    } catch (error) {
      utils.toast(error.message || "تعذر تأكيد الحساب", "err");
      utils.setLoading(button, false);
    }
  }

  async function deleteUnverifiedAccount(id, button) {
    if (!store.isSystemAdmin()) return;
    const account = unverifiedAccounts.find((item) => String(item.id) === String(id));
    const registrationNote = account?.isBanned
      ? "الحساب محظور وسيظل البريد ممنوعًا من التسجيل."
      : "بعد الحذف يمكن إعادة التسجيل بنفس البريد.";
    if (!account || !await utils.confirm(`حذف الحساب غير المؤكد ${account.email}؟ ${registrationNote}`, {
      title: "حذف حساب غير مؤكد", danger: true, confirmText: "حذف الحساب",
    })) return;
    utils.setLoading(button, true, "جارٍ الحذف...");
    try {
      await api.deleteUnverifiedAccount(id);
      unverifiedAccounts = unverifiedAccounts.filter((item) => String(item.id) !== String(id));
      await loadBlockedRegistrationEmails(true);
      utils.refresh();
      utils.toast(account.isBanned
        ? "تم حذف الحساب وبقي البريد محظورًا"
        : "تم حذف الحساب ويمكن إعادة التسجيل بنفس البريد", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر حذف الحساب", "err");
      utils.setLoading(button, false);
    }
  }

  function retryUnverifiedAccounts() {
    unverifiedAccountsLoaded = false;
    unverifiedAccountsError = "";
    loadUnverifiedAccounts(true);
  }

  function retryBlockedRegistrationEmails() {
    blockedRegistrationEmailsLoaded = false;
    blockedRegistrationEmailsError = "";
    loadBlockedRegistrationEmails(true);
  }

  async function releaseBlockedRegistrationEmail(email, button) {
    if (!store.isSystemAdmin()) return;
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail || !await utils.confirm(`السماح للبريد ${normalizedEmail} بالتسجيل من جديد؟`, {
      title: "السماح بالتسجيل", confirmText: "السماح بالتسجيل",
    })) return;
    utils.setLoading(button, true, "جارٍ السماح...");
    try {
      await api.releaseBlockedRegistrationEmail(normalizedEmail);
      blockedRegistrationEmails = blockedRegistrationEmails.filter((item) => item.email.toLowerCase() !== normalizedEmail);
      utils.refresh();
      utils.toast("تم رفع حظر التسجيل عن البريد. يقدر صاحبه يسجل من جديد بالـOTP.", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر رفع حظر التسجيل عن البريد", "err");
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
      if (!isBanned) await loadBlockedRegistrationEmails(true);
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

  async function setResourceWebOnly(id, isWebOnly, button) {
    if (!store.isSystemAdmin()) return;
    const message = isWebOnly
      ? "هيبقى الملف متاح للمعاينة داخل الموقع فقط، وهتتقفل أزرار التنزيل والحفظ أوفلاين. ده لا يمنع تصوير الشاشة بأدوات الجهاز. تفعيل الخاصية؟"
      : "السماح بتنزيل الملف وحفظه أوفلاين مرة أخرى؟";
    if (!await utils.confirm(message, { title: isWebOnly ? "تفعيل العرض الحصري" : "السماح بالتنزيل", confirmText: isWebOnly ? "تفعيل" : "السماح" })) return;
    utils.setLoading(button, true, "جارٍ الحفظ...");
    try {
      const updated = await api.setResourceWebOnly(id, isWebOnly);
      const resources = (store.getState().resources || []).map((resource) => String(resource.id) === String(id)
        ? { ...resource, isWebOnly: Boolean(updated?.isWebOnly ?? isWebOnly) }
        : resource);
      store.patchState({ resources });
      utils.refresh();
      utils.toast(isWebOnly ? "الملف متاح للمعاينة داخل الموقع فقط" : "تم السماح بتنزيل الملف", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر تحديث إعداد تنزيل الملف", "err");
      utils.setLoading(button, false);
    }
  }

  async function submitResourceMetadata(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    const replacementFile = formData.get("replacementFile");
    const hasReplacement = replacementFile instanceof File && replacementFile.size > 0;
    const values = Object.fromEntries(formData);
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
      if (hasReplacement) {
        if (replacementFile.size > config.MAX_FILE_SIZE) {
          throw new Error("حجم الملف الجديد أكبر من 3 ميجابايت.");
        }
        await api.replaceResourceFile(values.id, replacementFile);
      }
      editingResourceId = null;
      await data.loadAllData();
      utils.refresh();
      utils.toast(hasReplacement ? "تم تحديث بيانات الملف واستبداله" : "تم تحديث بيانات الملف", "ok");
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
      ${!resource.externalUrl ? `<div class="md:col-span-2">${ui.field("استبدال الملف (اختياري)", `<input class="input" type="file" name="replacementFile" accept=".pdf,.html,.htm,.jpg,.jpeg,.png,.webp">`)}<p class="text-xs text-mu mt-1">لو اخترت ملف جديد هيتم استبدال الملف الحالي فورًا.</p></div>` : ""}
      <div class="md:col-span-2 flex gap-2"><button class="btn2 btn2--success" type="submit">حفظ التعديلات</button><button class="btn2" type="button" onclick="App.cancelResourceMetadataEdit()">إلغاء</button></div>
    </form></td></tr>`;
  }

  function syncAdminCreateAccountRole(form) {
    if (!form) return;
    const role = form.elements.role?.value || "CohortAdmin";
    const year = Number(form.elements.enrollmentYear?.value || 0);
    const now = new Date();
    const academicYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
    const level = year ? Math.min(4, Math.max(1, academicYear - year + 1)) : 0;
    const specSelect = form.elements.specializationId;
    const hint = form.querySelector("#admin-create-spec-hint");
    const optionalSpec = role === "Student" && level > 0 && level <= 2;
    if (specSelect) specSelect.required = !optionalSpec;
    if (hint) hint.hidden = !optionalSpec;
  }

  async function submitCohortAdmin(event) {
    event.preventDefault();
    if (!store.isSystemAdmin()) return;
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form));
    const role = String(values.role || "CohortAdmin");
    const payload = {
      fullName: String(values.fullName || "").trim(),
      email: String(values.email || "").trim(),
      password: String(values.password || ""),
      studentCode: String(values.studentCode || "").trim(),
      enrollmentYear: Number(values.enrollmentYear),
      specializationId: values.specializationId ? Number(values.specializationId) : null,
    };
    utils.setLoading(button, true, "جارٍ الإنشاء...");
    try {
      if (role === "Student") {
        await api.createVerifiedStudent(payload);
        form.reset();
        syncAdminCreateAccountRole(form);
        studentsLoaded = false;
        await loadManagedStudents(true);
        utils.toast("تم إنشاء حساب الطالب وتأكيده مباشرة.", "ok");
      } else {
        await api.createCohortAdmin(payload);
        form.reset();
        syncAdminCreateAccountRole(form);
        cohortAdminsLoaded = false;
        await loadCohortAdmins(true);
        utils.toast("تم إنشاء أدمن الدفعة وتأكيده مباشرة.", "ok");
      }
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

  let fileTypesList = [];
  let fileTypesLoaded = false;
  let fileTypesLoading = false;
  let fileTypesError = "";

  async function loadFileTypes(force = false) {
    if (!store.isSystemAdmin() || fileTypesLoading || (!force && (fileTypesLoaded || fileTypesError))) return;
    fileTypesLoading = true;
    fileTypesError = "";
    try {
      const rows = await api.listFileTypes();
      fileTypesList = Array.isArray(rows) ? rows : [];
      fileTypesLoaded = true;
    } catch (error) {
      fileTypesError = error?.message || "تعذر تحميل أنواع الملفات.";
    } finally {
      fileTypesLoading = false;
      if (store.adminTab.get() === "fileTypes") utils.refresh();
    }
  }

  function renderFileTypes() {
    if (!store.isSystemAdmin()) return `<div class="card text-center py-8 text-mu">هذا القسم متاح للسوبر أدمن فقط.</div>`;
    return `
      <div class="grid gap-4">
        <form class="card grid gap-3" onsubmit="App.submitFileType(event)">
          <h2 id="file-type-form-title" class="text-lg font-bold">إضافة نوع ملف جديد</h2>
          <input type="hidden" name="id" value="">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label>الكود (إنجليزي) <input class="input" name="code" required pattern="^[A-Za-z][A-Za-z0-9]{1,29}$" placeholder="مثال: RevisionSheet"></label>
            <label>الاسم المعروض <input class="input" name="label" required minlength="2" maxlength="80" placeholder="مثال: شيت مراجعة"></label>
            <label>الترتيب <input class="input" type="number" name="sortOrder" value="120" min="0" max="10000"></label>
          </div>
          <div class="flex flex-wrap gap-4">
            <label class="flex items-center gap-2"><input type="checkbox" name="isActive" checked> ظاهر في القوائم</label>
            <label class="flex items-center gap-2"><input type="checkbox" name="isAdminOnly"> للسوبر أدمن فقط عند الرفع</label>
          </div>
          <div class="flex gap-2">
            <button type="submit" class="btn">حفظ النوع</button>
            <button type="button" class="btn2" hidden onclick="App.cancelFileTypeEdit()">إلغاء التعديل</button>
          </div>
        </form>
        <section class="card grid gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-lg font-bold">أنواع الملفات الحالية (${fileTypesList.length})</h2>
            <button type="button" class="btn2" onclick="App.reloadFileTypes()">تحديث</button>
          </div>
          ${fileTypesError ? `<p class="text-red-500">${e(fileTypesError)}</p>` : ""}
          ${fileTypesLoading && !fileTypesLoaded ? `<p class="text-mu">جارٍ تحميل الأنواع...</p>` : ""}
          <div class="grid gap-2">
            ${fileTypesList.map((ft) => `
              <div class="flex flex-wrap items-center justify-between gap-2 border border-br rounded-xl p-3">
                <div>
                  <strong>${e(ft.label)}</strong> <span class="mono text-mu">(${e(ft.code)})</span>
                  <div class="text-xs text-mu mt-1">ترتيب: ${e(ft.sortOrder)} · ${ft.isActive ? "ظاهر" : "مخفي"}${ft.isBuiltIn ? " · أساسي" : ""}${ft.isAdminOnly ? " · سوبر أدمن فقط" : ""}</div>
                </div>
                <div class="flex gap-2">
                  <button type="button" class="btn2" onclick="App.editFileType(${ft.id})">تعديل</button>
                  ${!ft.isBuiltIn ? `<button type="button" class="btn2 btn2--danger" onclick="App.deleteFileType(${ft.id}, this)">حذف</button>` : ""}
                </div>
              </div>`).join("")}
          </div>
        </section>
      </div>`;
  }

  async function submitFileType(event) {
    event.preventDefault();
    const form = event.target;
    const id = form.elements.id.value.trim();
    const payload = {
      code: form.elements.code.value.trim(),
      label: form.elements.label.value.trim(),
      sortOrder: Number(form.elements.sortOrder.value || 0),
      isActive: Boolean(form.elements.isActive.checked),
      isAdminOnly: Boolean(form.elements.isAdminOnly.checked),
    };
    const btn = form.querySelector('button[type="submit"]');
    utils.setLoading(btn, true, "جارٍ الحفظ...");
    try {
      if (id) await api.updateFileType(id, payload);
      else await api.createFileType(payload);
      utils.toast(id ? "تم تعديل نوع الملف" : "تمت إضافة نوع الملف", "ok");
      cancelFileTypeEdit();
      await loadFileTypes(true);
    } catch (error) {
      utils.toast(error?.message || "تعذر حفظ نوع الملف", "err");
    } finally {
      utils.setLoading(btn, false);
    }
  }

  function editFileType(id) {
    const item = fileTypesList.find((ft) => ft.id === Number(id));
    const form = document.querySelector("#app form[onsubmit='App.submitFileType(event)']");
    if (!item || !form) return;
    form.elements.id.value = String(item.id);
    form.elements.code.value = item.code;
    form.elements.code.disabled = true;
    form.elements.label.value = item.label;
    form.elements.sortOrder.value = String(item.sortOrder);
    form.elements.isActive.checked = Boolean(item.isActive);
    form.elements.isAdminOnly.checked = Boolean(item.isAdminOnly);
    const title = document.getElementById("file-type-form-title");
    if (title) title.textContent = `تعديل نوع الملف: ${item.label}`;
    const cancelBtn = form.querySelector('button[type="button"]');
    if (cancelBtn) cancelBtn.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelFileTypeEdit() {
    const form = document.querySelector("#app form[onsubmit='App.submitFileType(event)']");
    if (!form) return;
    form.reset();
    form.elements.id.value = "";
    form.elements.code.disabled = false;
    const title = document.getElementById("file-type-form-title");
    if (title) title.textContent = "إضافة نوع ملف جديد";
    const cancelBtn = form.querySelector('button[type="button"]');
    if (cancelBtn) cancelBtn.hidden = true;
  }

  async function deleteFileType(id, button) {
    if (!await utils.confirm("هل تريد حذف هذا النوع؟", { title: "حذف نوع ملف", danger: true, confirmText: "حذف" })) return;
    utils.setLoading(button, true, "جارٍ الحذف...");
    try {
      await api.deleteFileType(id);
      utils.toast("تم حذف نوع الملف", "ok");
      await loadFileTypes(true);
    } catch (error) {
      utils.toast(error?.message || "تعذر حذف نوع الملف", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  function reloadFileTypes() {
    loadFileTypes(true);
  }

  return {
    render,
    actions: {
      submitFileType,
      editFileType,
      cancelFileTypeEdit,
      deleteFileType,
      reloadFileTypes,
      setAdminTab,
      setAdminDataPage,
      broadcastReleaseAnnouncement,
      toggleReleaseTargetEmail,
      loadAuditLogs,
      reloadAnalytics,
      searchAuditLogs,
      resetAuditLogFilters,
      confirmDelete,
      submitSpecialization,
      editSpecialization,
      cancelSpecializationEdit,
      submitSubject,
      editSubject,
      cancelSubjectEdit,
      setManagedStudentActive,
      setManagedStudentBan,
      setResourceWebOnly,
      deleteManagedStudent,
      verifyUnverifiedAccount,
      deleteUnverifiedAccount,
      retryUnverifiedAccounts,
      retryBlockedRegistrationEmails,
      releaseBlockedRegistrationEmail,
      editResourceMetadata,
      submitResourceMetadata,
      cancelResourceMetadataEdit,
      filterManagedStudentsByCode,
      filterAdminSubjectsByName,
      promoteStudentToCohortAdmin,
      syncAdminCreateAccountRole,
      submitCohortAdmin,
      reloadCohortAdmins,
      filterCohortAdminsByCode,
      demoteCohortAdmin,
      promoteCohortAdminToSystemAdmin,
      demoteSystemAdminToCohortAdmin,
      retryManagedStudents,
      refreshManagedStudentLists,
    },
  };
})();
