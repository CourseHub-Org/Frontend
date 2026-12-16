/**
 * ==========================================================
 * API client — Production CourseHub Backend Integration
 * ----------------------------------------------------------
 * Wraps every CourseHub backend endpoint:
 * - Public: health, specializations, subjects, resource search/list/detail
 * - Authenticated: auth/me, logout, upload (Student), delete (Admin), download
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
    } catch (_) {}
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
      (status ? `خطأ من الخادم (${status})` : "تعذر إتمام الطلب");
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
      const err = new Error("تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.");
      err.status = 0;
      err.code = "network_error";
      throw err;
    }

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
      throw makeError(response.status, payload, `خطأ من الخادم (${response.status})`);
    }

    if (!unwrap) return payload;
    return payload?.data !== undefined ? payload.data : payload;
  }

  // -------------------- Health --------------------
  function health() {
    return request("/health", { omitAuth: true, retry: false, unwrap: false });
  }

  function readiness() {
    return request("/health/ready", { omitAuth: true, retry: false, unwrap: false });
  }

  // -------------------- Authentication --------------------
  function registerStudent(data) {
    return request("/api/auth/register", {
      method: "POST",
      body: data,
      omitAuth: true,
      retry: false,
    });
  }

  async function login(data) {
    const result = await request("/api/auth/login", {
      method: "POST",
      body: data,
      omitAuth: true,
      retry: false,
    });
    if (result?.accessToken) setAccessToken(result.accessToken);
    return result;
  }

  async function refreshToken() {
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

  async function logout() {
    try {
      if (accessToken) {
        await request("/api/auth/logout", { method: "POST", retry: false });
      }
    } finally {
      setAccessToken(null);
    }
  }

  function getCurrentUser() {
    return request("/api/auth/me");
  }

  // -------------------- Specializations --------------------
  function listSpecializations(includeInactive = false) {
    const qs = includeInactive ? "?includeInactive=true" : "";
    return request(`/api/specializations${qs}`);
  }

  function createSpecialization(data) {
    return request("/api/specializations", { method: "POST", body: data });
  }

  function updateSpecialization(id, data) {
    return request(`/api/specializations/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: data,
    });
  }

  function deleteSpecialization(id) {
    return request(`/api/specializations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  // -------------------- Subjects --------------------
  function listSubjects(filters = {}) {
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
    return request(`/api/subjects/${encodeURIComponent(id)}`);
  }

  function createSubject(data) {
    return request("/api/subjects", { method: "POST", body: data });
  }

  function updateSubject(id, data) {
    return request(`/api/subjects/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: data,
    });
  }

  function deleteSubject(id) {
    return request(`/api/subjects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  // -------------------- Resources (Public View + Auth Actions) --------------------
  function listResourcesForSubject(
    subjectId,
    { page = 1, pageSize = 50, order = "desc" } = {}
  ) {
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
    return request(`/api/resources/${encodeURIComponent(id)}`);
  }

  function uploadResource(formData) {
    return request("/api/resources", { method: "POST", body: formData });
  }

  function deleteResource(id) {
    return request(`/api/resources/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  function listAdminStudents(enrollmentYear) {
    const qs = enrollmentYear ? `?enrollmentYear=${encodeURIComponent(enrollmentYear)}` : "";
    return request(`/api/admin/students${qs}`);
  }

  function setStudentActive(id, isActive) {
    return request(`/api/admin/students/${encodeURIComponent(id)}/active`, {
      method: "PUT",
      body: { isActive },
    });
  }

  function createCohortAdmin(data) {
    return request("/api/admin/cohort-admins", { method: "POST", body: data });
  }

  async function downloadResource(id, inline = false, retry = true) {
    const token = getAccessToken();
    const headers = { Accept: "*/*" };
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
      throw makeError(response.status, payload, `خطأ من الخادم (${response.status})`);
    }

    const blob = await response.blob();
    const filename = parseContentDispositionFilename(
      response.headers.get("Content-Disposition")
    );
    const contentType = response.headers.get("Content-Type") || blob.type || "";
    return { blob, filename, contentType };
  }

  return {
    getBaseUrl,
    setBaseUrl,
    getAccessToken,
    setAccessToken,
    request,
    health,
    readiness,
    registerStudent,
    login,
    refreshToken,
    logout,
    getCurrentUser,
    listSpecializations,
    createSpecialization,
    updateSpecialization,
    deleteSpecialization,
    listSubjects,
    getSubject,
    createSubject,
    updateSubject,
    deleteSubject,
    listResourcesForSubject,
    searchResources,
    getResource,
    uploadResource,
    deleteResource,
    listAdminStudents,
    setStudentActive,
    createCohortAdmin,
    downloadResource,
  };
})();
