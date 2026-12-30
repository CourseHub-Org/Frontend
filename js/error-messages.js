/* Egyptian Arabic messages for API and browser form errors. */
window.CourseHub = window.CourseHub || {};

window.CourseHub.errorMessages = (() => {
  const messages = {
    validation_failed: "راجع البيانات اللي كتبتها وحاول تاني.",
    invalid_credentials: "الإيميل أو كلمة المرور مش صح.",
    email_taken: "الإيميل ده متسجل قبل كده.",
    student_code_taken: "الكود الجامعي ده متسجل قبل كده.",
    email_not_verified: "أكد إيميلك الأول عشان تقدر تسجل دخول.",
    gmail_required: "استخدم إيميل Gmail للحساب ده.",
    email_blacklisted: "الإيميل ده مش متاح للتسجيل.",
    account_disabled: "الحساب ده متوقف حاليًا.",
    account_banned: "الحساب ده محظور.",
    ip_banned: "العملية دي مش متاحة من الشبكة الحالية.",
    locked_out: "المحاولات كتير. استنى شوية وحاول تاني.",
    registration_otp_invalid: "رمز التأكيد مش صح. راجعه وحاول تاني.",
    registration_otp_expired: "رمز التأكيد انتهت صلاحيته. اطلب رمز جديد.",
    registration_otp_locked: "محاولات التأكيد كتير. اطلب رمز جديد.",
    password_reset_otp_invalid: "رمز إعادة التعيين مش صح أو انتهت صلاحيته. راجعه وحاول تاني.",
    password_reset_otp_expired: "رمز إعادة التعيين انتهت صلاحيته. اطلب رمز جديد.",
    password_reset_otp_locked: "محاولات إعادة التعيين كتير. اطلب رمز جديد.",
    email_delivery_unavailable: "مش قادرين نبعت رمز التأكيد دلوقتي. حاول بعد شوية.",
    refresh_token_invalid: "جلستك انتهت. سجّل الدخول تاني.",
    unauthorized: "سجّل الدخول الأول عشان تكمل.",
    auth_required: "سجّل الدخول الأول عشان تكمل.",
    forbidden: "مش عندك صلاحية تعمل العملية دي.",
    google_not_configured: "تسجيل الدخول بجوجل مش متاح دلوقتي.",
    google_token_invalid: "مقدرناش نأكد تسجيل الدخول بجوجل. حاول تاني.",
    subject_not_found: "المادة دي مش موجودة أو مش متاحة.",
    specialization_not_found: "التخصص ده مش موجود أو مش متاح.",
    profile_not_found: "البروفايل ده مش موجود.",
    resource_not_found: "الملف ده مش موجود.",
    not_found: "الحاجة اللي بتدور عليها مش موجودة.",
    subject_code_taken: "كود المادة ده مستخدم قبل كده.",
    specialization_code_taken: "كود التخصص ده مستخدم قبل كده.",
    specialization_in_use: "التخصص ده مستخدم حاليًا. تقدر توقفه بدل ما تحذفه.",
    duplicate_resource: "الملف أو الرابط ده موجود قبل كده في نفس المادة.",
    duplicate_resource_title: "فيه ملف بنفس العنوان في المادة دي. اختار عنوان مختلف.",
    file_required: "اختار ملف مش فاضي الأول.",
    file_too_large: "حجم الملف أو مساحة الرفع المتاحة مش كفاية. راجع الحجم وحاول تاني.",
    unsupported_file_type: "نوع الملف مش مدعوم. اختار PDF أو HTML أو صورة مدعومة.",
    invalid_pdf_signature: "الملف مش ظاهر إنه PDF صالح. اختار ملف تاني.",
    file_missing: "الملف مش موجود في التخزين حاليًا.",
    invalid_sort_order: "اختار ترتيب صحيح للملفات.",
    rate_limited: "عملت طلبات كتير. استنى شوية وحاول تاني.",
    already_cohort_admin: "الطالب ده أدمن دفعة بالفعل.",
    cannot_change_own_role: "مينفعش تغيّر صلاحيتك بالطريقة دي.",
    not_cohort_super_admin: "الحساب ده مش في الصلاحية المطلوبة للعملية دي.",
    recipient_not_found: "مفيش حساب مسجل بالإيميل ده.",
    recipient_disabled: "الحساب ده موقوف أو محظور حاليًا.",
    invalid_target_email: "اكتب إيميل Gmail صحيح للحساب المستهدف.",
    profile_change_pending: "عندك طلب تعديل بيانات مستني موافقة الأدمن بالفعل.",
    profile_change_not_found: "طلب تعديل البيانات مش موجود.",
    profile_change_already_reviewed: "الطلب ده اتراجع قبل كده.",
    internal_error: "حصلت مشكلة في الخادم. حاول تاني بعد شوية."
  };

  const fields = {
    fullname: "الاسم", email: "الإيميل", password: "كلمة المرور", currentpassword: "كلمة المرور الحالية",
    newpassword: "كلمة المرور الجديدة", studentcode: "الكود الجامعي", enrollmentyear: "سنة الالتحاق",
    specializationid: "التخصص", subjectid: "المادة", title: "العنوان", description: "الوصف",
    category: "النوع", academicyear: "السنة", file: "الملف", url: "الرابط", externalurl: "رابط Drive",
    parentresourceid: "الملف الأصلي", code: "الكود", name: "الاسم", message: "الرسالة", token: "الرمز"
  };
  const fieldLabel = (key) => fields[String(key).replace(/^\$\.?/, "").split(".").pop().toLowerCase()] || "البيانات";
  const arabic = (text) => /[\u0600-\u06ff]/.test(String(text || ""));

  function validationDetail(key, value) {
    const text = String(value || "");
    if (arabic(text)) return text;
    const field = fieldLabel(key);
    if (/first two|last two|first 2|last 2/i.test(text)) return "أول رقمين في الكود الجامعي لازم يطابقوا آخر رقمين من سنة الالتحاق.";
    if (/start with an English letter/i.test(text)) return "كلمة المرور لازم تبدأ بحرف إنجليزي.";
    if (/letters and spaces only/i.test(text)) return "الاسم يقبل حروف ومسافات بس.";
    if (/full name must contain letters, numbers and spaces/i.test(text)) return "اكتب اسمًا فيه حرف واحد على الأقل، وممكن تضيف أرقام ومسافات.";
    if (/gmail/i.test(text)) return "اكتب إيميل Gmail صحيح.";
    if (/email address|email format|valid email/i.test(text)) return "اكتب إيميل صحيح.";
    if (/specialization/i.test(text)) return "راجع اختيار التخصص حسب سنتك الدراسية.";
    if (/must not be empty|required|is required/i.test(text)) return `لازم تكتب أو تختار ${field}.`;
    if (/length|at least|at most|maximum|minimum/i.test(text)) return `راجع طول ${field} والحدود المطلوبة.`;
    if (/between|range/i.test(text)) return `اختار قيمة مناسبة لـ${field}.`;
    return `راجع قيمة ${field} وحاول تاني.`;
  }

  function responseMessage(status, error, payload) {
    const fallback = { 400: "راجع البيانات اللي كتبتها وحاول تاني.", 401: "سجّل الدخول تاني عشان تكمل.",
      403: "مش عندك صلاحية تعمل العملية دي.", 404: "الحاجة المطلوبة مش موجودة.",
      409: "البيانات دي موجودة قبل كده أو فيها تعارض.", 413: "حجم الملف أكبر من المسموح.",
      415: "نوع الملف مش مدعوم.", 429: messages.rate_limited };
    const base = messages[error?.code] || (arabic(error?.message) ? error.message : null)
      || (arabic(payload?.message) ? payload.message : null) || fallback[status] || messages.internal_error;
    if (error?.code !== "validation_failed" || !error.details || typeof error.details !== "object") return base;
    const details = Object.entries(error.details).flatMap(([key, values]) =>
      (Array.isArray(values) ? values : [values]).map(value => validationDetail(key, value)));
    return [...new Set(details)].slice(0, 3).join(" · ") || base;
  }

  function localMessage(message) {
    return arabic(message) ? String(message) : "حصلت مشكلة. حاول تاني بعد شوية.";
  }

  function validationMessage(input) {
    const validity = input.validity;
    const field = fieldLabel(input.name || input.id);
    if (validity.customError && input.validationMessage) return input.validationMessage;
    if (validity.valueMissing) return `لازم تكتب أو تختار ${field}.`;
    if (validity.typeMismatch && input.type === "email") return "اكتب إيميل صحيح.";
    if (validity.typeMismatch && input.type === "url") return "اكتب رابط صحيح.";
    if (validity.patternMismatch && input.name === "email") return "اكتب عنوان Gmail صحيح.";
    if (validity.patternMismatch && input.name === "studentCode") return "الكود الجامعي لازم يتكوّن من 8 أرقام فقط.";
    if (validity.patternMismatch) return `راجع صيغة ${field}.`;
    if (validity.tooShort || validity.tooLong) return `راجع طول ${field}.`;
    if (validity.rangeUnderflow || validity.rangeOverflow || validity.stepMismatch) return `اختار قيمة مناسبة لـ${field}.`;
    if (validity.badInput) return `راجع قيمة ${field}.`;
    return `راجع قيمة ${field} وحاول تاني.`;
  }

  function validationAnchor(input) {
    return input.closest(".ch-dropdown, .password-field") || input;
  }

  let fieldErrorId = 0;
  function addDescribedBy(element, id) {
    const ids = new Set((element.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
    ids.add(id);
    element.setAttribute("aria-describedby", [...ids].join(" "));
  }

  function removeDescribedBy(element, id) {
    const ids = (element.getAttribute("aria-describedby") || "").split(/\s+/).filter(value => value && value !== id);
    if (ids.length) element.setAttribute("aria-describedby", ids.join(" "));
    else element.removeAttribute("aria-describedby");
  }

  function showFieldError(input) {
    const anchor = validationAnchor(input);
    if (!anchor?.parentElement) return;
    const message = validationMessage(input);
    let error = anchor.nextElementSibling;
    if (!error?.classList.contains("field-error")) {
      error = document.createElement("div");
      error.className = "field-error";
      error.setAttribute("role", "alert");
      anchor.insertAdjacentElement("afterend", error);
    }
    if (!error.id) error.id = `field-error-${++fieldErrorId}`;
    error.textContent = message;
    input.setAttribute("aria-invalid", "true");
    addDescribedBy(input, error.id);
    const trigger = input.closest(".ch-dropdown")?.querySelector(".ch-dropdown__trigger");
    if (trigger) {
      trigger.classList.add("is-invalid");
      trigger.setAttribute("aria-invalid", "true");
      addDescribedBy(trigger, error.id);
    }
  }

  document.addEventListener("invalid", (event) => {
    const input = event.target;
    if (!input || !input.validity) return;
    event.preventDefault();
    showFieldError(input);
  }, true);

  function clearFieldError(event) {
    const input = event.target;
    if (!input || !input.validity) return;
    const anchor = validationAnchor(input);
    const error = anchor?.nextElementSibling;
    if (!error?.classList.contains("field-error") && input.getAttribute("aria-invalid") !== "true") return;
    if (error?.classList.contains("field-error")) {
      removeDescribedBy(input, error.id);
      error.remove();
    }
    input.removeAttribute("aria-invalid");
    const trigger = input.closest(".ch-dropdown")?.querySelector(".ch-dropdown__trigger");
    if (trigger) {
      trigger.classList.remove("is-invalid");
      trigger.removeAttribute("aria-invalid");
      if (error?.id) removeDescribedBy(trigger, error.id);
    }
  }
  document.addEventListener("input", clearFieldError, true);
  document.addEventListener("change", clearFieldError, true);

  return { responseMessage, localMessage };
})();
