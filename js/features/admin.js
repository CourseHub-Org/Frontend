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
                <td class="flex gap-1 py-2">
                  <button class="btn2 !px-2 !py-1" onclick="App.editSpecialization('${sp.id}')">تعديل</button>
                  <button class="btn2 !px-2 !py-1 !text-er" onclick="App.confirmDelete('specialization','${sp.id}',this)">حذف</button>
                </td>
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
        ...store.getState().specializations.map((sp) => [sp.id, sp.name]),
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
                  <td class="flex gap-1 py-2">
                    <button class="btn2 !px-2 !py-1" onclick="App.editSubject('${subject.id}')">تعديل</button>
                    <button class="btn2 !px-2 !py-1 !text-er" onclick="App.confirmDelete('subject','${subject.id}',this)">حذف</button>
                  </td>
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
    const list = store.getState().resources;

    return `
      <div class="card overflow-x-auto">
        <table class="admin-table w-full text-sm"><thead><tr class="text-right text-mu border-b border-ov">
          <th class="py-2">العنوان</th><th>المادة</th><th>النوع</th><th>المالك</th><th>الحجم</th><th>إجراءات</th></tr></thead><tbody>
          ${list.map((resource) => `
            <tr class="border-b border-ov/60">
              <td class="py-2 font-semibold">${e(resource.title)}</td>
              <td>${e(resource.subject?.name || store.getSubjectName(resource.subject?.id))}</td>
              <td>${e(resource.category || "—")}</td>
              <td>${e(resource.uploader?.fullName || "—")}</td>
              <td class="mono">${utils.formatFileSize(resource.fileSize)}</td>
              <td class="flex gap-1 py-2">
                <button class="btn2 !px-2 !py-1" onclick="App.openFile('${resource.id}')">فتح</button>
                <button class="btn2 !px-2 !py-1 !text-er" onclick="App.confirmDelete('resource','${resource.id}',this)">حذف</button>
              </td>
            </tr>`).join("")}
        </tbody></table>
      </div>
    `;
  }

  function render() {
    if (!store.isAdmin()) {
      return `<div class="card text-center py-12 text-mu">هذه الصفحة متاحة للمسؤولين فقط.</div>`;
    }

    const tab = store.adminTab.get();
    const state = store.getState();

    return `
      <div>
        <h1 class="text-2xl font-extrabold mb-4">لوحة الأدمن</h1>
        <div class="flex flex-wrap gap-1 mb-5 bg-lo border border-ov rounded-xl p-1 w-fit">
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "res" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('res')">الملفات (${state.resources.length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "sub" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('sub')">المواد (${state.subjects.length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "spec" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('spec')">التخصصات (${state.specializations.length})</button>
          <button class="px-4 py-2 rounded-lg text-sm font-semibold ${tab === "upload" ? "bg-white text-p shadow-sm" : "text-mu"}" onclick="App.setAdminTab('upload')">رفع ملف جديد</button>
        </div>
        ${tab === "spec" ? renderSpecializations() : tab === "sub" ? renderSubjects() : tab === "upload" ? window.CourseHub.features.upload.render() : renderResources()}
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
    },
  };
})();
