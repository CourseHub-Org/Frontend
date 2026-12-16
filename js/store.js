/**
 * ==========================================================
 * Store — Runtime backend state + QADS workspace state
 * ----------------------------------------------------------
 * Keeps exact backend data shape while adding local study
 * utilities: bookmarks (المحفوظات), pinned courses, helpful
 * marks (مفيد), theme mode, preview pane, & command palette.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.store = (() => {
  const THEME_KEY = "qalam_theme";
  const BOOKMARKS_KEY = "qalam_bookmarks_v1";
  const PINNED_KEY = "qalam_pinned_subjects_v1";
  const UPVOTES_KEY = "qalam_upvotes_v1";

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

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

  let authTab = "login";
  let adminTab = "res";
  let subjectDetailTab = "all";
  let subjectDetailSort = "newest";

  let theme = (() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === "dark" ? "dark" : "light";
    } catch (_) {
      return "light";
    }
  })();

  let bookmarks = new Set((readJson(BOOKMARKS_KEY, []) || []).map(String));
  let pinnedSubjects = new Set((readJson(PINNED_KEY, []) || []).map(String));
  let upvotes = new Set((readJson(UPVOTES_KEY, []) || []).map(String));

  let selectedResourceId = null;
  let previewFullscreen = false;
  let sidebarCollapsed = false;
  let mobileNavOpen = false;
  let commandPaletteOpen = false;

  const subjectFilters = { dept: "all", query: "" };
  const resourceFilters = {
    dept: "all",
    year: "all",
    term: "all",
    category: "all",
    query: "",
    subjectId: "all",
    sort: "newest",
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

  function getSubjectById(id) {
    return state.subjects.find((s) => String(s.id) === String(id)) || null;
  }

  function getResourceById(id) {
    return state.resources.find((r) => String(r.id) === String(id)) || null;
  }

  function getSubjectName(id) {
    return getSubjectById(id)?.name || "—";
  }

  function countResourcesForSubject(subjectId) {
    return state.resources.filter(
      (r) => String(r.subject?.id ?? r.subjectId) === String(subjectId)
    ).length;
  }

  function defaultResourceFilters() {
    const user = getCurrentUser();
    const specId = user?.specialization?.id;
    const level = Number(user?.suggestedLevel);
    return {
      dept: specId ? String(specId) : "all",
      year: level >= 1 && level <= 4 ? String(level) : "all",
      term: "all",
      category: "all",
      query: "",
      subjectId: "all",
      sort: "newest",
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
      sort: "newest",
    });
    return resourceFilters;
  }

  function subjectYear(subject) {
    const level = subject.specializations?.[0]?.level;
    return level ? window.CourseHub.utils.levelLabel(level) : "—";
  }

  function subjectTerm(subject) {
    const semester = subject.specializations?.[0]?.semester;
    return semester ? window.CourseHub.utils.semesterLabel(semester) : "—";
  }

  function subjectDeptId(subject) {
    return String(subject.specializations?.[0]?.specializationId ?? "");
  }

  // -------------------- Theme --------------------
  function getTheme() {
    return theme;
  }

  function setTheme(next) {
    theme = next === "dark" ? "dark" : "light";
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (_) {}
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", theme);
    }
    return theme;
  }

  function toggleTheme() {
    return setTheme(theme === "dark" ? "light" : "dark");
  }

  // -------------------- Bookmarks / Pinned / Upvotes --------------------
  function isBookmarked(resourceId) {
    return bookmarks.has(String(resourceId));
  }

  function toggleBookmark(resourceId) {
    const key = String(resourceId);
    const saved = !bookmarks.has(key);
    if (saved) bookmarks.add(key);
    else bookmarks.delete(key);
    writeJson(BOOKMARKS_KEY, Array.from(bookmarks));
    return saved;
  }

  function getBookmarkedResources() {
    return state.resources.filter((r) => bookmarks.has(String(r.id)));
  }

  function isPinnedSubject(subjectId) {
    return pinnedSubjects.has(String(subjectId));
  }

  function togglePinnedSubject(subjectId) {
    const key = String(subjectId);
    const pinned = !pinnedSubjects.has(key);
    if (pinned) pinnedSubjects.add(key);
    else pinnedSubjects.delete(key);
    writeJson(PINNED_KEY, Array.from(pinnedSubjects));
    return pinned;
  }

  function getPinnedSubjects() {
    const pinned = state.subjects.filter((s) => pinnedSubjects.has(String(s.id)));
    return pinned;
  }

  function isUpvoted(resourceId) {
    return upvotes.has(String(resourceId));
  }

  function toggleUpvote(resourceId) {
    const key = String(resourceId);
    const voted = !upvotes.has(key);
    if (voted) upvotes.add(key);
    else upvotes.delete(key);
    writeJson(UPVOTES_KEY, Array.from(upvotes));
    return voted;
  }

  function getMyUploadedResources() {
    const user = getCurrentUser();
    if (!user) return [];
    return state.resources.filter((r) => String(r.uploader?.id) === String(user.id));
  }

  // -------------------- Sorting & Filtering --------------------
  function sortResources(list, sortMode = "newest") {
    const copy = [...list];
    if (sortMode === "helpful") {
      copy.sort((a, b) => {
        const diff = (isUpvoted(b.id) ? 1 : 0) - (isUpvoted(a.id) ? 1 : 0);
        if (diff !== 0) return diff;
        return Date.parse(b.uploadedAt || 0) - Date.parse(a.uploadedAt || 0);
      });
    } else if (sortMode === "oldest") {
      copy.sort((a, b) => Date.parse(a.uploadedAt || 0) - Date.parse(b.uploadedAt || 0));
    } else {
      copy.sort((a, b) => Date.parse(b.uploadedAt || 0) - Date.parse(a.uploadedAt || 0));
    }
    return copy;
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
        String(subject.code || "").toLowerCase().includes(query) ||
        String(subject.description || "").toLowerCase().includes(query);

      return matchesDept && matchesQuery;
    });
  }

  function getFilteredResources() {
    const query = resourceFilters.query.trim().toLowerCase();

    const filtered = state.resources.filter((resource) => {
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
        links.some((link) => String(link.level) === String(resourceFilters.year));

      const matchesTerm =
        resourceFilters.term === "all" ||
        links.some((link) => String(link.semester) === String(resourceFilters.term));

      const matchesCategory =
        resourceFilters.category === "all" ||
        String(resource.category || "") === String(resourceFilters.category);

      const matchesQuery =
        !query ||
        `${resource.title || ""} ${resource.description || ""} ${resource.subject?.name || ""} ${resource.subject?.code || ""} ${resource.uploader?.fullName || ""}`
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

    return sortResources(filtered, resourceFilters.sort);
  }

  return {
    getState,
    patchState,
    setCurrentUser,
    setGuestMode,
    getCurrentUser,
    isGuest,
    isStudent,
    canUpload,
    isAdmin,
    isCohortAdmin,
    isSystemAdmin,
    getSpecializationById,
    getSubjectById,
    getResourceById,
    getSubjectName,
    countResourcesForSubject,
    defaultResourceFilters,
    resetResourceFilters,
    subjectYear,
    subjectTerm,
    subjectDeptId,
    getFilteredSubjects,
    getFilteredResources,
    sortResources,

    // UI & Workspace State
    authTab: { get: () => authTab, set: (v) => { authTab = v; } },
    adminTab: { get: () => adminTab, set: (v) => { adminTab = v; } },
    subjectDetailTab: { get: () => subjectDetailTab, set: (v) => { subjectDetailTab = v; } },
    subjectDetailSort: { get: () => subjectDetailSort, set: (v) => { subjectDetailSort = v; } },
    selectedResourceId: { get: () => selectedResourceId, set: (v) => { selectedResourceId = v ? String(v) : null; } },
    previewFullscreen: { get: () => previewFullscreen, set: (v) => { previewFullscreen = Boolean(v); } },
    sidebarCollapsed: { get: () => sidebarCollapsed, set: (v) => { sidebarCollapsed = Boolean(v); } },
    mobileNavOpen: { get: () => mobileNavOpen, set: (v) => { mobileNavOpen = Boolean(v); } },
    commandPaletteOpen: { get: () => commandPaletteOpen, set: (v) => { commandPaletteOpen = Boolean(v); } },
    subjectFilters,
    resourceFilters,

    // Preferences & local study tools
    getTheme,
    setTheme,
    toggleTheme,
    isBookmarked,
    toggleBookmark,
    getBookmarkedResources,
    isPinnedSubject,
    togglePinnedSubject,
    getPinnedSubjects,
    isUpvoted,
    toggleUpvote,
    getMyUploadedResources,
  };
})();
