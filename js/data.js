/**
 * ==========================================================
 * Data loading
 * ----------------------------------------------------------
 * Shared API -> store loaders used at startup and after CRUD.
 * Feature modules call these instead of duplicating fetch code.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.data = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const isLocalPreview = typeof location !== "undefined" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
    new URLSearchParams(location.search).get("preview") === "1";

  function previewLeaderboard() {
    return { items: [
      { id: 101, fullName: "محمد حسام", rank: 1, score: 124, likes: 80, reviews: 44, acceptedReportCount: 0, role: "Admin", adminScope: "System" },
      { id: 102, fullName: "أحمد علي", rank: 2, score: 98, likes: 65, reviews: 33, acceptedReportCount: 0, role: "Admin", adminScope: "Cohort" },
      { id: 103, fullName: "سارة محمود", rank: 3, score: 82, likes: 50, reviews: 32, acceptedReportCount: 0, role: "Student" },
      { id: 104, fullName: "عمر خالد", rank: 4, score: 65, likes: 42, reviews: 23, acceptedReportCount: 0, role: "Student" },
    ] };
  }

  async function loadSpecializations() {
    const data = await api.listSpecializations(store.isAdmin());
    store.patchState({ specializations: Array.isArray(data) ? data : [] });
    return store.getState().specializations;
  }

  async function loadSubjects() {
    const data = await api.listSubjects({ includeInactive: store.isAdmin() });
    store.patchState({ subjects: Array.isArray(data) ? data : [] });
    return store.getState().subjects;
  }

  /**
   * Load all resources from the Live API by paginating GET /api/resources/search (max 50).
   * Guest and authenticated users use the same backend data source.
   */
  async function loadResources() {
    const fetchPage = page => api.searchResources({ page, pageSize: 50, order: "desc" });
    const first = await fetchPage(1);
    const itemsOf = result => Array.isArray(result) ? result : result?.items || [];
    const totalPages = Math.max(1, Number(first?.totalPages) || 1);
    const pages = [itemsOf(first)];
    let nextPage = 2;

    // Keep requests bounded while avoiding a full round trip per page.
    async function loadNextPages() {
      while (nextPage <= totalPages) {
        const page = nextPage++;
        pages[page - 1] = itemsOf(await fetchPage(page));
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, totalPages - 1) }, loadNextPages));
    const collected = pages.flat();

    const unique = Array.from(
      new Map(collected.map((resource) => [resource.id, resource])).values()
    );
    store.patchState({ resources: unique });
    window.CourseHub.roleBadges?.rememberResources(unique);
    return unique;
  }

  async function loadAllData(onCatalogReady) {
    if (isLocalPreview) {
      const specializations = [{ id: 1, code: "CS", name: "علوم الحاسب" }];
      const subjects = ["قواعد البيانات", "هياكل البيانات", "البرمجة"].map((name, index) => ({
        id: index + 1, name, code: "CS" + (101 + index), year: "Year 2", term: "Semester 1",
        specialization: specializations[0],
      }));
      const resources = subjects.map(subject => ({
        id: subject.id, title: "ملخص " + subject.name, subject, subjectId: subject.id,
        category: "Summary", uploader: previewLeaderboard().items[subject.id - 1],
        fileName: "summary.pdf", fileSize: 1048576, likeCount: 2,
        description: "ملخص دراسي للمعاينة المحلية.",
      }));
      store.patchState({ specializations, subjects, resources });
      window.CourseHub.roleBadges?.rememberResources(resources);
      onCatalogReady?.();
      return { incomplete: false };
    }
    await window.CourseHub.features.auth.loadCurrentUser();

    const catalog = Promise.allSettled([
      loadSpecializations(),
      loadSubjects(),
    ]);
    const resources = Promise.allSettled([loadResources()]);
    const [specsResult, subjectsResult] = await catalog;

    // Keep the last successful results when a request fails.
    if (typeof onCatalogReady === "function" &&
      (specsResult.status === "fulfilled" || subjectsResult.status === "fulfilled")) onCatalogReady();
    const [resourcesResult] = await resources;

    // Surface connection failure only if both public catalog calls failed.
    if (specsResult.status === "rejected" && subjectsResult.status === "rejected") {
      throw specsResult.reason || subjectsResult.reason;
    }
    return {
      incomplete: [specsResult, subjectsResult, resourcesResult].some(result => result.status === "rejected"),
    };
  }

  return { loadSpecializations, loadSubjects, loadResources, loadAllData, isLocalPreview, previewLeaderboard };
})();
