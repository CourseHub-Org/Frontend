/**
 * Feature: Registration
 * Student registration form, automatic specialization loading, and submit handler.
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
  let googleRegistration = null;
  let pendingEmailVerification = "";
  let pendingRegistrationPassword = "";

  function buildSpecializationOptions(list) {
    list = store.getUniqueSpecializations(list);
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
    const list = store.getUniqueSpecializations();
    if (select) {
      const currentValue = select.value;
      select.innerHTML = buildSpecializationOptions(list);
      select.disabled = list.length === 0;
      if (currentValue && list.some((sp) => String(sp.id) === String(currentValue))) {
        select.value = currentValue;
      }
    }
    if (status) {
      status.innerHTML = specsError
        ? `<span class="text-er">${e(specsError)}</span> <button type="button" class="underline text-p font-semibold" onclick="App.reloadSpecializations()">إعادة المحاولة</button>`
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
    if (googleRegistration) return renderGoogleRegistration();
    if (pendingEmailVerification) return renderEmailVerification();
    const list = store.getUniqueSpecializations();
    const currentYear = new Date().getFullYear();

    if (list.length === 0 && !loadingSpecs && !specsError) {
      queueMicrotask(() => ensureSpecializations(false));
    }

    return `
      <form class="card grid gap-3" onsubmit="App.submitRegister(event)">
        ${ui.field("الاسم الكامل", `<input class="input" name="fullName" required minlength="3" maxlength="150" autocomplete="name" placeholder="Ahmed Hassan">`)}
        ${ui.field("البريد الإلكتروني (Gmail)", `<input class="input" type="email" name="email" required maxlength="254" autocomplete="email" placeholder="name@gmail.com" pattern="[A-Za-z0-9]+([.][A-Za-z0-9]+)*([+][A-Za-z0-9]+([._-][A-Za-z0-9]+)*)?@gmail[.]com" title="اكتب عنوان Gmail صحيحًا؛ بدون نقاط متكررة أو في بداية/نهاية الاسم" dir="ltr">`)}
        ${ui.field("كلمة المرور", ui.passwordInput("password", { autocomplete: "new-password", minLength: 8, placeholder: "8+ أحرف، كبيرة وصغيرة ورقم" }))}
        ${ui.field("الرقم الجامعي (8 أرقام)", `<input class="input" name="studentCode" required pattern="[0-9]{8}" maxlength="8" inputmode="numeric" dir="ltr">`)}
        ${ui.field("سنة القبول", `<input class="input" type="number" name="enrollmentYear" required min="2015" max="${Math.max(2100, currentYear)}" value="${currentYear}">`)}
        ${ui.field(
          "التخصص",
          `<select class="input" id="register-specialization" name="specializationId" required ${list.length === 0 ? "disabled" : ""}>${buildSpecializationOptions(list)}</select>
           <div id="register-spec-status" class="text-[11px] mt-1" ${specsError ? "" : "hidden"}>${
             specsError
               ? `<span class="text-er">${e(specsError)}</span> <button type="button" class="underline text-p font-semibold" onclick="App.reloadSpecializations()">إعادة المحاولة</button>`
               : ""
           }</div>`
        )}
        <button class="btn justify-center mt-1" type="submit">إنشاء الحساب</button>
        <p class="register-note">الحسابات الجديدة تكون Student دائماً.</p>
      </form>
    `;
  }

  function renderEmailVerification() {
    return `
      <form class="card grid gap-3" onsubmit="App.submitRegister(event)">
        <div class="text-center mb-1">
          <h2 class="text-lg font-bold">تأكيد البريد الإلكتروني</h2>
          <p class="text-sm text-mu mt-2">أرسلنا رمزًا من 6 أرقام إلى</p>
          <p class="font-semibold mt-1" dir="ltr">${e(pendingEmailVerification)}</p>
        </div>
        ${ui.field("رمز التحقق", `<input class="input text-center tracking-[.4em]" name="verificationCode" required pattern="[0-9]{6}" minlength="6" maxlength="6" inputmode="numeric" autocomplete="one-time-code" dir="ltr" placeholder="000000">`)}
        <p class="text-xs text-mu text-center">الرمز صالح لمدة 10 دقائق.</p>
        <button class="btn justify-center mt-1" type="submit">تأكيد البريد وإنشاء الحساب</button>
        <button class="btn2 justify-center" type="button" onclick="App.resendRegistrationEmailCode(event)">إعادة إرسال الرمز</button>
      </form>
    `;
  }

  function renderGoogleRegistration() {
    const list = store.getUniqueSpecializations();
    const currentYear = new Date().getFullYear();
    return `
      <form class="card grid gap-3" onsubmit="App.submitRegister(event)">
        <div class="text-center mb-1"><h2 class="text-lg font-bold">أكمل بيانات الطالب</h2>
          <p class="text-xs text-mu mt-1">${e(googleRegistration.fullName)} · ${e(googleRegistration.email)}</p>
        </div>
        ${ui.field("الرقم الجامعي (8 أرقام)", `<input class="input" name="studentCode" required pattern="[0-9]{8}" maxlength="8" inputmode="numeric" dir="ltr">`)}
        ${ui.field("سنة القبول", `<input class="input" type="number" name="enrollmentYear" required min="2015" max="${Math.max(2100, currentYear)}" value="${currentYear}">`)}
        ${ui.field("التخصص", `<select class="input" id="register-specialization" name="specializationId" required ${list.length === 0 ? "disabled" : ""}>${buildSpecializationOptions(list)}</select>
          <div id="register-spec-status" class="text-[11px] mt-1" ${specsError ? "" : "hidden"}>${e(specsError)}</div>`)}
        <button class="btn justify-center mt-1" type="submit">إنشاء الحساب باستخدام Google</button>
        <button class="btn2 justify-center" type="button" onclick="App.cancelGoogleRegistration()">رجوع</button>
      </form>
    `;
  }

  function beginGoogleRegistration(idToken, profile) {
    googleRegistration = {
      idToken,
      email: profile?.email || "",
      fullName: profile?.fullName || profile?.name || "",
    };
    store.authTab.set("register");
    utils.refresh();
    ensureSpecializations(false);
  }

  function cancelGoogleRegistration() {
    googleRegistration = null;
    store.authTab.set("login");
    utils.refresh();
  }

  async function reloadSpecializations() {
    await ensureSpecializations(true);
  }

  async function submitRegister(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const formData = Object.fromEntries(new FormData(form));

    if (pendingEmailVerification) {
      utils.setLoading(button, true, "جارٍ تأكيد البريد...");
      try {
        const result = await api.verifyRegistrationEmail({
          email: pendingEmailVerification,
          code: String(formData.verificationCode || "").trim(),
          password: pendingRegistrationPassword,
        });
        pendingEmailVerification = "";
        pendingRegistrationPassword = "";
        await window.CourseHub.features.auth.completeGoogleLogin(result, "تم تأكيد بريدك وإنشاء الحساب بنجاح.");
      } catch (error) {
        utils.toast(error.message || "تعذر تأكيد البريد الإلكتروني.", "err");
      } finally {
        utils.setLoading(button, false);
      }
      return;
    }

    if (!formData.specializationId) {
      return utils.toast("اختر التخصص أولاً", "err");
    }

    utils.setLoading(button, true, "جارٍ إنشاء الحساب...");

    try {
      if (googleRegistration) {
        const result = await api.completeGoogleRegistration({
          idToken: googleRegistration.idToken,
          studentCode: String(formData.studentCode || "").trim(),
          enrollmentYear: Number(formData.enrollmentYear),
          specializationId: Number(formData.specializationId),
        });
        googleRegistration = null;
        await window.CourseHub.features.auth.completeGoogleLogin(result, "تم إنشاء الحساب وتسجيل الدخول بحساب Google.");
        return;
      }

      const result = await api.registerStudent({
        fullName: String(formData.fullName || "").trim(),
        email: String(formData.email || "").trim(),
        password: String(formData.password || ""),
        studentCode: String(formData.studentCode || "").trim(),
        enrollmentYear: Number(formData.enrollmentYear),
        specializationId: Number(formData.specializationId),
      });
      pendingEmailVerification = result?.email || String(formData.email || "").trim();
      pendingRegistrationPassword = String(formData.password || "");
      utils.toast("أرسلنا رمز تأكيد إلى بريدك الإلكتروني.", "ok");
      utils.refresh();
    } catch (error) {
      utils.toast(error.message || "فشل إنشاء الحساب", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  async function resendRegistrationEmailCode(event) {
    const button = event?.currentTarget;
    if (!pendingEmailVerification || !button) return;
    utils.setLoading(button, true, "جارٍ إرسال الرمز...");
    try {
      await api.resendRegistrationEmailCode(pendingEmailVerification);
      utils.toast("إذا كان التسجيل بانتظار التأكيد، فسيصلك رمز جديد خلال لحظات.", "ok");
    } catch (error) {
      utils.toast(error.message || "تعذر إعادة إرسال الرمز.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return {
    render,
    ensureSpecializations,
    // Expose the handoff for modules loaded before/after this feature's action wrapper.
    beginGoogleRegistration,
    actions: { submitRegister, reloadSpecializations, beginGoogleRegistration, cancelGoogleRegistration, resendRegistrationEmailCode },
  };
})();
