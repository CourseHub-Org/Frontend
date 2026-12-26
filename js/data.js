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
  const local = window.CourseHubOfflineStore;
  let snapshotTimer = 0;

  function snapshotOwner() {
    if (store.isGuest()) return "guest";
    const user = store.getCurrentUser();
    if (user?.id != null) return `user:${user.id}`;
    if (api.getAccessToken() && local?.hasOwner()) return local.owner();
    return "guest";
  }

  function applySnapshot(snapshot, owner = snapshotOwner()) {
    if (!snapshot?.state) return false;
    const accountId = owner.startsWith("user:") ? owner.slice(5) : null;
    if (accountId && (!api.getAccessToken() || store.isGuest() || String(snapshot.user?.id) !== accountId)) return false;

    store.patchState({
      specializations: Array.isArray(snapshot.state.specializations) ? snapshot.state.specializations : [],
      subjects: Array.isArray(snapshot.state.subjects) ? snapshot.state.subjects : [],
      resources: Array.isArray(snapshot.state.resources) ? snapshot.state.resources : [],
      adminStudents: accountId && Array.isArray(snapshot.state.adminStudents) ? snapshot.state.adminStudents : [],
    });
    if (accountId) store.setCurrentUser(snapshot.user);
    return true;
  }

  async function restoreCachedSnapshot() {
    if (!local) return false;
    const owner = snapshotOwner();
    try {
      const snapshot = await local.getSnapshot(owner);
      return applySnapshot(snapshot, owner);
    } catch (_) {
      return false;
    }
  }

  async function cacheCurrentState() {
    if (!local) return false;
    const owner = snapshotOwner();
    const user = store.getCurrentUser();
    if (owner.startsWith("user:") && (!user?.id || owner !== `user:${user.id}` || store.isGuest())) return false;
    // Don't write a signed-out view over guest data while logout is still
    // replacing an authenticated account's catalogs with public responses.
    if (owner === "guest" && !store.isGuest()) return false;

    const state = store.getState();
    try {
      await local.putSnapshot({
        owner,
        user: owner.startsWith("user:") ? user : null,
        state: {
          specializations: state.specializations,
          subjects: state.subjects,
          resources: state.resources,
          adminStudents: owner.startsWith("user:") ? state.adminStudents : [],
        },
        savedAt: new Date().toISOString(),
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  function scheduleSnapshotWrite() {
    window.clearTimeout(snapshotTimer);
    snapshotTimer = window.setTimeout(() => { cacheCurrentState(); }, 200);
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
    } while (page <= totalPages);

    const unique = Array.from(
      new Map(collected.map((resource) => [resource.id, resource])).values()
    );
    store.patchState({ resources: unique });
    return unique;
  }

  async function loadAllData() {
    await window.CourseHub.features.auth.loadCurrentUser();
    const owner = snapshotOwner();
    let cached = null;
    try { cached = await local?.getSnapshot(owner); } catch (_) {}

    // A complete local snapshot is enough to render every read-only section
    // when the device has no connection. Server-backed actions still require internet.
    if (cached && !navigator.onLine && applySnapshot(cached, owner)) return { cached: true };

    const [specsResult, subjectsResult, resourcesResult] = await Promise.allSettled([
      loadSpecializations(),
      loadSubjects(),
      loadResources(),
    ]);

    if (specsResult.status === "rejected" && !Array.isArray(cached?.state?.specializations)) store.patchState({ specializations: [] });
    if (subjectsResult.status === "rejected" && !Array.isArray(cached?.state?.subjects)) store.patchState({ subjects: [] });
    if (resourcesResult.status === "rejected" && !Array.isArray(cached?.state?.resources)) store.patchState({ resources: [] });

    // Use the most recent saved lists for any request that failed during a
    // partially connected session, while keeping successful live responses.
    if (cached?.state) {
      const fallback = {};
      if (specsResult.status === "rejected") fallback.specializations = cached.state.specializations || [];
      if (subjectsResult.status === "rejected") fallback.subjects = cached.state.subjects || [];
      if (resourcesResult.status === "rejected") fallback.resources = cached.state.resources || [];
      if (Object.keys(fallback).length) store.patchState(fallback);
      if (owner.startsWith("user:") && !store.getCurrentUser() && cached.user && api.getAccessToken() && !store.isGuest()) {
        store.setCurrentUser(cached.user);
      }
    }

    // Surface connection failure only if both public catalog calls failed.
    if (specsResult.status === "rejected" && subjectsResult.status === "rejected" && !cached && navigator.onLine) {
      throw specsResult.reason || subjectsResult.reason;
    }

    await cacheCurrentState();
    return { cached: false };
  }

  return { loadSpecializations, loadSubjects, loadResources, loadAllData, restoreCachedSnapshot, cacheCurrentState, scheduleSnapshotWrite };
})();
