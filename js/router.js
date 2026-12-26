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

  function parseHash() {
    const raw = location.hash.replace(/^#/, "");
    const [route, argument, mode] = raw.split("/");
    return { route: route || "home", argument, mode };
  }

  function currentRoute() {
    return parseHash().route;
  }

  function render() {
    const renderedHash = location.hash;
    const { route, argument, mode } = parseHash();
    const appElement = document.getElementById("app");
    const headerElement = document.getElementById("header-content");
    if (!appElement || !headerElement) return;

    const features = window.CourseHub.features;
    headerElement.innerHTML = ui.header(route);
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
      notifications: () => features.notifications.render(),
      admin: () => {
        if (argument === "changes" && renderedHash !== lastRenderedHash) window.CourseHub.store.adminTab.set("changes");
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

    appElement.innerHTML = renderView();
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
