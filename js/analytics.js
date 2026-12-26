window.CourseHub = window.CourseHub || {};

window.CourseHub.analytics = (() => {
  const api = window.CourseHub.api;
  const visitorKey = "coursehub_analytics_visitor_v1";
  let lastRoute = "";

  function getVisitorId() {
    try {
      let id = localStorage.getItem(visitorKey);
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(visitorKey, id);
      }
      return id;
    } catch (_) {
      return "";
    }
  }

  function trackRoute(routeKey) {
    if (!routeKey || routeKey === lastRoute) return;
    lastRoute = routeKey;
    const visitorId = getVisitorId();
    if (visitorId) api.trackVisit(visitorId).catch(() => {});
  }

  return { trackRoute };
})();
