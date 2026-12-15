/**
 * ==========================================================
 * API client
 * ----------------------------------------------------------
 * Wraps every CourseHub backend endpoint.
 *
 * Auth model:
 * - access token: short-lived JWT (Authorization: Bearer <token>)
 * - refresh token: HttpOnly cookie sent automatically with
 *   credentials: "include" and rotated on POST /api/auth/refresh
 *
 * LOCAL DEVELOPMENT:
 * When running on localhost / 127.0.0.1, requests use relative
 * URLs and are handled by the local reverse proxy.
 *
 * PRODUCTION:
 * Uses config.API_BASE_URL or window.CH_API_BASE_URL.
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
    accessToken =
      localStorage.getItem(window.CourseHub.config.TOKEN_KEY) || null;
  } catch (_) {
    accessToken = null;
  }

  /** Shared in-flight refresh promise to avoid rotating-cookie races. */
  let refreshPromise = null;

  /**
   * Detect local development environment.
   * Local requests must go through server.mjs reverse proxy
   * to avoid browser CORS restrictions.
   */
  function isLocalDevelopment() {
    return ["localhost", "127.0.0.1"].includes(location.hostname);
  }

  /**
   * Returns the API base URL.
   *
   * Local:
   *   "" -> requests go to http://127.0.0.1:8000/api/...
   *
   * Production:
   *   https://coursehub-app.runasp.net
   */
  function getBaseUrl() {
    if (isLocalDevelopment()) {
      return "";
    }

    return String(
      window.CourseHub.config.API_BASE_URL ||
      window.CH_API_BASE_URL ||
      ""
    ).replace(/\/+$/, "");
  }

  function setBaseUrl(baseUrl) {
    window.CourseHub.config.API_BASE_URL = String(
      baseUrl ?? ""
    ).replace(/\/+$/, "");
  }

  function getAccessToken() {
    return accessToken;
  }

  function setAccessToken(token) {
    accessToken = token || null;

    try {
      const key = window.CourseHub.config.TOKEN_KEY;

      if (token) {
        localStorage.setItem(key, token);
      } else {
        localStorage.removeItem(key);
      }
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
   *
   * - attaches Bearer token unless omitAuth=true or path is public auth
   * - sends cookies via credentials: "include"
   * - unwraps ApiResponse { success, data, error, traceId }
   * - retries once after a deduplicated refreshToken() on 401
   */
  async function request(
    path,
    {
      method = "GET",
      body,
      omitAuth = false,
      retry = true,
      unwrap = true,
    } = {}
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
      const err = new Error(
        "تعذر الاتصال بالخادم. تحقق من رابط الخادم واتصالك."
      );

      err.status = 0;
      err.code = "network_error";

      throw err;
    }

    // Only authenticated requests may refresh after a 401.
    // Anonymous Guest reads stay anonymous.
    if (
      response.status === 401 &&
      retry &&
      !isPublicAuth &&
      !omitAuth &&
      accessToken
    ) {
      try {
        await refreshToken();

        return request(path, {
          method,
          body,
          omitAuth,
          retry: false,
          unwrap,
        });
      } catch (_) {
        setAccessToken(null);
      }
    }

    const text = await response.text();
    const payload = parseJsonSafe(text);

    if (!response.ok || payload?.success === false) {
      throw makeError(
        response.status,
        payload,
        `HTTP ${response.status}`
      );
    }

    if (!unwrap) return payload;

    return payload?.data !== undefined ? payload.data : payload;
  }

  // -------------------- Health --------------------

  /** GET /health */
  function health() {
    return request("/health", {
      omitAuth: true,
      retry: false,
      unwrap: false,
    });
  }

  /** GET /health/ready */
  function readiness() {
    return request("/health/ready", {
      omitAuth: true,
      retry: false,
      unwrap: false,
    });
  }

  // -------------------- Session --------------------

  function hasSession() {
    return Boolean(accessToken);
  }

  function hasAccountSession() {
    return Boolean(accessToken);
  }

  function requireRole(allowedRoles) {
    const role = String(
      window.CourseHub.store?.getCurrentUser()?.role || ""
    ).toLowerCase();

    if (accessToken && role && allowedRoles.includes(role)) return;

    const authenticated = Boolean(accessToken);

    const err = new Error(
      authenticated
        ? "ليس لديك صلاحية لتنفيذ هذا الإجراء."
        : "سجّل الدخول بحساب مصرح له لتنفيذ هذا الإجراء."
    );

    err.status = authenticated ? 403 : 401;
    err.code = authenticated ? "forbidden" : "auth_required";

    throw err;
  }

  function requireStudentSession() {
    requireRole(["student"]);
  }

  function requireAdminSession() {
    requireRole(["admin"]);
  }

  // -------------------- Authentication --------------------

  /** POST /api/auth/register */
  function registerStudent(data) {
    return request("/api/auth/register", {
      method: "POST",
      body: data,
      omitAuth: true,
      retry: false,
    });
  }

  /** POST /api/auth/login */
  async function login(data) {
    const result = await request("/api/auth/login", {
      method: "POST",
      body: data,
      omitAuth: true,
      retry: false,
    });

    if (result?.accessToken) {
      setAccessToken(result.accessToken);
    }

    return result;
  }

  /** POST /api/auth/refresh */
  async function refreshToken() {
    if (refreshPromise) return refreshPromise;

    refreshPromise = request("/api/auth/refresh", {
      method: "POST",
      omitAuth: true,
      retry: false,
    })
      .then((result) => {
        if (result?.accessToken) {
          setAccessToken(result.accessToken);
        }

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
    try {
      if (accessToken) {
        await request("/api/auth/logout", {
          method: "POST",
          retry: false,
        });
      }
    } finally {
      setAccessToken(null);
    }
  }

  /** GET /api/auth/me */
  function getCurrentUser() {
    if (!hasSession()) return Promise.resolve(null);

    return request("/api/auth/me");
  }

  // -------------------- Specializations --------------------

  function listSpecializations(includeInactive = false) {
    const qs = includeInactive ? "?includeInactive=true" : "";

    return request(`/api/specializations${qs}`);
  }

  function createSpecialization(data) {
    requireAdminSession();

    return request("/api/specializations", {
      method: "POST",
      body: data,
    });
  }

  function updateSpecialization(id, data) {
    requireAdminSession();

    return request(
      `/api/specializations/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        body: data,
      }
    );
  }

  function deleteSpecialization(id) {
    requireAdminSession();

    return request(
      `/api/specializations/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
  }

  // -------------------- Subjects --------------------

  function listSubjects(filters = {}) {
    const params = new URLSearchParams();

    if (filters.level) {
      params.set("level", String(filters.level));
    }

    if (filters.semester) {
      params.set("semester", String(filters.semester));
    }

    if (filters.specializationId) {
      params.set(
        "specializationId",
        String(filters.specializationId)
      );
    }

    if (filters.includeInactive) {
      params.set("includeInactive", "true");
    }

    const qs = params.toString();

    return request(`/api/subjects${qs ? "?" + qs : ""}`);
  }

  function getSubject(id) {
    return request(`/api/subjects/${encodeURIComponent(id)}`);
  }

  function createSubject(data) {
    requireAdminSession();

    return request("/api/subjects", {
      method: "POST",
      body: data,
    });
  }

  function updateSubject(id, data) {
    requireAdminSession();

    return request(`/api/subjects/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: data,
    });
  }

  function deleteSubject(id) {
    requireAdminSession();

    return request(`/api/subjects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  // -------------------- Resources --------------------

  function listResourcesForSubject(
    subjectId,
    { page = 1, pageSize = 50, order = "desc" } = {}
  ) {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(
        Math.min(50, Math.max(1, Number(pageSize) || 50))
      ),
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
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(
        Math.min(50, Math.max(1, Number(pageSize) || 50))
      ),
      order: order === "asc" ? "asc" : "desc",
    });

    const trimmed = String(query ?? "").trim();

    if (trimmed) params.set("query", trimmed);
    if (subjectId) params.set("subjectId", String(subjectId));
    if (category) params.set("category", String(category));

    return request(`/api/resources/search?${params.toString()}`);
  }

  function getResource(id) {
    return request(`/api/resources/${encodeURIComponent(id)}`);
  }

  /** Upload a PDF/HTML file via multipart/form-data. */
  function uploadResource(formData) {
    requireStudentSession();

    return request("/api/resources", {
      method: "POST",
      body: formData,
    });
  }

  function deleteResource(id) {
    requireAdminSession();

    return request(`/api/resources/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  /**
   * Download a resource file.
   * Returns { blob, filename }.
   */
  async function downloadResource(id, inline = false, retry = true) {
    const token = getAccessToken();

    const headers = {
      Accept: "application/pdf,text/html",
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    let response;

    try {
      response = await fetch(
        url(
          `/api/resources/${encodeURIComponent(id)}/download?inline=${Boolean(inline)}`
        ),
        {
          headers,
          credentials: "include",
        }
      );
    } catch (_) {
      const err = new Error(
        "تعذر الاتصال بالخادم لتنزيل الملف."
      );

      err.status = 0;
      err.code = "network_error";

      throw err;
    }

    if (response.status === 401 && retry && token) {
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

      throw makeError(
        response.status,
        payload,
        `HTTP ${response.status}`
      );
    }

    const blob = await response.blob();

    const filename = parseContentDispositionFilename(
      response.headers.get("Content-Disposition")
    );

    return { blob, filename };
  }

  // -------------------- Public API --------------------

  return {
    getBaseUrl,
    setBaseUrl,
    getAccessToken,
    setAccessToken,
    request,

    // Health
    health,
    readiness,

    // Session
    hasSession,
    hasAccountSession,
    requireRole,
    requireStudentSession,
    requireAdminSession,

    // Auth
    registerStudent,
    login,
    refreshToken,
    logout,
    getCurrentUser,

    // Specializations
    listSpecializations,
    createSpecialization,
    updateSpecialization,
    deleteSpecialization,

    // Subjects
    listSubjects,
    getSubject,
    createSubject,
    updateSubject,
    deleteSubject,

    // Resources
    listResourcesForSubject,
    searchResources,
    getResource,
    uploadResource,
    deleteResource,
    downloadResource,
  };
})();
