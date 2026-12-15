/**
 * Feature: Admin — Flat-Tab Management Console (Pure Arabic QADS)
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

  function renderSpecializations() {
    const list = store.getState().specializations;

    return `
      <div class="q-admin-split">
        <div class="q-table-wrap">
          <table class="q-table">
            <thead>
              <tr>
                <th>التخصص</th>
                <th>الرمز</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map(
                  (sp) => `
                    <tr>
                      <td style="font-weight: 500;">${e(sp.name)}</td>
                      <td><span class="academic-code">${e(sp.code)}</span></td>
                      <td>${
                        sp.isActive === false
                          ? `<span class="q-chip q-chip--err">غير نشط</span>`
                          : `<span class="q-chip q-chip--verified">نشط</span>`
                      }</td>
                      <td>
                        <div class="q-table__actions">
                          <button type="button" class="q-btn q-btn--secondary q-btn--sm" onclick="App.editSpecialization('${e(sp.id)}')">تعديل</button>
                          <button type="button" class="q-btn q-btn--danger q-btn--sm" onclick="App.confirmDelete('specialization','${e(sp.id)}',this)">حذف</button>
                        </div>
                      </td>
                    </tr>
                  `
                )
                .join("")}
            </tbody>
          </table>
        </div>

        <form class="q-panel q-form-grid" onsubmit="App.submitSpecialization(event)">
          <h2 class="q-section-head__title" id="spec-form-title">إضافة تخصص</h2>
          <input type="hidden" name="id" />
          ${ui.field("الاسم", `<input class="q-input" name="name" required maxlength="150" placeholder="مثال: علوم الحاسب" />`)}
          ${ui.field("الرمز", `<input class="q-input" name="code" required maxlength="20" placeholder="مثال: عال" />`)}
          ${ui.field("الوصف", `<textarea class="q-textarea" name="description" rows="2" maxlength="500" placeholder="وصف مختصر للتخصص"></textarea>`)}
          <label style="display: flex; align-items: center; gap: 8px; font-size: var(--text-label);">
            <input type="checkbox" name="isActive" checked />
            <span>التخصص نشط</span>
          </label>
          <div style="display: flex; gap: 8px;">
            <button class="q-btn q-btn--primary" style="flex: 1;" type="submit">حفظ</button>
            <button class="q-btn q-btn--secondary" type="button" hidden onclick="App.cancelSpecializationEdit()">إلغاء</button>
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
        ...store.getState().specializations.map((sp) => [sp.id, sp.name]),
      ],
      ""
    );

    return `
      <div class="q-admin-split">
        <div class="q-table-wrap">
          <table class="q-table">
            <thead>
              <tr>
                <th>المقرر</th>
                <th>الرمز</th>
                <th>التخصص</th>
                <th>المستوى والفصل</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map((subject) => {
                  const sp = store.getSpecializationById(subject.specializations?.[0]?.specializationId);
                  return `
                    <tr>
                      <td style="font-weight: 500;">${e(subject.name)}</td>
                      <td><span class="academic-code">${e(subject.code)}</span></td>
                      <td>${e(sp?.name || "—")}</td>
                      <td class="q-nums">${e(store.subjectYear(subject))} · ${e(store.subjectTerm(subject))}</td>
                      <td>
                        <div class="q-table__actions">
                          <button type="button" class="q-btn q-btn--secondary q-btn--sm" onclick="App.editSubject('${e(subject.id)}')">تعديل</button>
                          <button type="button" class="q-btn q-btn--danger q-btn--sm" onclick="App.confirmDelete('subject','${e(subject.id)}',this)">حذف</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>

        <form class="q-panel q-form-grid" onsubmit="App.submitSubject(event)">
          <h2 class="q-section-head__title" id="subject-form-title">إضافة مقرر</h2>
          <input type="hidden" name="id" />
          ${ui.field("الاسم", `<input class="q-input" name="name" required maxlength="150" placeholder="مثال: تراكيب البيانات" />`)}
          ${ui.field("الرمز", `<input class="q-input" name="code" required maxlength="50" placeholder="مثال: عال 204" />`)}
          ${ui.field("الوصف", `<textarea class="q-textarea" name="description" rows="2" maxlength="1000" placeholder="نبذة مختصرة عن المقرر"></textarea>`)}
          ${ui.field("التخصص", `<select class="q-select" name="specializationId" required>${specializationOptions}</select>`)}
          <div class="q-form-row-2">
            ${ui.field("المستوى (1–4)", `<input class="q-input q-nums" type="number" name="level" required min="1" max="4" value="1" />`)}
            ${ui.field("الفصل (1–2)", `<input class="q-input q-nums" type="number" name="semester" required min="1" max="2" value="1" />`)}
          </div>
          <label style="display: flex; align-items: center; gap: 8px; font-size: var(--text-label);">
            <input type="checkbox" name="isActive" checked />
            <span>المقرر نشط</span>
          </label>
          <div style="display: flex; gap: 8px;">
            <button class="q-btn q-btn--primary" style="flex: 1;" type="submit">حفظ</button>
            <button class="q-btn q-btn--secondary" type="button" hidden onclick="App.cancelSubjectEdit()">إلغاء</button>
          </div>
        </form>
      </div>
    `;
  }

  function renderResources() {
    const list = store.getState().resources;

    if (!list.length) {
      return ui.emptyState({
        iconName: "folder_open",
        title: "لا توجد موارد مسجلة حالياً",
      });
    }

    return `
      <div class="q-table-wrap">
        <table class="q-table">
          <thead>
            <tr>
              <th>العنوان</th>
              <th>المقرر</th>
              <th>النوع</th>
              <th>المساهم</th>
              <th>الحجم</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map((resource) => {
                const cat = utils.categoryMeta(resource.category);
                return `
                  <tr>
                    <td style="font-weight: 500;">${e(resource.title)}</td>
                    <td>${e(resource.subject?.name || store.getSubjectName(resource.subject?.id))}</td>
                    <td><span class="q-chip q-chip--${e(cat.tone)}">${e(cat.label)}</span></td>
                    <td>${e(resource.uploader?.fullName || "—")}</td>
                    <td class="q-nums">${e(utils.formatFileSize(resource.fileSize))}</td>
                    <td>
                      <div class="q-table__actions">
                        <button type="button" class="q-btn q-btn--secondary q-btn--sm" onclick="App.openPreview('${e(resource.id)}')">معاينة</button>
                        <button type="button" class="q-btn q-btn--danger q-btn--sm" onclick="App.confirmDelete('resource','${e(resource.id)}',this)">حذف</button>
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function render() {
    if (!store.isAdmin()) {
      return ui.emptyState({
        iconName: "lock",
        title: "هذه الصفحة مخصصة للمشرفين فقط",
        desc: "تحقق من صلاحيات حسابك أو عد إلى المساحة الرئيسية.",
        actionHtml: `<a href="#home" class="q-btn q-btn--primary q-btn--sm">العودة إلى الرئيسية</a>`,
      });
    }

    const tab = store.adminTab.get();
    const state = store.getState();

    return `
      <div>
        <div class="q-page-head">
          <h1 class="q-page-head__title">لوحة الإدارة</h1>
        </div>

        <div class="q-tabs" role="tablist">
          <button type="button" role="tab" aria-selected="${tab === "res" ? "true" : "false"}" class="q-tab ${tab === "res" ? "is-active" : ""}" onclick="App.setAdminTab('res')">
            <span>الموارد</span>
            <span class="q-tab__count">(${state.resources.length})</span>
          </button>
          <button type="button" role="tab" aria-selected="${tab === "sub" ? "true" : "false"}" class="q-tab ${tab === "sub" ? "is-active" : ""}" onclick="App.setAdminTab('sub')">
            <span>المقررات</span>
            <span class="q-tab__count">(${state.subjects.length})</span>
          </button>
          <button type="button" role="tab" aria-selected="${tab === "spec" ? "true" : "false"}" class="q-tab ${tab === "spec" ? "is-active" : ""}" onclick="App.setAdminTab('spec')">
            <span>التخصصات</span>
            <span class="q-tab__count">(${state.specializations.length})</span>
          </button>
        </div>

        ${tab === "spec" ? renderSpecializations() : tab === "sub" ? renderSubjects() : renderResources()}
      </div>
    `;
  }

  function setAdminTab(tab) {
    store.adminTab.set(tab);
    utils.refresh();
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
      if (kind === "resource") {
        result = await api.deleteResource(id);
        if (String(store.selectedResourceId.get()) === String(id)) {
          store.selectedResourceId.set(null);
        }
      } else if (kind === "subject") {
        result = await api.deleteSubject(id);
      } else {
        result = await api.deleteSpecialization(id);
      }
      await data.loadAllData();
      utils.refresh();
      const message =
        kind === "subject" && result?.outcome === "deactivated"
          ? "تم إيقاف نشاط المقرر لوجود موارد مرتبطة به"
          : "تم الحذف بنجاح";
      utils.toast(message, "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر الحذف", "err");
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
      utils.toast(error.message || "تعذر الحفظ", "err");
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
    const title = document.getElementById("spec-form-title");
    if (title) title.textContent = "تعديل التخصص";
    const cancelBtn = form.querySelector('button[type="button"]');
    if (cancelBtn) cancelBtn.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelSpecializationEdit() {
    const form = document.querySelector("#app form[onsubmit='App.submitSpecialization(event)']");
    if (!form) return;
    form.reset();
    if (form.elements.id) form.elements.id.value = "";
    ui.syncDropdowns?.(form);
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
      utils.toast("تم حفظ المقرر", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر الحفظ", "err");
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
    ui.syncDropdowns?.(form);
    const title = document.getElementById("subject-form-title");
    if (title) title.textContent = "تعديل المقرر";
    const cancelBtn = form.querySelector('button[type="button"]');
    if (cancelBtn) cancelBtn.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelSubjectEdit() {
    const form = document.querySelector("#app form[onsubmit='App.submitSubject(event)']");
    if (!form) return;
    form.reset();
    if (form.elements.id) form.elements.id.value = "";
    ui.syncDropdowns?.(form);
    const title = document.getElementById("subject-form-title");
    if (title) title.textContent = "إضافة مقرر";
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
    },
  };
})();
