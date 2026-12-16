/**
 * ==========================================================
 * Store (shared app state)
 * ----------------------------------------------------------
 * Holds runtime data loaded from the backend + UI filter state.
 * This is the "single source of truth" for rendering.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.store = (() => {
  let guestMode = false;
  try {
    guestMode = sessionStorage.getItem("coursehub_guest_mode") === "1";
  } catch (_) {
    guestMode = false;
  }

  // A persisted Guest session is always anonymous. Never reuse a stale
  // account token while the browser is in Guest Mode.
  if (guestMode) {
    window.CourseHub.api?.setAccessToken(null);
  }

  let state = {
    currentUser: null,
    specializations: [],
    subjects: [],
    resources: [],
    adminStudents: [],
  };

  // UI state
  let authTab = "login";
  let adminTab = "res";
  const subjectFilters = { dept: "all", query: "" };
  const resourceFilters = {
    dept: "all",
    year: "all",
    term: "all",
    category: "all",
    query: "",
    subjectId: "all",
  };

  function getState() {
    return state;
  }

  function patchState(patch) {
    state = { ...state, ...patch };
    return state;
  }

  function setCurrentUser(user) {
    if (String(state.currentUser?.id || "") !== String(user?.id || "")) {
      state.adminStudents = [];
    }
    state.currentUser = user || null;
  }

  function setGuestMode(enabled) {
    guestMode = Boolean(enabled);
    if (guestMode) state.currentUser = null;
    try {
      if (guestMode) sessionStorage.setItem("coursehub_guest_mode", "1");
      else sessionStorage.removeItem("coursehub_guest_mode");
    } catch (_) {
      // Guest mode still works for the current page if storage is unavailable.
    }
  }

  // -------------------- Selectors --------------------

  function getCurrentUser() {
    return state.currentUser;
  }

  function isGuest() {
    return guestMode;
  }

  function isAdmin() {
    return String(getCurrentUser()?.role || "").toLowerCase() === "admin";
  }

  function isCohortAdmin() {
    return isAdmin() && String(getCurrentUser()?.adminScope || "").toLowerCase() === "cohort";
  }

  function isSystemAdmin() {
    return isAdmin() && !isCohortAdmin();
  }

  function isStudent() {
    return String(getCurrentUser()?.role || "").toLowerCase() === "student";
  }

  function canUpload() {
    return isStudent() || isAdmin();
  }

  function getSpecializationById(id) {
    return state.specializations.find((s) => String(s.id) === String(id)) || null;
  }

  function getUniqueSpecializations(items = state.specializations) {
    const names = new Set();
    const codes = new Set();
    const normalize = (value) => String(value ?? "").normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
    return items.filter((item) => {
      const name = normalize(item.name);
      const code = normalize(item.code);
      if ((name && names.has(name)) || (code && codes.has(code))) return false;
      if (name) names.add(name);
      if (code) codes.add(code);
      return true;
    });
  }

  function getSubjectById(id) {
    return state.subjects.find((s) => String(s.id) === String(id)) || null;
  }

  function getSubjectName(id) {
    return getSubjectById(id)?.name || "—";
  }

  /**
   * Published files have no review field, or an approved value.
   * Pending and rejected uploads stay out of the public library.
   */
  function resourceReviewState(resource) {
    const candidates = [
      resource?.reviewStatus,
      resource?.moderationStatus,
      resource?.approvalStatus,
      resource?.status,
    ];
    const known = {
      pending: "pending",
      underreview: "pending",
      inreview: "pending",
      approved: "approved",
      accepted: "approved",
      published: "approved",
      rejected: "rejected",
      declined: "rejected",
    };
    for (const candidate of candidates) {
      const key = String(candidate ?? "").replace(/[\s_-]/g, "").toLowerCase();
      if (known[key]) return known[key];
    }
    return "approved";
  }

  function isPublishedResource(resource) {
    return resourceReviewState(resource) === "approved";
  }

  function countResourcesForSubject(subjectId) {
    return state.resources.filter(
      (r) =>
        isPublishedResource(r) &&
        String(r.subject?.id ?? r.subjectId) === String(subjectId)
    ).length;
  }

  function defaultResourceFilters() {
    const user = getCurrentUser();
    const specId = user?.specialization?.id;
    const level = Number(user?.suggestedLevel);
    return {
      dept: specId ? String(specId) : "all",
      year: level >= 1 && level <= 4 ? `Year ${level}` : "all",
      term: "all",
      category: "all",
      query: "",
      subjectId: "all",
    };
  }

  function resetResourceFilters() {
    Object.assign(resourceFilters, {
      dept: "all",
      year: "all",
      term: "all",
      category: "all",
      query: "",
      subjectId: "all",
    });
    return resourceFilters;
  }

  /** Map a backend Subject to a UI "year" string like "Year 2". */
  function subjectYear(subject) {
    const level = subject.specializations?.[0]?.level;
    return level ? `Year ${level}` : "—";
  }

  /** Map a backend Subject to a UI "term" string like "Semester 1". */
  function subjectTerm(subject) {
    const semester = subject.specializations?.[0]?.semester;
    return semester ? `Semester ${semester}` : "—";
  }

  /** Primary specialization id for a subject. */
  function subjectDeptId(subject) {
    return String(subject.specializations?.[0]?.specializationId ?? "");
  }

  function getFilteredSubjects() {
    const query = subjectFilters.query.trim().toLowerCase();

    return state.subjects.filter((subject) => {
      const links = Array.isArray(subject.specializations) ? subject.specializations : [];
      const matchesDept =
        subjectFilters.dept === "all" ||
        (subjectFilters.dept === "rem"
          ? subject.isActive === false
          : links.some((link) => String(link.specializationId) === String(subjectFilters.dept)));

      const matchesQuery =
        !query ||
        String(subject.name || "").toLowerCase().includes(query) ||
        String(subject.code || "").toLowerCase().includes(query);

      return matchesDept && matchesQuery;
    });
  }

  function getFilteredResources() {
    const query = resourceFilters.query.trim().toLowerCase();

    return state.resources.filter((resource) => {
      if (!isPublishedResource(resource)) return false;
      const subjectId = String(resource.subject?.id ?? resource.subjectId ?? "");
      const fullSubject = getSubjectById(subjectId);
      const links = Array.isArray(fullSubject?.specializations)
        ? fullSubject.specializations
        : [];

      const matchesSubject =
        resourceFilters.subjectId === "all" ||
        subjectId === String(resourceFilters.subjectId);

      const matchesDept =
        resourceFilters.dept === "all" ||
        links.some((link) => String(link.specializationId) === String(resourceFilters.dept));

      const matchesYear =
        resourceFilters.year === "all" ||
        links.some((link) => `Year ${link.level}` === resourceFilters.year);

      const matchesTerm =
        resourceFilters.term === "all" ||
        links.some((link) => `Semester ${link.semester}` === resourceFilters.term);

      const matchesCategory =
        resourceFilters.category === "all" ||
        String(resource.category || "") === String(resourceFilters.category);

      const matchesQuery =
        !query ||
        `${resource.title || ""} ${resource.description || ""} ${resource.subject?.name || ""} ${resource.subject?.code || ""}`
          .toLowerCase()
          .includes(query);

      return (
        matchesSubject &&
        matchesDept &&
        matchesYear &&
        matchesTerm &&
        matchesCategory &&
        matchesQuery
      );
    });
  }

  return {
    // state
    getState,
    patchState,
    setCurrentUser,
    setGuestMode,

    // UI state
    authTab: { get: () => authTab, set: (v) => { authTab = v; } },
    adminTab: { get: () => adminTab, set: (v) => { adminTab = v; } },
    subjectFilters,
    resourceFilters,

    // selectors
    getCurrentUser,
    isGuest,
    isStudent,
    canUpload,
    isAdmin,
    isCohortAdmin,
    isSystemAdmin,
    getSpecializationById,
    getUniqueSpecializations,
    getSubjectById,
    getSubjectName,
    countResourcesForSubject,
    resourceReviewState,
    isPublishedResource,
    defaultResourceFilters,
    resetResourceFilters,
    subjectYear,
    subjectTerm,
    subjectDeptId,
    getFilteredSubjects,
    getFilteredResources,
  };
})();
