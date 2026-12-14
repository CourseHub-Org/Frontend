/**
 * Feature: Home
 * Landing page view.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.home = (() => {
  const { escapeHtml: e, icon } = window.CourseHub.utils;
  const store = window.CourseHub.store;

  function render() {
    const user = store.getCurrentUser();
    const state = store.getState();
    const firstName = e(user?.fullName?.split(" ")[0] || "طالب");

    return `
      <section class="hero relative overflow-hidden rounded-2xl">
        <div class="absolute inset-0 opacity-40 pointer-events-none"
          style="background-image:radial-gradient(circle at 15% 20%,rgba(255,255,255,.35),transparent 40%),radial-gradient(circle at 85% 80%,rgba(255,255,255,.18),transparent 40%)"></div>
        <div class="relative grid md:grid-cols-[1.2fr_.8fr] gap-6 items-center">
          <div>
            <span class="tag !text-p !bg-white/25">${user ? `مرحباً ${firstName}` : "مرحباً بك"}</span>
            <h1 class="text-3xl md:text-4xl font-extrabold mt-3">كل مصادرك الدراسية<br>في مكان واحد</h1>
            <p class="mt-3 text-sm md:text-base text-mu max-w-xl">
              تصفّح المواد حسب التخصص والسنة والفصل، وابحث في الملفات، وارفع ملاحظاتك أو امتحاناتك السابقة.
            </p>
            <div class="mt-5 flex flex-wrap gap-2">
              <a href="#subjects" class="btn">${icon("book")} تصفّح المواد</a>
              <a href="#resources" class="btn2">${icon("search")} ابحث في الملفات</a>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="card !bg-white/20"><div class="text-3xl font-extrabold text-p">${state.subjects.length}</div><div class="text-xs text-mu">مادة متاحة</div></div>
            <div class="card !bg-white/20"><div class="text-3xl font-extrabold text-p">${state.resources.length}</div><div class="text-xs text-mu">ملف متاح</div></div>
            <div class="card !bg-white/20"><div class="text-3xl font-extrabold text-p">${state.specializations.length}</div><div class="text-xs text-mu">تخصص</div></div>
            <div class="card !bg-white/20"><div class="text-3xl font-extrabold text-p">4</div><div class="text-xs text-mu">سنوات دراسية</div></div>
          </div>
        </div>
      </section>

      <div class="mt-6 grid md:grid-cols-3 gap-4">
        <div class="card"><div class="text-p mb-2">${icon("book")}</div><h3 class="font-bold">نظّم حسب التخصص</h3><p class="text-xs text-mu mt-1">اختر تخصصك وسنة دراستك لتظهر لك المواد والملفات المناسبة.</p></div>
        <div class="card"><div class="text-p mb-2">${icon("search")}</div><h3 class="font-bold">ابحث بسرعة</h3><p class="text-xs text-mu mt-1">ابحث في عناوين الملفات أو المواد أو أوصافها.</p></div>
        <div class="card"><div class="text-p mb-2">${icon("upload")}</div><h3 class="font-bold">شارك ملفاتك</h3><p class="text-xs text-mu mt-1">ارفع ملف PDF بعد تسجيل الدخول لمساعدة زملائك.</p></div>
      </div>
    `;
  }

  return { render, actions: {} };
})();
