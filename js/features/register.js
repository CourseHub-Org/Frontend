/**
 * Feature: Registration — Student registration with auto-loading specializations
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.register = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const { escapeHtml: e } = utils;

  let loadingSpecs = false;
  let specsError = "";

  function buildSpecializationOptions(list) {
    if (loadingSpecs && list.length === 0) {
      return `<option value="" disabled selected>جارٍ تحميل التخصصات...</option>`;
    }
    if (list.length === 0) {
      return `<option value="" disabled selected>لا توجد تخصصات متاحة حالياً</option>`;
    }
    const items = list.map(
      (sp) =>
        `<option value="${e(sp.id)}">${e(sp.name)}${sp.code ? ` (${e(sp.code)})` : ""}</option>`
    );
    return `<option value="" disabled selected>اختر التخصص</option>${items.join("")}`;
  }

  function updateDropdownInPlace() {
    const select = document.getElementById("register-specialization");
    const status = document.getElementById("register-spec-status");
    const list = store.getState().specializations;
    if (select) {
      const currentValue = select.value;
      select.innerHTML = buildSpecializationOptions(list);
      select.disabled = list.length === 0;
      if (currentValue && list.some((sp) => String(sp.id) === String(currentValue))) {
        select.value = currentValue;
      }
      ui.enhanceDropdowns?.(select.closest(".q-field") || select.parentElement);
    }
    if (status) {
      status.innerHTML = specsError
        ? `<span style="color: var(--status-err-ink);">${e(specsError)}</span> <button type="button" style="text-decoration: underline; color: var(--accent-primary); font-weight: 600;" onclick="App.reloadSpecializations()">إعادة المحاولة</button>`
        : "";
      status.hidden = !specsError;
    }
  }

  async function ensureSpecializations(force = false) {
    if (loadingSpecs) return;
    if (!force && store.getState().specializations.length > 0) {
      specsError = "";
      return;
    }
    loadingSpecs = true;
    specsError = "";
    updateDropdownInPlace();
    try {
      await window.CourseHub.data.loadSpecializations();
      if (store.getState().specializations.length === 0) {
        specsError = "لم يتم العثور على تخصصات.";
      }
    } catch (error) {
      specsError = error?.message || "تعذر تحميل التخصصات من الخادم.";
    } finally {
      loadingSpecs = false;
      updateDropdownInPlace();
    }
  }

  function render() {
    const list = store.getState().specializations;
    const currentYear = new Date().getFullYear();

    if (list.length === 0 && !loadingSpecs && !specsError) {
      queueMicrotask(() => ensureSpecializations(false));
    }

    return `
      <form class="q-panel q-form-grid" onsubmit="App.submitRegister(event)">
        ${ui.field(
          "الاسم الكامل",
          `<input class="q-input" name="fullName" required minlength="3" maxlength="150" autocomplete="name" placeholder="مثال: عمر الحربي" />`
        )}
        ${ui.field(
          "البريد الإلكتروني",
          `<input class="q-input" type="email" name="email" required autocomplete="email" placeholder="أدخل بريدك الجامعي" />`
        )}
        ${ui.field(
          "كلمة المرور",
          `<input class="q-input" type="password" name="password" required minlength="8" autocomplete="new-password" placeholder="8 أحرف على الأقل تتضمن حروفاً وأرقاماً" />`
        )}
        <div class="q-form-row-2">
          ${ui.field(
            "الرقم الجامعي (8 أرقام)",
            `<input class="q-input q-nums" name="studentCode" required pattern="[0-9]{8}" maxlength="8" inputmode="numeric" placeholder="20260001" />`
          )}
          ${ui.field(
            "سنة القبول",
            `<input class="q-input q-nums" type="number" name="enrollmentYear" required min="2015" max="${Math.max(2100, currentYear)}" value="${currentYear}" />`
          )}
        </div>
        ${ui.field(
          "التخصص",
          `<select class="q-select" id="register-specialization" name="specializationId" required ${list.length === 0 ? "disabled" : ""}>${buildSpecializationOptions(list)}</select>
           <div id="register-spec-status" class="q-field__hint" ${specsError ? "" : "hidden"}>${
             specsError
               ? `<span style="color: var(--status-err-ink);">${e(specsError)}</span> <button type="button" style="text-decoration: underline; color: var(--accent-primary); font-weight: 600;" onclick="App.reloadSpecializations()">إعادة المحاولة</button>`
               : ""
           }</div>`
        )}
        <button class="q-btn q-btn--primary q-btn--full" type="submit">إنشاء الحساب</button>
      </form>
    `;
  }

  async function reloadSpecializations() {
    await ensureSpecializations(true);
  }

  async function submitRegister(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const formData = Object.fromEntries(new FormData(form));

    if (!formData.specializationId) {
      return utils.toast("اختر التخصص أولاً", "err");
    }

    utils.setLoading(button, true, "جارٍ إنشاء الحساب...");

    try {
      await api.registerStudent({
        fullName: String(formData.fullName || "").trim(),
        email: String(formData.email || "").trim(),
        password: String(formData.password || ""),
        studentCode: String(formData.studentCode || "").trim(),
        enrollmentYear: Number(formData.enrollmentYear),
        specializationId: Number(formData.specializationId),
      });
      utils.toast("تم إنشاء الحساب بنجاح. يمكنك تسجيل الدخول الآن.", "ok");
      store.authTab.set("login");
      utils.refresh();
    } catch (error) {
      utils.toast(error.message || "تعذر إنشاء الحساب", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return {
    render,
    ensureSpecializations,
    actions: { submitRegister, reloadSpecializations },
  };
})();
