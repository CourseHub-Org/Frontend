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
    const collected = [];
    let page = 1;
    let totalPages = 1;

    do {
      const result = await api.searchResources({
        page,
        pageSize: 50,
        order: "desc",
      });
      const items = Array.isArray(result) ? result : result?.items || [];
      collected.push(...items);
      totalPages = Number(result?.totalPages) || 1;
      page += 1;
    } while (page <= totalPages && page <= 20);

    const unique = Array.from(
      new Map(collected.map((resource) => [resource.id, resource])).values()
    ).filter((resource) => store.isPublishedResource(resource));
    store.patchState({ resources: unique });
    return unique;
  }

  async function loadAllData() {
    await window.CourseHub.features.auth.loadCurrentUser();

    const [specsResult, subjectsResult, resourcesResult] = await Promise.allSettled([
      loadSpecializations(),
      loadSubjects(),
      loadResources(),
    ]);

    if (specsResult.status === "rejected") store.patchState({ specializations: [] });
    if (subjectsResult.status === "rejected") store.patchState({ subjects: [] });
    if (resourcesResult.status === "rejected") store.patchState({ resources: [] });

    // Surface connection failure only if both public catalog calls failed.
    if (specsResult.status === "rejected" && subjectsResult.status === "rejected") {
      throw specsResult.reason || subjectsResult.reason;
    }
  }

  return { loadSpecializations, loadSubjects, loadResources, loadAllData };
})();
