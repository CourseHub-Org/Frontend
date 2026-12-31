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
  const verificationLinkEmail = new URLSearchParams(window.location.search).get("verifyEmail");
  if (verificationLinkEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(verificationLinkEmail)) {
    pendingEmailVerification = verificationLinkEmail.trim().toLowerCase();
    store.authTab.set("register");
  }

  function setVerificationLocation(email) {
    try {
      const url = new URL(window.location.href);
      if (email) url.searchParams.set("verifyEmail", email);
      else url.searchParams.delete("verifyEmail");
      url.hash = "auth";
      window.history.replaceState(null, "", url);
    } catch (_) {
      /* Verification still works if browser history is unavailable. */
    }
  }

  function buildSpecializationOptions(list, selectedId = "") {
    list = store.getUniqueSpecializations(list);
    if (loadingSpecs && list.length === 0) {
      return `<option value="" disabled selected>جارٍ تحميل التخصصات...</option>`;
    }
    if (list.length === 0) {
      return `<option value="" disabled selected>لا توجد تخصصات متاحة حالياً</option>`;
    }
    const items = list.map(
      (sp) =>
        `<option value="${e(sp.id)}" ${String(sp.id) === String(selectedId) ? "selected" : ""}>${e(sp.name)}${sp.code ? ` (${e(sp.code)})` : ""}</option>`
    );
    return `<option value="" disabled ${selectedId ? "" : "selected"}>اختر التخصص</option>${items.join("")}`;
  }

  function currentStudentLevel(enrollmentYear) {
    const now = new Date();
    const academicYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
    return Math.min(4, Math.max(1, academicYear - Number(enrollmentYear) + 1));
  }

  function isGeneralSpecialization(sp) {
    return String(sp.code || "").trim().toUpperCase() === "GEN" ||
      String(sp.name || "").trim().toLowerCase() === "general";
  }

  function renderSpecializationField(list, enrollmentYear, selectedId = "") {
    const level = currentStudentLevel(enrollmentYear);
    if (level <= 2) {
      list = list.filter(isGeneralSpecialization);
    } else if (level >= 4) {
      list = list.filter((sp) => !isGeneralSpecialization(sp));
    }
    if (!list.some((sp) => String(sp.id) === String(selectedId)))
      selectedId = level <= 2 ? String(list[0]?.id || "") : "";
    return ui.field("التخصص", `<select class="input" id="register-specialization" name="specializationId" required ${list.length === 0 ? "disabled" : ""}>${buildSpecializationOptions(list, selectedId)}</select>
      <div id="register-spec-status" class="text-[11px] mt-1" ${specsError ? "" : "hidden"}>${e(specsError)}</div>`);
  }

  function registrationSpecializationId(formData) {
    return formData.specializationId ? Number(formData.specializationId) : null;
  }

  function updateDropdownInPlace() {
    const list = store.getUniqueSpecializations();
    const form = document.querySelector('#app form[onsubmit="App.submitRegister(event)"]');
    const wrapper = form?.querySelector("#register-specialization-field");
    if (wrapper) {
      const selectedId = form.elements.specializationId?.value || "";
      wrapper.innerHTML = renderSpecializationField(list, form.elements.enrollmentYear?.value, selectedId);
    }
  }

  function updateRegistrationLevel(form) {
    const wrapper = form?.querySelector("#register-specialization-field");
    if (!wrapper) return;
    const selectedId = form.elements.specializationId?.value || "";
    wrapper.innerHTML = renderSpecializationField(store.getUniqueSpecializations(), form.elements.enrollmentYear?.value, selectedId);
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
        ${ui.field("الاسم الكامل", `<input class="input" name="fullName" required minlength="3" maxlength="150" autocomplete="name" oninput="App.filterRegisterName(this)" title="حروف ومسافات فقط" placeholder="Ahmed Hassan">`)}
        ${ui.field("البريد الإلكتروني (Gmail)", `<input class="input" type="email" name="email" required maxlength="254" autocomplete="email" placeholder="name@gmail.com" pattern="[A-Za-z0-9]+([.][A-Za-z0-9]+)*([+][A-Za-z0-9]+([._-][A-Za-z0-9]+)*)?@gmail[.]com" title="اكتب عنوان Gmail صحيحًا؛ بدون نقاط متكررة أو في بداية/نهاية الاسم" dir="ltr">`)}
        ${ui.field("كلمة المرور", ui.passwordInput("password", { autocomplete: "new-password", minLength: 8, pattern: "[A-Za-z].*", title: "ابدأ كلمة المرور بحرف إنجليزي، ثم استخدم 8 أحرف على الأقل مع حرف كبير وصغير ورقم", placeholder: "حرف في البداية، 8+ أحرف وحروف كبيرة وصغيرة ورقم" }))}
        ${ui.field("الرقم الجامعي (8 أرقام)", `<input class="input" name="studentCode" required pattern="[0-9]{8}" maxlength="8" inputmode="numeric" oninput="App.filterStudentCode(this); App.validateStudentCodeYear(this.form)" title="8 أرقام فقط، وأول رقمين يطابقان سنة القبول" dir="ltr">`)}
        ${ui.field("سنة القبول", `<input class="input" type="number" name="enrollmentYear" required min="2015" max="${currentYear}" value="${currentYear}" oninput="App.validateStudentCodeYear(this.form); App.updateRegistrationLevel(this.form)">`)}
        <div id="register-specialization-field">${renderSpecializationField(list, currentYear)}</div>
        <button class="btn justify-center mt-1" type="submit">إنشاء الحساب</button>
        <p class="register-note">الحسابات الجديدة تكون Student دائماً.</p>
      </form>
    `;
  }

  function renderEmailVerification() {
    return `
      <form class="card register-otp-card" onsubmit="App.submitRegister(event)">
        <div class="register-otp-card__heading">
          <h2>تأكيد البريد الإلكتروني</h2>
          <p>أرسلنا رمزًا من 6 أرقام إلى</p>
          <p class="register-otp-card__email" dir="ltr">${e(pendingEmailVerification)}</p>
        </div>
        <div class="register-otp-card__code-field">
          <label for="registration-verification-code">رمز التحقق</label>
          <input id="registration-verification-code" class="input" name="verificationCode" required pattern="[0-9]{6}" minlength="6" maxlength="12" inputmode="numeric" autocomplete="one-time-code" dir="ltr" placeholder="0 0 0 0 0 0" oninput="App.filterOtpCode(this)">
          <p>الرمز صالح لمدة 10 دقائق.</p>
        </div>
        ${pendingRegistrationPassword ? "" : ui.field("كلمة المرور للحساب", ui.passwordInput("verificationPassword", { autocomplete: "new-password", minLength: 8, pattern: "[A-Za-z].*", title: "ابدأ كلمة المرور بحرف إنجليزي", placeholder: "اكتب كلمة المرور التي تريدها للحساب" }))}
        <div class="register-otp-card__actions">
          <button class="btn register-otp-card__confirm" type="submit">${utils.icon("check_circle")}<span>تأكيد البريد وإنشاء الحساب</span></button>
          <div class="register-otp-card__secondary-actions">
            <button class="register-otp-card__back" type="button" onclick="App.cancelEmailVerification()">${utils.icon("arrow_forward")}<span>رجوع لتعديل البيانات</span></button>
            <button class="register-otp-card__resend" type="button" onclick="App.resendRegistrationEmailCode(event)">${utils.icon("refresh")}<span>إعادة إرسال الرمز</span></button>
          </div>
        </div>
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
        ${ui.field("الرقم الجامعي (8 أرقام)", `<input class="input" name="studentCode" required pattern="[0-9]{8}" maxlength="8" inputmode="numeric" oninput="App.filterStudentCode(this); App.validateStudentCodeYear(this.form)" title="8 أرقام فقط، وأول رقمين يطابقان سنة القبول" dir="ltr">`)}
        ${ui.field("سنة القبول", `<input class="input" type="number" name="enrollmentYear" required min="2015" max="${currentYear}" value="${currentYear}" oninput="App.validateStudentCodeYear(this.form); App.updateRegistrationLevel(this.form)">`)}
        <div id="register-specialization-field">${renderSpecializationField(list, currentYear)}</div>
        <button class="btn justify-center mt-1" type="submit">إنشاء الحساب باستخدام Google</button>
        <button class="btn2 justify-center" type="button" onclick="App.cancelGoogleRegistration()">رجوع</button>
      </form>
    `;
  }

  function beginGoogleRegistration(idToken, profile, rememberMe = false) {
    pendingEmailVerification = "";
    pendingRegistrationPassword = "";
    setVerificationLocation("");
    googleRegistration = {
      idToken,
      email: profile?.email || "",
      fullName: profile?.fullName || profile?.name || "",
      rememberMe: Boolean(rememberMe),
    };
    store.authTab.set("register");
    utils.refresh();
    ensureSpecializations(false);
  }

  function cancelEmailVerification() {
    pendingEmailVerification = "";
    pendingRegistrationPassword = "";
    setVerificationLocation("");
    utils.refresh();
  }

  function openEmailVerification(email) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail) return;
    googleRegistration = null;
    pendingEmailVerification = normalizedEmail;
    pendingRegistrationPassword = "";
    store.authTab.set("register");
    setVerificationLocation(normalizedEmail);
    utils.refresh();
  }

  function cancelGoogleRegistration() {
    googleRegistration = null;
    store.authTab.set("login");
    utils.refresh();
  }

  async function reloadSpecializations() {
    await ensureSpecializations(true);
  }

  function filterRegisterName(input) {
    input.value = String(input.value || "").replace(/[^\p{L} ]/gu, "").replace(/ {2,}/g, " ").replace(/^ +/, "");
  }

  function filterOtpCode(input) {
    input.value = utils.englishDigits(input.value || "").replace(/[^0-9]/g, "").slice(0, 6);
  }

  function filterStudentCode(input) {
    input.value = String(input.value || "").replace(/[^0-9]/g, "").slice(0, 8);
    validateStudentCodeYear(input.form);
  }

  function validateStudentCodeYear(form) {
    if (!form) return;
    const code = form.elements.studentCode;
    const year = form.elements.enrollmentYear;
    if (!code || !year || code.value.length !== 8 || !year.value) {
      if (code) code.setCustomValidity("");
      return;
    }
    const yearPrefix = String(year.value).slice(-2);
    code.setCustomValidity(code.value.startsWith(yearPrefix) ? "" : "أول رقمين في الكود لازم يطابقوا آخر رقمين من سنة القبول.");
  }

  async function submitRegister(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const formData = Object.fromEntries(new FormData(form));

    if (pendingEmailVerification && !googleRegistration) {
      const code = utils.englishDigits(formData.verificationCode || "").replace(/[^0-9]/g, "");
      if (code.length !== 6) {
        return utils.toast("اكتب رمز التحقق المكوّن من 6 أرقام.", "err");
      }
      const password = pendingRegistrationPassword || String(formData.verificationPassword || "");
      if (!password) return utils.toast("اكتب كلمة المرور للحساب.", "err");
      utils.setLoading(button, true, "جارٍ تأكيد البريد...");
      try {
        const result = await api.verifyRegistrationEmail({
          email: pendingEmailVerification,
          code,
          password,
        });
        pendingEmailVerification = "";
        pendingRegistrationPassword = "";
        setVerificationLocation("");
        await window.CourseHub.features.auth.completeGoogleLogin(result, "تم تأكيد بريدك وإنشاء الحساب بنجاح.");
      } catch (error) {
        utils.toast(error.message || "تعذر تأكيد البريد الإلكتروني.", "err");
      } finally {
        utils.setLoading(button, false);
      }
      return;
    }

    if (!googleRegistration) {
      const fullName = String(formData.fullName || "").trim();
      if (!/^\p{L}+(?: \p{L}+)*$/u.test(fullName))
        return utils.toast("الاسم يقبل الحروف والمسافات فقط.", "err");
      if (!/^[A-Za-z]/.test(String(formData.password || "")))
        return utils.toast("لازم كلمة المرور تبدأ بحرف إنجليزي.", "err");
    }
    const studentCode = String(formData.studentCode || "");
    const enrollmentYear = String(formData.enrollmentYear || "");
    const level = currentStudentLevel(enrollmentYear);
    const selectedSpecialization = formData.specializationId
      ? store.getSpecializationById(Number(formData.specializationId))
      : null;
    if (level >= 3 && !selectedSpecialization)
      return utils.toast("اختار تخصص لطلاب السنة الثالثة والرابعة.", "err");
    if (level >= 4 && isGeneralSpecialization(selectedSpecialization))
      return utils.toast("اختار تخصص لطلاب السنة الثالثة والرابعة.", "err");
    if (!/^[0-9]{8}$/.test(studentCode))
      return utils.toast("الكود الجامعي لازم يتكوّن من 8 أرقام فقط.", "err");
    if (studentCode.slice(0, 2) !== enrollmentYear.slice(-2))
      return utils.toast("أول رقمين في الكود لازم يطابقوا آخر رقمين من سنة القبول.", "err");

    utils.setLoading(button, true, "جارٍ إنشاء الحساب...");

    try {
      if (googleRegistration) {
        const result = await api.completeGoogleRegistration({
          idToken: googleRegistration.idToken,
          studentCode: String(formData.studentCode || "").trim(),
          enrollmentYear: Number(formData.enrollmentYear),
          specializationId: registrationSpecializationId(formData),
          rememberMe: Boolean(googleRegistration.rememberMe),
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
        specializationId: registrationSpecializationId(formData),
      });
      pendingEmailVerification = result?.email || String(formData.email || "").trim();
      pendingRegistrationPassword = String(formData.password || "");
      setVerificationLocation(pendingEmailVerification);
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
    actions: { submitRegister, reloadSpecializations, beginGoogleRegistration, openEmailVerification, cancelGoogleRegistration, cancelEmailVerification, resendRegistrationEmailCode, filterRegisterName, filterOtpCode, filterStudentCode, validateStudentCodeYear, updateRegistrationLevel },
  };
})();
