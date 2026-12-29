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
    return unique;
  }

  async function loadAllData(onCatalogReady) {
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

  return { loadSpecializations, loadSubjects, loadResources, loadAllData };
})();
