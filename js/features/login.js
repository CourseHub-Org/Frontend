/**
 * Feature: Login
 * Sign-in form + submit handler.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.login = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const { icon, escapeHtml: e } = utils;

  let resetStep = ""; // "" | "email" | "verify"
  let resetEmail = "";
  let prefillEmail = "";
  let verificationEmail = "";

  function render() {
    if (resetStep === "email") return renderForgotEmail();
    if (resetStep === "verify") return renderResetPassword();
    return `
      <form class="card grid gap-3" onsubmit="App.submitLogin(event)">
        ${ui.field("البريد الإلكتروني", `<input class="input" type="email" name="email" autocomplete="email" required placeholder="ex@example.com" value="${e(prefillEmail)}" dir="ltr" oninput="App.clearEmailVerificationPrompt(this.value)">`)}
        ${ui.field("كلمة المرور", ui.passwordInput("password"))}
        <div class="login-options flex items-center justify-between gap-2 -mt-1">
          <label class="login-remember flex items-center gap-2 text-xs text-mu cursor-pointer select-none">
            <input type="checkbox" name="rememberMe" class="login-remember-checkbox">
            <span>تذكرني لمدة 30 يومًا (Remember Me)</span>
          </label>
          <button type="button" class="text-xs font-semibold text-p hover:underline" onclick="App.startForgotPassword(this.form?.elements?.email?.value || '')">نسيت كلمة المرور؟</button>
        </div>
        ${verificationEmail ? `<button id="resume-registration-otp" class="btn2 justify-center -mt-2" type="button" onclick="App.resumeEmailVerification(this.form?.elements?.email?.value || '')">استكمال تأكيد البريد برمز OTP</button>` : ""}
        <button class="btn login-submit justify-center" type="submit">${icon("login")} تسجيل الدخول</button>
        <button class="btn2 justify-center" type="button" onclick="App.loginAsGuest()">${icon("visibility")} معاينة كضيف</button>
      </form>
    `;
  }

  function renderForgotEmail() {
    return `
      <form class="card grid gap-3" onsubmit="App.submitForgotPassword(event)">
        <div class="text-center mb-1">
          <h2 class="text-lg font-bold">نسيت كلمة المرور؟</h2>
          <p class="text-xs text-mu mt-1">اكتب بريدك الإلكتروني وهنبعتلك رمز إعادة تعيين من 6 أرقام.</p>
        </div>
        ${ui.field("البريد الإلكتروني", `<input class="input" type="email" name="email" autocomplete="email" required placeholder="ex@example.com" value="${e(resetEmail)}" dir="ltr">`)}
        <button class="btn justify-center mt-1" type="submit">إرسال رمز إعادة التعيين</button>
        <button class="btn2 justify-center" type="button" onclick="App.cancelForgotPassword()">رجوع لتسجيل الدخول</button>
      </form>
    `;
  }

  function renderResetPassword() {
    return `
      <form class="card grid gap-3" onsubmit="App.submitResetPassword(event)">
        <div class="text-center mb-1">
          <h2 class="text-lg font-bold">إعادة تعيين كلمة المرور</h2>
          <p class="text-sm text-mu mt-2">إذا كان البريد مسجلًا، فقد أرسلنا رمزًا من 6 أرقام إلى</p>
          <p class="font-semibold mt-1" dir="ltr">${e(resetEmail)}</p>
        </div>
        ${ui.field("رمز التحقق", `<input class="input text-center tracking-[.4em]" name="code" required pattern="[0-9]{6}" minlength="6" maxlength="12" inputmode="numeric" autocomplete="one-time-code" dir="ltr" placeholder="000000" oninput="App.filterResetOtp(this)">`)}
        ${ui.field("كلمة المرور الجديدة", ui.passwordInput("newPassword", { autocomplete: "new-password", minLength: 8, pattern: "[A-Za-z].*", title: "ابدأ كلمة المرور بحرف إنجليزي، ثم استخدم 8 أحرف على الأقل مع حرف كبير وصغير ورقم", placeholder: "حرف في البداية، 8+ أحرف وحروف كبيرة وصغيرة ورقم" }))}
        ${ui.field("تأكيد كلمة المرور الجديدة", ui.passwordInput("confirmPassword", { autocomplete: "new-password", minLength: 8, placeholder: "اكتب كلمة المرور الجديدة تاني" }))}
        <p class="text-xs text-mu text-center">الرمز صالح لمدة 10 دقائق.</p>
        <button class="btn justify-center mt-1" type="submit">تغيير كلمة المرور</button>
        <button class="btn2 justify-center" type="button" onclick="App.resendPasswordResetCode(event)">إعادة إرسال الرمز</button>
        <button class="btn2 justify-center" type="button" onclick="App.cancelForgotPassword()">رجوع لتسجيل الدخول</button>
      </form>
    `;
  }

  function startForgotPassword(email = "") {
    resetEmail = String(email || "").trim();
    resetStep = "email";
    utils.refresh();
  }

  function cancelForgotPassword() {
    if (resetEmail) prefillEmail = resetEmail;
    resetStep = "";
    utils.refresh();
  }

  function filterResetOtp(input) {
    input.value = utils.englishDigits(input.value || "").replace(/[^0-9]/g, "").slice(0, 6);
  }

  async function submitForgotPassword(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const email = String(new FormData(form).get("email") || "").trim().toLowerCase();
    if (!email) return utils.toast("اكتب البريد الإلكتروني أولًا.", "err");
    utils.setLoading(button, true, "جارٍ إرسال الرمز...");
    try {
      const result = await api.forgotPassword(email);
      resetEmail = result?.email || email;
      resetStep = "verify";
      utils.toast("إذا كان البريد مسجلًا، فسيصلك رمز إعادة التعيين خلال لحظات.", "ok");
      utils.refresh();
    } catch (error) {
      utils.toast(error?.message || "تعذر إرسال رمز إعادة التعيين.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  async function resendPasswordResetCode(event) {
    const button = event?.currentTarget;
    if (!resetEmail || !button) return;
    utils.setLoading(button, true, "جارٍ إرسال الرمز...");
    try {
      await api.forgotPassword(resetEmail);
      utils.toast("إذا كان البريد مسجلًا، فسيصلك رمز جديد خلال لحظات.", "ok");
    } catch (error) {
      utils.toast(error?.message || "تعذر إعادة إرسال الرمز.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  async function submitResetPassword(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const formData = Object.fromEntries(new FormData(form));
    const code = utils.englishDigits(formData.code || "").replace(/[^0-9]/g, "");
    const newPassword = String(formData.newPassword || "");
    const confirmPassword = String(formData.confirmPassword || "");

    if (code.length !== 6) return utils.toast("اكتب رمز التحقق المكوّن من 6 أرقام.", "err");
    if (!/^[A-Za-z]/.test(newPassword)) return utils.toast("لازم كلمة المرور تبدأ بحرف إنجليزي.", "err");
    if (newPassword !== confirmPassword) return utils.toast("كلمتا المرور غير متطابقتين.", "err");

    utils.setLoading(button, true, "جارٍ تغيير كلمة المرور...");
    try {
      await api.resetPassword({ email: resetEmail, code, newPassword });
      prefillEmail = resetEmail;
      resetStep = "";
      utils.toast("تم تغيير كلمة المرور بنجاح. سجّل دخولك الآن.", "ok");
      utils.refresh();
    } catch (error) {
      utils.toast(error?.message || "تعذر إعادة تعيين كلمة المرور.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  async function loginAsGuest() {
    // Guest is an anonymous read-only access mode, not a Demo API session.
    api.setAccessToken(null);
    store.setCurrentUser(null);
    store.setGuestMode(true);

    try {
      await window.CourseHub.data.loadAllData();
      store.resetResourceFilters();
      utils.toast("أنت تتصفح كضيف باستخدام بيانات الخادم المباشر", "info");
      if (location.hash === "#home") utils.refresh();
      else location.hash = "home";
    } catch (error) {
      utils.toast(error?.message || "تعذر تحميل المحتوى من الخادم", "err");
    }
  }

  async function submitLogin(event) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    utils.setLoading(button, true, "جارٍ تسجيل الدخول...");
    verificationEmail = "";

    try {
      const formData = Object.fromEntries(new FormData(form));
      const email = String(formData.email || "").trim();
      const rememberMe = Boolean(form.elements?.rememberMe?.checked);
      const result = await api.login({
        email,
        password: String(formData.password || ""),
        rememberMe,
      });
      store.setGuestMode(false);
      if (result?.user) store.setCurrentUser(result.user);
      await window.CourseHub.data.loadAllData();
      utils.resetResourceFiltersFromUser();
      utils.toast("تم تسجيل الدخول بنجاح", "ok");
      window.CourseHub.features.auth.redirectAfterAuth();
    } catch (error) {
      if (error?.code === "email_not_verified") {
        verificationEmail = String(new FormData(form).get("email") || "").trim().toLowerCase();
        prefillEmail = verificationEmail;
        utils.refresh();
      } else {
        const resumeButton = document.getElementById("resume-registration-otp");
        if (resumeButton) resumeButton.hidden = true;
      }
      utils.toast(error.message || "فشل تسجيل الدخول", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  function resumeEmailVerification(email) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!verificationEmail || normalizedEmail !== verificationEmail) {
      verificationEmail = "";
      utils.refresh();
      return;
    }
    window.CourseHub.features.register.openEmailVerification(normalizedEmail);
  }

  function clearEmailVerificationPrompt(email) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!verificationEmail || normalizedEmail === verificationEmail) return;
    verificationEmail = "";
    const button = document.getElementById("resume-registration-otp");
    if (button) button.hidden = true;
  }

  return {
    render,
    actions: {
      submitLogin,
      resumeEmailVerification,
      clearEmailVerificationPrompt,
      loginAsGuest,
      startForgotPassword,
      cancelForgotPassword,
      filterResetOtp,
      submitForgotPassword,
      resendPasswordResetCode,
      submitResetPassword,
    },
  };
})();
