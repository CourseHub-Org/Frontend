/**
 * ==========================================================
 * API client
 * ----------------------------------------------------------
 * Wraps every CourseHub backend endpoint documented at:
 * https://l72qm55bob.apidog.io/
 *
 * Auth model:
 * - access token: short-lived JWT (Authorization: Bearer <token>)
 * - refresh token: HttpOnly cookie sent automatically with
 *   credentials: "include" and rotated on POST /api/auth/refresh
 *
 * BACKEND BASE URL:
 * Set window.CH_API_BASE_URL in index.html or edit
 * config.API_BASE_URL in js/config.js.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.api = (() => {
  const PUBLIC_AUTH_PATHS = new Set([
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/refresh",
  ]);

  let accessToken = null;
  try {
    accessToken = localStorage.getItem(window.CourseHub.config.TOKEN_KEY) || null;
  } catch (_) {
    accessToken = null;
  }

  /** Shared in-flight refresh promise to avoid rotating-cookie races. */
  let refreshPromise = null;

  function getBaseUrl() {
    return String(
      window.CourseHub.config.API_BASE_URL || window.CH_API_BASE_URL || ""
    ).replace(/\/+$/, "");
  }

  function setBaseUrl(baseUrl) {
    window.CourseHub.config.API_BASE_URL = String(baseUrl ?? "").replace(/\/+$/, "");
  }

  function getAccessToken() {
    return accessToken;
  }

  function setAccessToken(token) {
    accessToken = token || null;
    try {
      const key = window.CourseHub.config.TOKEN_KEY;
      if (token) localStorage.setItem(key, token);
      else localStorage.removeItem(key);
    } catch (_) {
      /* Storage may be unavailable. */
    }
  }

  function url(path) {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    return getBaseUrl() + normalized;
  }

  function formatErrorDetails(details) {
    if (!details || typeof details !== "object") return "";
    const messages = [];
    for (const value of Object.values(details)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item) messages.push(String(item));
        }
      } else if (value) {
        messages.push(String(value));
      }
    }
    return messages.join(" · ");
  }

  function makeError(status, payload, fallbackMessage) {
    const err = payload?.error || {};
    const detailText = formatErrorDetails(err.details);
    const baseMessage =
      err.message ||
      payload?.message ||
      fallbackMessage ||
      (status ? `HTTP ${status}` : "Request failed");
    const message =
      detailText && !baseMessage.includes(detailText)
        ? `${baseMessage}: ${detailText}`
        : baseMessage;

    const e = new Error(message);
    e.status = status;
    e.code = err.code || null;
    e.details = err.details || null;
    e.traceId = payload?.traceId || null;
    return e;
  }

  function parseJsonSafe(text) {
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch (_) {
      return null;
    }
  }

  function parseContentDispositionFilename(header) {
    if (!header) return null;
    const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(header);
    if (utf8Match?.[1]) {
      try {
        return decodeURIComponent(utf8Match[1].trim());
      } catch (_) {
        return utf8Match[1].trim();
      }
    }
    const plainMatch = /filename="?([^";]+)"?/i.exec(header);
    return plainMatch?.[1]?.trim() || null;
  }

  /**
   * Core fetch wrapper.
   * - attaches Bearer token unless omitAuth=true or path is public auth
   * - sends cookies via credentials: "include" for HttpOnly refresh token
   * - unwraps ApiResponse { success, data, error, traceId }
   * - retries once after a deduplicated refreshToken() on 401
   */
  async function request(
    path,
    { method = "GET", body, omitAuth = false, retry = true, unwrap = true } = {}
  ) {
    const isPublicAuth = PUBLIC_AUTH_PATHS.has(path);
    const headers = { Accept: "application/json" };

    if (body !== undefined && !(body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }
    if (!omitAuth && !isPublicAuth && accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`;
    }

    let response;
    try {
      response = await fetch(url(path), {
        method,
        headers,
        credentials: "include",
        body:
          body instanceof FormData
            ? body
            : body !== undefined
              ? JSON.stringify(body)
              : undefined,
      });
    } catch (_) {
      const err = new Error("تعذر الاتصال بالخادم. تحقق من رابط الخادم واتصالك.");
      err.status = 0;
      err.code = "network_error";
      throw err;
    }

    // 401 on non-public-auth routes: refresh once (deduplicated) and replay.
    if (response.status === 401 && retry && !isPublicAuth && !omitAuth) {
      try {
        await refreshToken();
        return request(path, { method, body, omitAuth, retry: false, unwrap });
      } catch (_) {
        setAccessToken(null);
      }
    }

    const text = await response.text();
    const payload = parseJsonSafe(text);

    if (!response.ok || payload?.success === false) {
      throw makeError(response.status, payload, `HTTP ${response.status}`);
    }

    if (!unwrap) return payload;
    return payload?.data !== undefined ? payload.data : payload;
  }

  // -------------------- Health --------------------

  /** GET /health */
  function health() {
    return request("/health", { omitAuth: true, retry: false, unwrap: false });
  }

  /** GET /health/ready */
  function readiness() {
    return request("/health/ready", { omitAuth: true, retry: false, unwrap: false });
  }

  function demo() {
    return window.CourseHub.demo || null;
  }

  function isGuest() {
    return Boolean(demo()?.isGuestMode?.());
  }

  /** A real account token or the local guest-preview session. */
  function hasSession() {
    return Boolean(accessToken || isGuest());
  }

  /** A real account session only — guest preview is read-only. */
  function hasAccountSession() {
    return Boolean(accessToken && !isGuest());
  }

  /** Block guests and signed-out visitors from mutating endpoints. */
  function requireWriteSession() {
    if (hasAccountSession()) return;
    const err = new Error("سجّل الدخول أو أنشئ حساباً للمتابعة.");
    err.status = 401;
    err.code = "auth_required";
    throw err;
  }

  // -------------------- Authentication --------------------

  /** POST /api/auth/register */
  function registerStudent(data) {
    demo()?.exitGuestMode?.();
    return request("/api/auth/register", {
      method: "POST",
      body: data,
      omitAuth: true,
      retry: false,
    });
  }

  /** POST /api/auth/login */
  async function login(data) {
    demo()?.exitGuestMode?.();
    const result = await request("/api/auth/login", {
      method: "POST",
      body: data,
      omitAuth: true,
      retry: false,
    });
    if (result?.accessToken) setAccessToken(result.accessToken);
    return result;
  }

  /** POST /api/auth/refresh (deduplicated for rotating refresh cookie) */
  async function refreshToken() {
    if (isGuest()) {
      const result = await demo().api.refreshToken();
      if (result?.accessToken) setAccessToken(result.accessToken);
      return result;
    }
    if (refreshPromise) return refreshPromise;
    refreshPromise = request("/api/auth/refresh", {
      method: "POST",
      omitAuth: true,
      retry: false,
    })
      .then((result) => {
        if (result?.accessToken) setAccessToken(result.accessToken);
        return result;
      })
      .catch((error) => {
        setAccessToken(null);
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
    return refreshPromise;
  }

  /** POST /api/auth/logout */
  async function logout() {
    if (isGuest()) {
      await demo().api.logout();
      setAccessToken(null);
      return;
    }
    try {
      if (accessToken) {
        await request("/api/auth/logout", { method: "POST", retry: false });
      }
    } finally {
      setAccessToken(null);
    }
  }

  /** GET /api/auth/me */
  function getCurrentUser() {
    if (isGuest() || !hasSession()) return demo().api.getCurrentUser();
    return request("/api/auth/me");
  }

  // -------------------- Specializations --------------------

  function listSpecializations(includeInactive = false) {
    if (isGuest() || !hasSession()) return demo().api.listSpecializations(includeInactive);
    const qs = includeInactive ? "?includeInactive=true" : "";
    return request(`/api/specializations${qs}`);
  }

  function createSpecialization(data) {
    requireWriteSession();
    return request("/api/specializations", { method: "POST", body: data });
  }

  function updateSpecialization(id, data) {
    requireWriteSession();
    return request(`/api/specializations/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: data,
    });
  }

  function deleteSpecialization(id) {
    requireWriteSession();
    return request(`/api/specializations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  // -------------------- Subjects --------------------

  function listSubjects(filters = {}) {
    if (isGuest() || !hasSession()) return demo().api.listSubjects(filters);
    const params = new URLSearchParams();
    if (filters.level) params.set("level", String(filters.level));
    if (filters.semester) params.set("semester", String(filters.semester));
    if (filters.specializationId) {
      params.set("specializationId", String(filters.specializationId));
    }
    if (filters.includeInactive) params.set("includeInactive", "true");
    const qs = params.toString();
    return request(`/api/subjects${qs ? "?" + qs : ""}`);
  }

  function getSubject(id) {
    if (isGuest() || !hasSession()) return demo().api.getSubject(id);
    return request(`/api/subjects/${encodeURIComponent(id)}`);
  }

  function createSubject(data) {
    requireWriteSession();
    return request("/api/subjects", { method: "POST", body: data });
  }

  function updateSubject(id, data) {
    requireWriteSession();
    return request(`/api/subjects/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: data,
    });
  }

  function deleteSubject(id) {
    requireWriteSession();
    return request(`/api/subjects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  // -------------------- Resources --------------------

  function listResourcesForSubject(
    subjectId,
    { page = 1, pageSize = 50, order = "desc" } = {}
  ) {
    if (isGuest() || !hasSession()) {
      return demo().api.listResourcesForSubject(subjectId, { page, pageSize, order });
    }
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(Math.min(50, Math.max(1, Number(pageSize) || 50))),
      order: order === "asc" ? "asc" : "desc",
    });
    return request(
      `/api/resources/subject/${encodeURIComponent(subjectId)}?${params.toString()}`
    );
  }

  function searchResources({
    query = "",
    subjectId,
    category,
    order = "desc",
    page = 1,
    pageSize = 50,
  } = {}) {
    if (isGuest() || !hasSession()) {
      return demo().api.searchResources({ query, subjectId, category, order, page, pageSize });
    }
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(Math.min(50, Math.max(1, Number(pageSize) || 50))),
      order: order === "asc" ? "asc" : "desc",
    });
    const trimmed = String(query ?? "").trim();
    if (trimmed) params.set("query", trimmed);
    if (subjectId) params.set("subjectId", String(subjectId));
    if (category) params.set("category", String(category));
    return request(`/api/resources/search?${params.toString()}`);
  }

  function getResource(id) {
    if (isGuest() || !hasSession()) return demo().api.getResource(id);
    return request(`/api/resources/${encodeURIComponent(id)}`);
  }

  /** Upload a PDF/HTML file via multipart/form-data (account required). */
  function uploadResource(formData) {
    requireWriteSession();
    return request("/api/resources", { method: "POST", body: formData });
  }

  function deleteResource(id) {
    requireWriteSession();
    return request(`/api/resources/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  /**
   * Download a resource file (PDF/HTML) with automatic 401 refresh retry.
   * Returns { blob, filename }.
   */
  async function downloadResource(id, inline = false, retry = true) {
    if (isGuest() || !hasSession()) return demo().api.downloadResource(id, inline);
    const token = getAccessToken();
    const headers = { Accept: "application/pdf,text/html" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    let response;
    try {
      response = await fetch(
        url(`/api/resources/${encodeURIComponent(id)}/download?inline=${Boolean(inline)}`),
        { headers, credentials: "include" }
      );
    } catch (_) {
      const err = new Error("تعذر الاتصال بالخادم لتنزيل الملف.");
      err.status = 0;
      err.code = "network_error";
      throw err;
    }

    if (response.status === 401 && retry) {
      try {
        await refreshToken();
        return downloadResource(id, inline, false);
      } catch (_) {
        setAccessToken(null);
      }
    }

    if (!response.ok) {
      const text = await response.text();
      const payload = parseJsonSafe(text);
      throw makeError(response.status, payload, `HTTP ${response.status}`);
    }

    const blob = await response.blob();
    const filename = parseContentDispositionFilename(
      response.headers.get("Content-Disposition")
    );
    return { blob, filename };
  }

  return {
    getBaseUrl,
    setBaseUrl,
    getAccessToken,
    setAccessToken,
    request,
    // health
    health,
    readiness,
    // auth
    registerStudent,
    login,
    refreshToken,
    logout,
    getCurrentUser,
    // specializations
    listSpecializations,
    createSpecialization,
    updateSpecialization,
    deleteSpecialization,
    // subjects
    listSubjects,
    getSubject,
    createSubject,
    updateSubject,
    deleteSubject,
    // resources
    listResourcesForSubject,
    searchResources,
    getResource,
    uploadResource,
    deleteResource,
    downloadResource,
  };
})();
