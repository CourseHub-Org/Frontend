/** Short terms page for CourseHub. */
window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.terms = (() => {
  function render() {
    return `
      <section class="terms-page" dir="rtl" aria-labelledby="terms-title">
        <header class="terms-heading">
          <h1 id="terms-title">شروط الاستخدام</h1>
          <p>باستخدامك CourseHub، بتوافق إنك تستخدم المنصة بمسؤولية ولأغراض تعليمية.</p>
        </header>
        <div class="terms-card card">
          <h2>استخدام CourseHub</h2>
          <p>حافظ على أمان بيانات حسابك. وما ترفعش أو تشارك أو تستخدم أي محتوى بطريقة تنتهك حقوق الآخرين أو لوائح الجامعة.</p>
          <h2>المواد المشتركة</h2>
          <p>الملفات والمواد الدراسية بيشاركها أصحابها. راجعها قبل ما تعتمد عليها، واحترم حقوق أصحاب المحتوى وأي شروط أو قيود على استخدامه.</p>
          <h2>الروابط الخارجية</h2>
          <p>ممكن CourseHub يوصّلك لمواقع تانية، من ضمنها BleEye. كل موقع مسؤول عن محتواه وشروط استخدامه.</p>
          <h2>عندك سؤال؟</h2>
          <p>لو عندك أي استفسار عن الشروط، <a href="#contact">تواصل مع فريق BleEye</a>.</p>
        </div>
      </section>`;
  }

  return { render };
})();
