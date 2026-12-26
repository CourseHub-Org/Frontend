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

  const browserErrors = new WeakSet();
  document.addEventListener("invalid", (event) => {
    const input = event.target;
    if (!input || typeof input.setCustomValidity !== "function") return;
    const validity = input.validity;
    if (validity.customError && !browserErrors.has(input)) return;
    const field = fieldLabel(input.name || input.id);
    const message = validity.valueMissing ? `لازم تكتب أو تختار ${field}.`
      : validity.typeMismatch && input.type === "email" ? "اكتب إيميل صحيح."
      : validity.typeMismatch && input.type === "url" ? "اكتب رابط صحيح."
      : validity.tooShort || validity.tooLong ? `راجع طول ${field}.`
      : validity.rangeUnderflow || validity.rangeOverflow ? `اختار قيمة مناسبة لـ${field}.`
      : `راجع قيمة ${field} وحاول تاني.`;
    browserErrors.add(input);
    input.setCustomValidity(message);
  }, true);
  function clearBrowserError(event) {
    if (browserErrors.has(event.target)) {
      event.target.setCustomValidity("");
      browserErrors.delete(event.target);
    }
  }
  document.addEventListener("input", clearBrowserError, true);
  document.addEventListener("change", clearBrowserError, true);

  return { responseMessage, localMessage };
})();
