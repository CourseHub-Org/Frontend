/**
 * Feature: Home
 * CourseHub academic resource library landing page.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.home = (() => {
  const { escapeHtml: e, icon } = window.CourseHub.utils;
  const store = window.CourseHub.store;

  function openCategory(category = "all") {
    store.resetResourceFilters();
    store.resourceFilters.category = category;
    location.hash = "resources";
  }

  function render() {
    const user = store.getCurrentUser();
    const state = store.getState();
    const firstName = e(user?.fullName?.split(" ")[0] || "طالب");

    return `
      <section class="hero relative overflow-hidden rounded-3xl">
        <svg class="hero__mesh" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="ch-mesh-line" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.32" />
              <stop offset="100%" stop-color="#9cecff" stop-opacity="0.06" />
            </linearGradient>
          </defs>
          <g stroke="url(#ch-mesh-line)" stroke-width="1" fill="none">
            <path d="M-40 120 L180 60 L340 180 L540 90 L760 210 L980 80 L1240 160" />
            <path d="M-20 300 L160 240 L380 340 L600 220 L840 310 L1080 200 L1240 280" />
            <path d="M180 60 L160 240 L340 180 L380 340" />
            <path d="M760 210 L840 310 L980 80 L1080 200" />
          </g>
          <g fill="#7dd3fc" fill-opacity="0.45">
            <circle cx="180" cy="60" r="3" />
            <circle cx="340" cy="180" r="2.5" />
            <circle cx="540" cy="90" r="2" />
            <circle cx="760" cy="210" r="2.5" />
            <circle cx="980" cy="80" r="3" />
            <circle cx="160" cy="240" r="2.5" />
            <circle cx="380" cy="340" r="2" />
            <circle cx="840" cy="310" r="2.5" />
            <circle cx="1080" cy="200" r="2" />
          </g>
        </svg>

        <div class="hero__inner">
          <div class="hero__copy">
            <div class="hero__eyebrow">
              <img src="assets/coursehub-logo.webp?v=brand-3" alt="" aria-hidden="true" class="w-4 h-4 object-contain" />
              <span>منصة مستقلة للموارد الدراسية</span>
            </div>
            <h1 class="hero__title">
              <span data-home-greeting>${user ? `أهلاً ${firstName}` : ""}</span><span data-home-badge>${window.CourseHub.roleBadges.badge(user)}</span><span data-home-punctuation>${user ? "، " : ""}</span>مساحتك الدراسية <span class="hero__brand">CourseHub</span>
            </h1>
            <p class="hero__subtitle">
              تصفّح مقرراتك حسب التخصص والمستوى الدراسي، واطّلع على المحاضرات والملخصات والامتحانات السابقة في مكان واحد.
            </p>
            <div class="hero__actions">
              <a href="#subjects" class="btn-hero-primary">${icon("menu_book")} <span>تصفّح المواد</span> ${icon("chevron_left")}</a>
              <a href="#resources" class="btn-hero-ghost">${icon("search")} <span>مكتبة الملفات</span></a>
            </div>
          </div>

          <div class="hero__visual">
            <div class="hero-stats-grid" aria-label="إحصائيات المنصة">
              <div class="hero-stat">
                <span class="hero-stat__icon" aria-hidden="true">${icon("menu_book")}</span>
                <div class="hero-stat__value" data-home-stat="subjects">${state.subjects.length}</div>
                <div class="hero-stat__label">مقرر دراسي</div>
              </div>
              <div class="hero-stat">
                <span class="hero-stat__icon" aria-hidden="true">${icon("description")}</span>
                <div class="hero-stat__value" data-home-stat="resources">${state.resources.length}</div>
                <div class="hero-stat__label">ملف</div>
              </div>
              <div class="hero-stat">
                <span class="hero-stat__icon" aria-hidden="true">${icon("account_tree")}</span>
                <div class="hero-stat__value">4</div>
                <div class="hero-stat__label">تخصص أكاديمي</div>
              </div>
              <div class="hero-stat">
                <span class="hero-stat__icon" aria-hidden="true">${icon("school")}</span>
                <div class="hero-stat__value">4</div>
                <div class="hero-stat__label">مستويات دراسية</div>
              </div>
            </div>

            <div class="hero-art" aria-hidden="true">
              <svg viewBox="0 0 320 260" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="ch-pad-top" x1="40" y1="150" x2="280" y2="230" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#1e4d92" />
                    <stop offset="0.5" stop-color="#123a78" />
                    <stop offset="1" stop-color="#0b2447" />
                  </linearGradient>
                  <linearGradient id="ch-pad-side" x1="40" y1="190" x2="280" y2="245" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#0a254d" />
                    <stop offset="1" stop-color="#061630" />
                  </linearGradient>
                  <linearGradient id="ch-rim" x1="40" y1="155" x2="280" y2="215" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#38bdf8" stop-opacity="0.9" />
                    <stop offset="0.5" stop-color="#9cecff" stop-opacity="0.95" />
                    <stop offset="1" stop-color="#FFB07C" stop-opacity="0.7" />
                  </linearGradient>
                  <linearGradient id="ch-glow" x1="160" y1="20" x2="160" y2="230" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#08aee2" stop-opacity="0.52" />
                    <stop offset="1" stop-color="#0759c7" stop-opacity="0" />
                  </linearGradient>
                  <linearGradient id="ch-screen-bg" x1="90" y1="44" x2="220" y2="176" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#0d2f66" />
                    <stop offset="1" stop-color="#081c3d" />
                  </linearGradient>
                  <linearGradient id="ch-glass-card" x1="0" y1="0" x2="90" y2="110" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#ffffff" stop-opacity="0.96" />
                    <stop offset="1" stop-color="#e6f4ff" stop-opacity="0.88" />
                  </linearGradient>
                  <linearGradient id="ch-cyan-doc" x1="0" y1="0" x2="76" y2="96" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#e0f9ff" stop-opacity="0.95" />
                    <stop offset="1" stop-color="#38bdf8" stop-opacity="0.65" />
                  </linearGradient>
                  <linearGradient id="ch-peach-badge" x1="0" y1="0" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                    <stop stop-color="#ffc79e" />
                    <stop offset="1" stop-color="#ff995d" />
                  </linearGradient>
                  <filter id="ch-soft-shadow" x="-20%" y="-20%" width="140%" height="150%">
                    <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#061630" flood-opacity="0.42" />
                  </filter>
                </defs>

                <!-- Ambient glowing aura + dashed orbit ring -->
                <ellipse cx="160" cy="186" rx="126" ry="52" fill="url(#ch-glow)" />
                <ellipse cx="160" cy="186" rx="122" ry="44" stroke="#7dd3fc" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="6 6" />

                <!-- 3D Isometric glass platform -->
                <polygon points="160,236 276,184 276,193 160,245" fill="url(#ch-pad-side)" />
                <polygon points="160,236 44,184 44,193 160,245" fill="#0d3166" />
                <polygon points="160,136 276,184 160,236 44,184" fill="url(#ch-pad-top)" stroke="url(#ch-rim)" stroke-width="1.6" />
                <polygon points="160,148 256,184 160,224 64,184" fill="#0759c7" fill-opacity="0.28" stroke="#9cecff" stroke-opacity="0.24" stroke-width="1" />

                <!-- Subtle platform grid lines -->
                <path d="M112 166 L208 204 M208 166 L112 204" stroke="#9cecff" stroke-opacity="0.16" stroke-width="1" />

                <!-- Floating back cyan lecture card -->
                <g class="hero-art__doc-back" filter="url(#ch-soft-shadow)">
                  <g transform="translate(88, 36) rotate(-9)">
                    <rect x="0" y="0" width="84" height="106" rx="12" fill="url(#ch-cyan-doc)" stroke="#e0f9ff" stroke-opacity="0.8" stroke-width="1.4" />
                    <rect x="12" y="14" width="34" height="8" rx="4" fill="#0759c7" fill-opacity="0.7" />
                    <circle cx="66" cy="18" r="6" fill="#0759c7" fill-opacity="0.28" />
                    <rect x="12" y="34" width="58" height="5.5" rx="2.7" fill="#0759c7" fill-opacity="0.38" />
                    <rect x="12" y="46" width="48" height="5.5" rx="2.7" fill="#0759c7" fill-opacity="0.28" />
                    <rect x="12" y="58" width="54" height="5.5" rx="2.7" fill="#0759c7" fill-opacity="0.28" />
                    <rect x="12" y="74" width="36" height="14" rx="7" fill="#0759c7" fill-opacity="0.85" />
                    <rect x="20" y="79" width="20" height="4" rx="2" fill="#e0f9ff" />
                  </g>
                </g>

                <!-- Center dark-glass dashboard tablet -->
                <g class="hero-art__tablet" filter="url(#ch-soft-shadow)">
                  <rect x="108" y="54" width="108" height="132" rx="14" fill="url(#ch-screen-bg)" stroke="#7dd3fc" stroke-opacity="0.6" stroke-width="1.6" />
                  <rect x="118" y="66" width="88" height="108" rx="8" fill="#0a254d" stroke="#38bdf8" stroke-opacity="0.25" stroke-width="1" />
                  <!-- mini header dots -->
                  <circle cx="129" cy="77" r="2.6" fill="#FFB07C" />
                  <circle cx="137" cy="77" r="2.6" fill="#38bdf8" />
                  <circle cx="145" cy="77" r="2.6" fill="#9cecff" />
                  <rect x="172" y="74" width="24" height="6" rx="3" fill="#08aee2" fill-opacity="0.55" />
                  <!-- mini chart bars -->
                  <rect x="128" y="96" width="68" height="28" rx="6" fill="#0759c7" fill-opacity="0.32" />
                  <rect x="136" y="110" width="7" height="10" rx="2" fill="#38bdf8" />
                  <rect x="148" y="103" width="7" height="17" rx="2" fill="#9cecff" />
                  <rect x="160" y="107" width="7" height="13" rx="2" fill="#08aee2" />
                  <rect x="172" y="100" width="7" height="20" rx="2" fill="#FFB07C" />
                  <rect x="184" y="105" width="7" height="15" rx="2" fill="#38bdf8" />
                  <!-- content lines -->
                  <rect x="128" y="134" width="52" height="5.5" rx="2.7" fill="#e0f2fe" fill-opacity="0.7" />
                  <rect x="128" y="145" width="64" height="4.5" rx="2.2" fill="#7dd3fc" fill-opacity="0.4" />
                  <rect x="128" y="155" width="44" height="4.5" rx="2.2" fill="#7dd3fc" fill-opacity="0.3" />
                </g>

                <!-- Front floating white summary/PDF card -->
                <g class="hero-art__doc-front" filter="url(#ch-soft-shadow)">
                  <g transform="translate(172, 72) rotate(7)">
                    <rect x="0" y="0" width="78" height="98" rx="12" fill="url(#ch-glass-card)" stroke="#ffffff" stroke-width="1.4" />
                    <rect x="12" y="14" width="32" height="13" rx="6.5" fill="url(#ch-peach-badge)" />
                    <rect x="18" y="18.5" width="20" height="4" rx="2" fill="#10233e" fill-opacity="0.7" />
                    <rect x="12" y="36" width="54" height="6" rx="3" fill="#0759c7" />
                    <rect x="12" y="48" width="48" height="4.5" rx="2.2" fill="#cbd5e1" />
                    <rect x="12" y="58" width="52" height="4.5" rx="2.2" fill="#cbd5e1" />
                    <rect x="12" y="68" width="34" height="4.5" rx="2.2" fill="#cbd5e1" />
                    <rect x="12" y="81" width="26" height="6" rx="3" fill="#08aee2" />
                    <circle cx="62" cy="84" r="5" fill="#15803d" fill-opacity="0.2" />
                    <circle cx="62" cy="84" r="2.5" fill="#15803d" />
                  </g>
                </g>

                <!-- Left 3D stacked books -->
                <g class="hero-art__books-left" filter="url(#ch-soft-shadow)">
                  <g transform="translate(30, 128)">
                    <!-- bottom book -->
                    <rect x="0" y="32" width="60" height="15" rx="4" fill="#1d4ed8" stroke="#93c5fd" stroke-width="0.9" />
                    <rect x="4" y="35" width="52" height="3" rx="1.5" fill="#dbeafe" fill-opacity="0.6" />
                    <!-- middle book -->
                    <rect x="6" y="17" width="56" height="14" rx="4" fill="#08aee2" />
                    <rect x="10" y="20" width="48" height="2.8" rx="1.4" fill="#e0f9ff" fill-opacity="0.75" />
                    <!-- top book -->
                    <rect x="10" y="3" width="50" height="13" rx="4" fill="#FFB07C" />
                    <rect x="14" y="6" width="42" height="2.6" rx="1.3" fill="#fff7ed" fill-opacity="0.75" />
                  </g>
                </g>

                <!-- Right floating graduation/achievement pill -->
                <g class="hero-art__badge" filter="url(#ch-soft-shadow)">
                  <g transform="translate(226, 26)">
                    <circle cx="22" cy="22" r="20" fill="url(#ch-peach-badge)" stroke="#fff7ed" stroke-opacity="0.8" stroke-width="1.4" />
                    <path d="M22 12 L33 17.5 L22 23 L11 17.5 Z" fill="#10233e" />
                    <path d="M15 20.5 V26 C15 28 18 29.8 22 29.8 C26 29.8 29 28 29 26 V20.5" stroke="#10233e" stroke-width="2" fill="none" stroke-linecap="round" />
                  </g>
                </g>

                <!-- Floating glowing sparkles & nodes -->
                <g class="hero-art__particles">
                  <circle cx="56" cy="76" r="4.5" fill="#9cecff" />
                  <circle cx="72" cy="52" r="2.8" fill="#38bdf8" fill-opacity="0.8" />
                  <circle cx="272" cy="96" r="3.5" fill="#FFB07C" />
                  <circle cx="282" cy="142" r="2.6" fill="#9cecff" fill-opacity="0.75" />
                  <circle cx="44" cy="112" r="2.2" fill="#FFB07C" fill-opacity="0.85" />
                  <path d="M62 28 L64 34 L70 36 L64 38 L62 44 L60 38 L54 36 L60 34 Z" fill="#e0f9ff" fill-opacity="0.9" />
                  <path d="M276 54 L277.5 58 L281.5 59.5 L277.5 61 L276 65 L274.5 61 L270.5 59.5 L274.5 58 Z" fill="#FFB07C" fill-opacity="0.9" />
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>

      <section class="home-portals" aria-label="أقسام المنصة الرئيسية">
        <div class="home-portals__head">
          <h2 class="home-portals__title">استكشف أقسام المنصة</h2>
          <div class="home-portals__pills" aria-label="تصفّح سريع حسب النوع">
            <button type="button" class="home-pill is-active" onclick="App.openHomeCategory('all')">الكل</button>
            <button type="button" class="home-pill" onclick="App.openHomeCategory('LectureNotes')">محاضرات</button>
            <button type="button" class="home-pill" onclick="App.openHomeCategory('Summary')">ملخصات</button>
            <button type="button" class="home-pill" onclick="App.openHomeCategory('PreviousExam')">امتحانات</button>
          </div>
        </div>

        <div class="home-portals__grid">
          <a href="#subjects" class="card home-portal-card home-portal-card--blue">
            <div class="home-portal-card__icon home-portal-card__icon--blue" aria-hidden="true">${icon("menu_book")}</div>
            <h3 class="home-portal-card__title">المواد الدراسية</h3>
            <p class="home-portal-card__desc">المقررات منظمة حسب التخصص والفرقة والترم.</p>
            <span class="home-portal-card__cta">
              <span>تصفّح المواد</span>
              <span class="home-portal-card__arrow" aria-hidden="true">${icon("chevron_left")}</span>
            </span>
          </a>

          <a href="#resources" class="card home-portal-card home-portal-card--cyan">
            <div class="home-portal-card__icon home-portal-card__icon--cyan" aria-hidden="true">${icon("description")}</div>
            <h3 class="home-portal-card__title">مكتبة الملفات</h3>
            <p class="home-portal-card__desc">محاضرات وملخصات وامتحانات جاهزة للمعاينة.</p>
            <span class="home-portal-card__cta">
              <span>افتح المكتبة</span>
              <span class="home-portal-card__arrow" aria-hidden="true">${icon("chevron_left")}</span>
            </span>
          </a>

          <a href="#tools" class="card home-portal-card home-portal-card--peach">
            <div class="home-portal-card__icon home-portal-card__icon--peach" aria-hidden="true">${icon("picture_as_pdf")}</div>
            <h3 class="home-portal-card__title">أدوات الـ PDF</h3>
            <p class="home-portal-card__desc">دمج وتقسيم وضغط ملفاتك من المتصفح.</p>
            <span class="home-portal-card__cta">
              <span>جرّب الأدوات</span>
              <span class="home-portal-card__arrow" aria-hidden="true">${icon("chevron_left")}</span>
            </span>
          </a>

          <a href="#leaderboard" class="card home-portal-card home-portal-card--navy">
            <div class="home-portal-card__icon home-portal-card__icon--navy" aria-hidden="true">${icon("emoji_events")}</div>
            <h3 class="home-portal-card__title">ترتيب الطلاب</h3>
            <p class="home-portal-card__desc">لوحة المتصدرين ونقاط المساهمات المفيدة.</p>
            <span class="home-portal-card__cta">
              <span>شاهد الترتيب</span>
              <span class="home-portal-card__arrow" aria-hidden="true">${icon("chevron_left")}</span>
            </span>
          </a>
        </div>

        <a href="${store.canUpload() ? (store.isAdmin() ? "#admin" : "#upload") : "#auth"}" class="card home-cta-band">
          <div class="home-cta-band__info">
            <span class="home-portal-card__icon home-portal-card__icon--peach home-cta-band__icon" aria-hidden="true">${icon("upload_file")}</span>
            <div>
              <h3 class="font-bold text-sm md:text-base text-[var(--color-text)]">${store.isAdmin() ? "رفع وإدارة الملفات كمسؤول" : "ساهم مع دفعتك في CourseHub"}</h3>
              <p class="text-xs text-mu mt-0.5">${store.isAdmin() ? "أضف المحاضرات والملخصات والامتحانات مباشرة إلى مكتبة CourseHub." : "شارك ملخصاتك وامتحاناتك السابقة ليستفيد منها زملاؤك."}</p>
            </div>
          </div>
          <span class="home-cta-band__btn">
            <span>${store.canUpload() ? (store.isAdmin() ? "لوحة التحكم" : "ارفع ملف") : "ابدأ المساهمة"}</span>
            <span class="home-portal-card__arrow" aria-hidden="true">${icon("chevron_left")}</span>
          </span>
        </a>
      </section>
    `;
  }

  function refreshStartup() {
    const greeting = document.querySelector("[data-home-greeting]");
    if (!greeting) return;
    const user = store.getCurrentUser();
    const name = user?.fullName?.split(" ")[0] || "طالب";
    const setText = (element, text) => {
      if (element && element.textContent !== String(text)) element.textContent = text;
    };
    setText(greeting, user ? `أهلاً ${name}` : "");
    const badge = document.querySelector("[data-home-badge]");
    if (badge) {
      const markup = window.CourseHub.roleBadges.badge(user);
      if (badge.innerHTML !== markup) badge.innerHTML = markup;
      setText(document.querySelector("[data-home-punctuation]"), user ? "، " : "");
    }
    const state = store.getState();
    setText(document.querySelector('[data-home-stat="subjects"]'), state.subjects.length);
    setText(document.querySelector('[data-home-stat="resources"]'), state.resources.length);
    const band = document.querySelector(".home-cta-band");
    if (!band) return;
    const admin = store.isAdmin();
    const upload = store.canUpload();
    band.setAttribute("href", upload ? (admin ? "#admin" : "#upload") : "#auth");
    setText(band.querySelector("h3"), admin ? "رفع وإدارة الملفات كمسؤول" : "ساهم مع دفعتك في CourseHub");
    setText(band.querySelector("p"), admin ? "أضف المحاضرات والملخصات والامتحانات مباشرة إلى مكتبة CourseHub." : "شارك ملخصاتك وامتحاناتك السابقة ليستفيد منها زملاؤك.");
    setText(band.querySelector(".home-cta-band__btn > span:first-child"), upload ? (admin ? "لوحة التحكم" : "ارفع ملف") : "ابدأ المساهمة");
  }

  return { render, refreshStartup, actions: { openHomeCategory: openCategory } };
})();
