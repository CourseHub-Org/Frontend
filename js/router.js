/**
 * ==========================================================
 * Router — Hash-based SPA routing for Qalam 3-column shell
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.router = (() => {
  const ui = window.CourseHub.ui;

  function parseHash() {
    const raw = location.hash.replace(/^#/, "");
    const [route, argument] = raw.split("/");
    return { route: route || "home", argument };
  }

  function currentRoute() {
    return parseHash().route;
  }

  function render() {
    const { route, argument } = parseHash();
    const appElement = document.getElementById("app");
    const sidebarElement = document.getElementById("sidebar");
    const topbarElement = document.getElementById("topbar");
    if (!appElement || !sidebarElement || !topbarElement) return;

    const features = window.CourseHub.features;
    sidebarElement.innerHTML = ui.renderSidebar(route, argument);
    topbarElement.innerHTML = ui.renderTopbar(route, argument);
    ui.syncShellClasses();

    const routes = {
      home: () => features.home.render(),
      subjects: () => features.subjects.render(),
      subject: () => features.subjects.renderDetail(argument),
      resources: () => features.resources.render(),
      saved: () => features.resources.renderSaved(),
      "my-uploads": () => features.resources.renderMyUploads(),
      upload: () => features.upload.render(argument),
      auth: () => features.auth.render(),
      profile: () => features.profile.render(),
      admin: () => features.admin.render(),
    };

    const renderView = routes[route] || (() => ui.emptyState({
      iconName: "search_off",
      title: "الصفحة غير موجودة",
      desc: "تحقق من الرابط أو عد إلى المساحة الرئيسية.",
      actionHtml: `<a href="#home" class="q-btn q-btn--primary">العودة إلى الرئيسية</a>`,
    }));

    appElement.innerHTML = renderView();
    ui.enhanceDropdowns?.(appElement);
    ui.renderPreviewPane();
  }

  function init() {
    window.addEventListener("hashchange", () => {
      render();
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    render();
  }

  return { init, render, currentRoute, parseHash };
})();
