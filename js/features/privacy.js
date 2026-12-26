/** Short privacy page for CourseHub. */
window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.privacy = (() => {
  function render() {
    return `
      <section class="terms-page" dir="rtl" aria-labelledby="privacy-title">
        <header class="terms-heading">
          <h1 id="privacy-title">الخصوصية</h1>
          <p>بنحترم خصوصيتك وبنستخدم البيانات اللي بتقدمها عشان CourseHub يشتغل ويوفرلك خدماته.</p>
        </header>
        <div class="terms-card card">
          <h2>البيانات اللي بنستخدمها</h2>
          <p>لما تعمل حساب، بنستخدم بيانات الحساب الأساسية زي الاسم والبريد الإلكتروني وبيانات الدراسة اللي بتضيفها، عشان تسجيل الدخول وعرض الخدمات المناسبة ليك.</p>
          <h2>الملفات والتفاعلات</h2>
          <p>الملفات والروابط اللي بتشاركها، وأسئلتك وتقييماتك وبلاغاتك، بتظهر للمستخدمين أو المسؤولين حسب طبيعة كل خدمة وصلاحيات الحساب.</p>
          <h2>حماية الحساب</h2>
          <p>حافظ على سرية بيانات تسجيل الدخول، واستخدم المنصة من حسابك الشخصي. لو لاحظت نشاط مش بتاعك، بلّغ فريق CourseHub.</p>
          <h2>روابط خارجية</h2>
          <p>بعض الملفات أو الروابط ممكن تفتح خدمات خارج CourseHub. استخدام الخدمات دي بيخضع لسياسات الخصوصية الخاصة بيها.</p>
          <h2>استفسار أو طلب</h2>
          <p>لو عندك سؤال عن بياناتك أو خصوصيتك، <a href="#contact">تواصل مع فريق CourseHub</a>.</p>
        </div>
      </section>`;
  }

  return { render };
})();
