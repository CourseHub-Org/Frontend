/**
 * ==========================================================
 * Data loading — Public Catalog & Resources
 * ----------------------------------------------------------
 * Specializations, subjects, and resource listings are public
 * endpoints on the backend, so they load for all visitors.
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
   * Load all public resources by paginating GET /api/resources/search (max pageSize 50).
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
    );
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

    if (
      specsResult.status === "rejected" &&
      subjectsResult.status === "rejected" &&
      resourcesResult.status === "rejected"
    ) {
      throw specsResult.reason || subjectsResult.reason || resourcesResult.reason;
    }
  }

  return { loadSpecializations, loadSubjects, loadResources, loadAllData };
})();
