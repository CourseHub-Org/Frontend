/**
 * ==========================================================
 * Router
 * ----------------------------------------------------------
 * Hash-based SPA routing. Each route delegates to a feature
 * module's render function.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.router = (() => {
  const ui = window.CourseHub.ui;
  const utils = window.CourseHub.utils;
  let lastRenderedHash = null;
  const pendingPages = new Map();
  const deferredPages = {
    admin: { src: "js/features/admin.js?v=admin-level-filter-1", ready: () => window.CourseHub.features.admin },
    leaderboard: { src: "js/leaderboard.js?v=badge-directory-1", ready: () => window.CourseHub.leaderboard },
  };

  function loadPageModule(route) {
    if (pendingPages.has(route)) return pendingPages.get(route);
    const task = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = deferredPages[route].src;
      script.onload = () => {
        if (!deferredPages[route].ready()) { reject(new Error("Module unavailable")); return; }
        if (route === "admin") Object.assign(window.App, window.CourseHub.features.admin.actions);
        resolve();
      };
      script.onerror = () => { script.remove(); reject(new Error("Module unavailable")); };
      document.head.appendChild(script);
    }).catch(error => { pendingPages.delete(route); throw error; });
    pendingPages.set(route, task);
    return task;
  }

  function parseHash() {
    const raw = location.hash.replace(/^#/, "");
    const [route, argument, mode] = raw.split("/");
    return { route: route || "home", argument, mode };
  }

  function currentRoute() {
    return parseHash().route;
  }

  function breadcrumbItems(route, argument, mode) {
    const store = window.CourseHub.store;
    const root = { label: "CourseHub", href: "#home" };
    const simplePages = {
      subjects: "المواد",
      resources: "الملفات",
      tools: "أدوات الطلاب",
      leaderboard: "ترتيب الطلاب",
      upload: "رفع ملف",
      contact: "تواصل معانا",
      about: "فريق CourseHub",
      terms: "الشروط",
      privacy: "الخصوصية",
      auth: store.authTab.get() === "register" ? "إنشاء حساب" : "تسجيل الدخول",
      profile: argument ? "الملف الشخصي" : "ملفي الشخصي",
      notifications: "الإشعارات",
      "my-requests": "طلباتي",
      "personal-files": "ملفاتي في البروفايل",
    };
    if (route === "home") return [];
    if (route === "subject") return [root, { label: "المواد", href: "#subjects" }, { label: store.getSubjectName(argument) }];
    if (route === "file") {
      const resource = store.getState().resources.find(item => String(item.id) === String(argument));
      const items = [root, { label: "الملفات", href: "#resources" }, { label: resource?.title || "تفاصيل الملف" }];
      if (mode === "related") items.push({ label: "ملفات مرتبطة" });
      return items;
    }
    if (route === "admin") {
      if (argument === "changes") return [root, { label: "لوحة الأدمن", href: "#admin" }, { label: "طلبات الملفات" }];
      if (argument === "profile-changes") return [root, { label: "لوحة الأدمن", href: "#admin" }, { label: "طلبات تعديل البيانات" }];
      const tabs = {
        res: "الملفات",
        reports: "بلاغات الملفات",
        profileChanges: "طلبات تعديل البيانات",
        students: "طلاب الدفعة",
        blockedEmails: "إيميلات محظورة",
        cohortPeers: "أدمنز دفعتي",
        cohortAdmin: "أدمنز الدفعات",
        spec: "التخصصات",
        sub: "المواد",
        audit: "سجل التغييرات",
        analytics: "إحصائيات الموقع",
        upload: "رفع ملف",
      };
      return [root, { label: "لوحة الأدمن", href: "#admin" }, { label: tabs[store.adminTab.get()] || "الملفات" }];
    }
    return [root, { label: simplePages[route] || "صفحة غير موجودة" }];
  }

  function renderBreadcrumbs(route, argument, mode) {
    const items = breadcrumbItems(route, argument, mode);
    if (!items.length) return "";
    return `<nav class="site-breadcrumbs" aria-label="مسار التنقل في CourseHub"><ol>${items.map((item, index) => `
      ${index ? '<li class="site-breadcrumbs__separator" aria-hidden="true">‹</li>' : ""}
      <li>${item.href && index < items.length - 1
        ? `<a href="${item.href}">${utils.escapeHtml(item.label)}</a>`
        : `<span aria-current="page">${utils.escapeHtml(item.label)}</span>`}</li>`).join("")}</ol></nav>`;
  }

  function render() {
    const renderedHash = location.hash;
    const { route, argument, mode } = parseHash();
    const appElement = document.getElementById("app");
    const headerElement = document.getElementById("header-content");
    if (!appElement || !headerElement) return;

    const features = window.CourseHub.features;
    headerElement.innerHTML = ui.header(route);
    if (deferredPages[route] && !deferredPages[route].ready()) {
      appElement.innerHTML = `<div class="card text-center text-mu py-12" role="status">جارٍ فتح الصفحة...</div>`;
      loadPageModule(route).then(() => {
        if (currentRoute() === route) render();
      }).catch(() => {
        if (currentRoute() === route) appElement.innerHTML = `<div class="card text-center py-12">تعذر فتح الصفحة. <button class="btn" type="button" onclick="CourseHub.router.render()">إعادة المحاولة</button></div>`;
      });
      return;
    }
    const renderContactAndTeam = () => `${features.about.render()}${features.contact.render()}`;

    const routes = {
      home: () => features.home.render(),
      subjects: () => features.subjects.render(),
      subject: () => features.subjects.renderDetail(argument),
      resources: () => features.resources.render(),
      tools: () => ui.pdfToolsHtml(),
      leaderboard: () => window.CourseHub.leaderboard.render(),
      file: () => features.resources.renderFile(argument, mode),
      upload: () => features.upload.render(argument),
      contact: renderContactAndTeam,
      about: renderContactAndTeam,
      terms: () => features.terms.render(),
      privacy: () => features.privacy.render(),
      auth: () => features.auth.render(),
      profile: () => features.profile.render(argument),
      "my-requests": () => features.profile.renderCollection("requests"),
      "personal-files": () => features.profile.renderCollection("personal"),
      notifications: () => features.notifications.render(),
      admin: () => {
        if (argument === "changes" && renderedHash !== lastRenderedHash) window.CourseHub.store.adminTab.set("changes");
        if (argument === "profile-changes" && renderedHash !== lastRenderedHash) window.CourseHub.store.adminTab.set("profileChanges");
        return features.admin.render();
      },
    };

    const renderView = routes[route] || (() => `
      <div class="card text-center py-12">
        <h1 class="text-2xl font-bold">404</h1>
        <p class="text-mu mt-2">الصفحة غير موجودة.</p>
        <a href="#home" class="btn mt-4">الرئيسية</a>
      </div>
    `);

    appElement.innerHTML = `${renderBreadcrumbs(route, argument, mode)}${renderView()}`;
    if (!window.CourseHub.data?.isLocalPreview) {
      window.CourseHub.analytics?.trackRoute(`${route}/${argument || ""}/${mode || ""}`);
    }
    lastRenderedHash = renderedHash;
    window.CourseHub.offline?.updateButtons();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function init() {
    window.addEventListener("hashchange", render);
    render();
  }

  return { init, render, currentRoute, parseHash };
})();
