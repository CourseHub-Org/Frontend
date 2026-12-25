/**
 * Feature: Home
 * CourseHub academic resource library landing page.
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
      <section class="hero relative overflow-hidden rounded-3xl">
        <div class="relative grid md:grid-cols-[1.25fr_.75fr] gap-8 items-center">
          <div>
            <div class="hero__eyebrow">
              <img src="assets/coursehub-logo.webp?v=brand-3" alt="" aria-hidden="true" class="w-5 h-5 object-contain" />
              <span>منصة مستقلة للموارد الدراسية</span>
            </div>
            <h1 class="text-3xl md:text-4xl font-extrabold mt-4 leading-tight text-white">
              ${user ? `أهلاً ${firstName}، ` : ""}مساحتك الدراسية <span class="text-[#FFB07C]">CourseHub</span>
            </h1>
            <p class="mt-3 text-sm md:text-base text-white/80 max-w-xl leading-relaxed">
              تصفّح مقرراتك حسب التخصص والمستوى الدراسي، واطّلع على المحاضرات والملخصات والامتحانات السابقة في مكان واحد.
            </p>
            <div class="mt-6 flex flex-wrap gap-2.5">
              <a href="#subjects" class="btn-accent">${icon("menu_book")} تصفّح المواد</a>
              <a href="#resources" class="btn-hero-ghost">${icon("search")} مكتبة الملفات</a>
              ${!user ? `<a href="#auth" class="btn-hero-ghost">${icon("login")} تسجيل الدخول</a>` : ""}
            </div>
          </div>

          <div>
            <img class="winter-hero-art" src="assets/winter-landscape.svg" alt="" aria-hidden="true" />
            <p class="winter-greeting">أجواء شتوية دافية · بالتوفيق في الامتحانات ❄</p>
            <div class="grid grid-cols-2 gap-3">
            <div class="hero-stat">
              <div class="hero-stat__value">${state.subjects.length}</div>
              <div class="hero-stat__label">مقرر دراسي</div>
            </div>
            <div class="hero-stat">
              <div class="hero-stat__value">${state.resources.length}</div>
              <div class="hero-stat__label">ملف PDF</div>
            </div>
            <div class="hero-stat">
              <div class="hero-stat__value">4</div>
              <div class="hero-stat__label">تخصص أكاديمي</div>
            </div>
            <div class="hero-stat">
              <div class="hero-stat__value">4</div>
              <div class="hero-stat__label">مستويات دراسية</div>
            </div>
            </div>
          </div>
        </div>
      </section>

      <div class="mt-7 grid md:grid-cols-3 gap-4">
        <a href="#subjects" class="card feature-card">
          <div class="feature-card__icon feature-card__icon--navy">${icon("account_tree")}</div>
          <h3 class="font-bold text-p mt-3">مقررات حسب التخصص</h3>
          <p class="text-xs text-mu mt-1.5 leading-relaxed">تنظيم واضح للمواد حسب التخصص والسنة والفصل الدراسي.</p>
        </a>
        <a href="#resources" class="card feature-card">
          <div class="feature-card__icon feature-card__icon--blue">${icon("description")}</div>
          <h3 class="font-bold text-p mt-3">محاضرات وملخصات وامتحانات</h3>
          <p class="text-xs text-mu mt-1.5 leading-relaxed">ابحث بسرعة وعاين ملفات PDF أو نزّلها مباشرة للمذاكرة.</p>
        </a>
        <a href="${store.canUpload() ? (store.isAdmin() ? "#admin" : "#upload") : "#auth"}" class="card feature-card">
          <div class="feature-card__icon feature-card__icon--orange">${icon("upload_file")}</div>
          <h3 class="font-bold text-p mt-3">${store.isAdmin() ? "رفع الملفات كمسؤول" : "ساهم مع دفعتك"}</h3>
          <p class="text-xs text-mu mt-1.5 leading-relaxed">${store.isAdmin() ? "أضف المحاضرات والملخصات والامتحانات إلى مكتبة CourseHub." : "شارك ملخصاتك وامتحاناتك السابقة ليستفيد منها الطلاب."}</p>
        </a>
      </div>
      ${window.CourseHub.ui.pdfToolsHtml()}
    `;
  }

  return { render, actions: {} };
})();
