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
    "/api/auth/register/verify",
    "/api/auth/register/resend",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/api/auth/refresh",
    "/api/auth/google",
    "/api/auth/google/register",
  ]);

  let accessToken = null;
  try {
    accessToken = localStorage.getItem(window.CourseHub.config.TOKEN_KEY) || null;
  } catch (_) {
    accessToken = null;
  }

  /** Shared in-flight refresh promise to avoid rotating-cookie races. */
  let refreshPromise = null;
  let sessionExpiryHandled = false;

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

  function hasRememberedSession() {
    try {
      return localStorage.getItem(window.CourseHub.config.REMEMBER_ME_KEY || "coursehub_remember_me") === "1";
    } catch (_) {
      return false;
    }
  }

  function setRememberedSession(remember) {
    try {
      const key = window.CourseHub.config.REMEMBER_ME_KEY || "coursehub_remember_me";
      if (remember) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
    } catch (_) {
      /* Storage may be unavailable. */
    }
  }

  function setAccessToken(token) {
    accessToken = token || null;
    if (accessToken) sessionExpiryHandled = false;
    try {
      const key = window.CourseHub.config.TOKEN_KEY;
      if (token) localStorage.setItem(key, token);
      else localStorage.removeItem(key);
    } catch (_) {
      /* Storage may be unavailable. */
    }
  }

  function handleExpiredSession() {
    setAccessToken(null);
    setRememberedSession(false);
    if (sessionExpiryHandled) return;
    sessionExpiryHandled = true;
    window.CourseHub.store?.setGuestMode(false);
    window.CourseHub.store?.setCurrentUser(null);
    window.CourseHub.store?.authTab?.set("login");
    window.CourseHub.utils?.toast("انتهت جلستك. سجّل الدخول مرة أخرى للمتابعة.", "err");
    if (window.location.hash !== "#auth") {
      window.CourseHub.features?.auth?.rememberReturnHash?.(window.location.hash);
      window.location.hash = "auth";
    }
    else window.CourseHub.utils?.refresh();
  }

  function isExpiredRefreshError(error) {
    return error?.status === 401 || error?.code === "refresh_token_invalid";
  }

  function accessTokenExpiryMs(token) {
    try {
      const payloadPart = String(token || "").split(".")[1];
      if (!payloadPart) return null;
      const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
      const payload = JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
      const expiryMs = Number(payload.exp) * 1000;
      return Number.isFinite(expiryMs) ? expiryMs : null;
    } catch (_) {
      return null;
    }
  }

  async function refreshIfAccessTokenIsExpiring() {
    if (!accessToken) return;
    const expiresAt = accessTokenExpiryMs(accessToken);
    const refreshBeforeMs = 2 * 60 * 1000;
    if (expiresAt !== null && expiresAt - Date.now() <= refreshBeforeMs) {
      await refreshToken();
    }
  }

  function url(path) {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    return getBaseUrl() + normalized;
  }

  function makeError(status, payload) {
    const err = payload?.error || {};
    const message = window.CourseHub.errorMessages.responseMessage(status, err, payload);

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

  function apiCacheKey(path, method) {
    if (method !== "GET" || !window.CourseHubOfflineStore) return null;
    const route = path.split("?")[0];
    const publicRoute = route === "/health" || /^\/api\/(specializations|subjects|resources)(\/|$)/.test(route);
    if (!accessToken && !publicRoute) return null;
    const scope = accessToken ? window.CourseHubOfflineStore.owner() : "public";
    return `${scope}:${url(path)}`;
  }

  async function readCachedApiResult(key, unwrap) {
    if (!key) return { found: false };
    try {
      const cached = await window.CourseHubOfflineStore.getApiResponse(key);
      if (!cached || cached.status < 200 || cached.status >= 300) return { found: false };
      const payload = parseJsonSafe(cached.body);
      if (!payload || payload.success === false) return { found: false };
      return { found: true, value: !unwrap ? payload : payload?.data !== undefined ? payload.data : payload };
    } catch (_) {
      return { found: false };
    }
  }

  async function saveApiResponse(key, response) {
    if (!key || !response.ok) return;
    try {
      await window.CourseHubOfflineStore.putApiResponse({
        key,
        status: response.status,
        body: await response.clone().text(),
        savedAt: Date.now(),
      });
    } catch (_) {
      // API calls still work online if local storage is unavailable or full.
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
    const cacheKey = apiCacheKey(path, method);
    if (!omitAuth && !isPublicAuth && accessToken && navigator.onLine !== false) {
      try {
        await refreshIfAccessTokenIsExpiring();
      } catch (refreshError) {
        const cached = refreshError?.code === "network_error" ? await readCachedApiResult(cacheKey, unwrap) : null;
        if (cached?.found) return cached.value;
        if (refreshError?.code === "session_expired") handleExpiredSession();
        throw refreshError;
      }
    }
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
      const cached = await readCachedApiResult(cacheKey, unwrap);
      if (cached.found) return cached.value;
      const err = new Error("تعذر الاتصال بالخادم. تحقق من رابط الخادم واتصالك.");
      err.status = 0;
      err.code = "network_error";
      throw err;
    }

    await saveApiResponse(cacheKey, response);

    // Only authenticated requests may refresh after a 401. Anonymous Guest reads stay anonymous.
    if (response.status === 401 && retry && !isPublicAuth && !omitAuth && accessToken) {
      try {
        await refreshToken();
        return request(path, { method, body, omitAuth, retry: false, unwrap });
      } catch (refreshError) {
        const cached = refreshError?.code === "network_error" ? await readCachedApiResult(cacheKey, unwrap) : null;
        if (cached?.found) return cached.value;
        if (refreshError?.code === "session_expired") handleExpiredSession();
        throw refreshError;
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

  /** Authentication is independent from Guest browsing mode. */
  function hasSession() {
    return Boolean(accessToken);
  }

  function hasAccountSession() {
    return Boolean(accessToken);
  }

  function requireRole(allowedRoles) {
    const role = String(window.CourseHub.store?.getCurrentUser()?.role || "").toLowerCase();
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
    requireRole(["student", "admin"]);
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

  async function verifyRegistrationEmail(data) {
    const result = await request("/api/auth/register/verify", {
      method: "POST",
      body: data,
      omitAuth: true,
      retry: false,
    });
    if (result?.accessToken) setAccessToken(result.accessToken);
    return result;
  }

  function resendRegistrationEmailCode(email) {
    return request("/api/auth/register/resend", {
      method: "POST",
      body: { email },
      omitAuth: true,
      retry: false,
    });
  }

  function forgotPassword(email) {
    return request("/api/auth/forgot-password", {
      method: "POST",
      body: { email },
      omitAuth: true,
      retry: false,
    });
  }

  function resetPassword(data) {
    return request("/api/auth/reset-password", {
      method: "POST",
      body: data,
      omitAuth: true,
      retry: false,
    });
  }

  async function googleSignIn(idToken, rememberMe = false) {
    const remembered = Boolean(rememberMe);
    const result = await request("/api/auth/google", {
      method: "POST",
      body: { idToken, rememberMe: remembered },
      omitAuth: true,
      retry: false,
    });
    if (result?.accessToken) {
      setAccessToken(result.accessToken);
      setRememberedSession(remembered);
    }
    return result;
  }

  async function completeGoogleRegistration(data) {
    const remembered = Boolean(data?.rememberMe);
    const result = await request("/api/auth/google/register", {
      method: "POST",
      body: { ...data, rememberMe: remembered },
      omitAuth: true,
      retry: false,
    });
    if (result?.accessToken) {
      setAccessToken(result.accessToken);
      setRememberedSession(remembered);
    }
    return result;
  }

  /** POST /api/auth/login */
  async function login(data) {
    const rememberMe = Boolean(data?.rememberMe);
    const result = await request("/api/auth/login", {
      method: "POST",
      body: { ...data, rememberMe },
      omitAuth: true,
      retry: false,
    });
    if (result?.accessToken) {
      setAccessToken(result.accessToken);
      setRememberedSession(rememberMe);
    }
    return result;
  }

  /** POST /api/auth/refresh (deduplicated for rotating refresh cookie) */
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
        if (isExpiredRefreshError(error)) {
          setAccessToken(null);
          setRememberedSession(false);
          const expired = new Error("انتهت الجلسة. سجّل الدخول مرة أخرى للمتابعة.");
          expired.status = 401;
          expired.code = "session_expired";
          throw expired;
        }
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
        await request("/api/auth/logout", { method: "POST", retry: false });
      }
    } finally {
      setAccessToken(null);
      setRememberedSession(false);
    }
  }

  /** GET /api/auth/me */
  function getCurrentUser() {
    if (!hasSession()) return Promise.resolve(null);
    return request("/api/auth/me");
  }

  /** POST /api/auth/change-password */
  function changePassword(data) {
    return request("/api/auth/change-password", { method: "POST", body: data });
  }

  // -------------------- Specializations --------------------

  function listSpecializations(includeInactive = false) {
    const qs = includeInactive ? "?includeInactive=true" : "";
    return request(`/api/specializations${qs}`);
  }

  function createSpecialization(data) {
    requireAdminSession();
    return request("/api/specializations", { method: "POST", body: data });
  }

  function updateSpecialization(id, data) {
    requireAdminSession();
    return request(`/api/specializations/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: data,
    });
  }

  function deleteSpecialization(id) {
    requireAdminSession();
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
    requireAdminSession();
    return request("/api/subjects", { method: "POST", body: data });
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

  function listRelatedFiles(id) {
    return request(`/api/resources/${encodeURIComponent(id)}/related`);
  }

  /** Upload a document or image via multipart/form-data. */
  function uploadResource(formData) {
    requireRole(["student", "admin"]);
    return request("/api/resources", { method: "POST", body: formData });
  }

  function addDriveLink(data) {
    requireRole(["student", "admin"]);
    return request("/api/resources/drive-link", { method: "POST", body: data });
  }

  function deleteResource(id) {
    requireRole(["student", "admin"]);
    return request(`/api/resources/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  function updateResourceMetadata(id, data) {
    requireRole(["student", "graduated", "admin"]);
    return request(`/api/resources/${encodeURIComponent(id)}`, { method: "PUT", body: data });
  }

  function replaceResourceFile(id, file) {
    requireRole(["student", "graduated", "admin"]);
    const formData = new FormData();
    formData.append("file", file);
    return request(`/api/resources/${encodeURIComponent(id)}/file`, {
      method: "PUT",
      formData,
    });
  }

  function listFileTypes() {
    return request("/api/file-types", { auth: false });
  }

  function createFileType(data) {
    requireAdminSession();
    return request("/api/file-types", { method: "POST", body: data });
  }

  function updateFileType(id, data) {
    requireAdminSession();
    return request(`/api/file-types/${encodeURIComponent(id)}`, { method: "PUT", body: data });
  }

  function deleteFileType(id) {
    requireAdminSession();
    return request(`/api/file-types/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  function setResourceWebOnly(id, isWebOnly) {
    requireAdminSession();
    return request(`/api/resources/${encodeURIComponent(id)}/web-only`, {
      method: "PUT",
      body: { isWebOnly: Boolean(isWebOnly) },
    });
  }

  function listAdminStudents(enrollmentYear) {
    const qs = enrollmentYear ? `?enrollmentYear=${encodeURIComponent(enrollmentYear)}` : "";
    return request(`/api/admin/students${qs}`);
  }

  function listUnverifiedAccounts() {
    requireAdminSession();
    return request("/api/admin/unverified-accounts");
  }

  function verifyUnverifiedAccount(id) {
    requireAdminSession();
    return request(`/api/admin/unverified-accounts/${encodeURIComponent(id)}/verify`, { method: "POST" });
  }

  function deleteUnverifiedAccount(id) {
    requireAdminSession();
    return request(`/api/admin/unverified-accounts/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  function listBlockedRegistrationEmails() {
    requireAdminSession();
    return request("/api/admin/blocked-registration-emails");
  }

  function releaseBlockedRegistrationEmail(email) {
    requireAdminSession();
    return request("/api/admin/blocked-registration-emails/release", { method: "POST", body: { email } });
  }

  function getAdminStudent(id) {
    return request(`/api/admin/students/${encodeURIComponent(id)}`);
  }

  function getPublicProfile(id, { publicOnly = false } = {}) {
    return request(`/api/profiles/${encodeURIComponent(id)}`, { omitAuth: publicOnly });
  }

  function getMyUploadQuota() {
    return request("/api/profiles/me/upload-quota");
  }

  function sendContactMessage(data) {
    return request("/api/contact", { method: "POST", body: data, omitAuth: true, retry: false });
  }

  function analyzeAiFile(formData) {
    requireRole(["student", "admin"]);
    return request("/api/ai-assistant/analyze", { method: "POST", body: formData, retry: false });
  }

  function setStudentActive(id, isActive) {
    return request(`/api/admin/students/${encodeURIComponent(id)}/active`, {
      method: "PUT",
      body: { isActive },
    });
  }

  function setStudentBan(id, isBanned, banIp = true) {
    requireAdminSession();
    return request(`/api/admin/students/${encodeURIComponent(id)}/ban`, {
      method: "PUT",
      body: { isBanned, banIp },
    });
  }

  function deleteStudentAccount(id) {
    requireAdminSession();
    return request(`/api/admin/students/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  function createCohortAdmin(data) {
    return request("/api/admin/cohort-admins", { method: "POST", body: data });
  }

  function createVerifiedStudent(data) {
    requireAdminSession();
    return request("/api/admin/students", { method: "POST", body: data });
  }

  function listCohortAdmins() {
    return request("/api/admin/cohort-admins");
  }

  function listNotifications(page = 1, pageSize = 30) {
    return request(`/api/notifications?page=${page}&pageSize=${pageSize}`);
  }

  function broadcastReleaseNotification(data) {
    requireAdminSession();
    return request("/api/notifications/release", { method: "POST", body: data });
  }

  function markNotificationRead(id) {
    return request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "POST" });
  }

  function markAllNotificationsRead() {
    return request("/api/notifications/read-all", { method: "POST" });
  }

  function listAuditLogs({ page = 1, pageSize = 50, query = "", operation = "", role = "", statusCode = "", fromDate = "", toDate = "" } = {}) {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (query.trim()) params.set("query", query.trim());
    if (operation) params.set("operation", operation);
    if (role) params.set("role", role);
    if (statusCode) params.set("statusCode", String(statusCode));
    if (fromDate) params.set("fromUtc", new Date(`${fromDate}T00:00:00`).toISOString());
    if (toDate) {
      const endExclusive = new Date(`${toDate}T00:00:00`);
      endExclusive.setDate(endExclusive.getDate() + 1);
      params.set("toUtc", endExclusive.toISOString());
    }
    return request(`/api/admin/audit-logs?${params.toString()}`);
  }

  function trackVisit(visitorId) {
    return request("/api/analytics/visit", { method: "POST", body: { visitorId }, omitAuth: true, unwrap: false });
  }

  function getAdminAnalytics(days = 14) {
    return request(`/api/admin/analytics?days=${encodeURIComponent(days)}`);
  }

  function demoteCohortAdmin(id) {
    requireAdminSession();
    return request(`/api/admin/cohort-admins/${encodeURIComponent(id)}/demote`, { method: "POST" });
  }

  function promoteCohortAdminToSystemAdmin(id) {
    requireAdminSession();
    return request(`/api/admin/cohort-admins/${encodeURIComponent(id)}/promote-super`, { method: "POST" });
  }

  function demoteSystemAdminToCohortAdmin(id) {
    requireAdminSession();
    return request(`/api/admin/cohort-admins/${encodeURIComponent(id)}/demote-super`, { method: "POST" });
  }

  function promoteStudentToCohortAdmin(studentCode) {
    return request("/api/admin/cohort-admins/promote", {
      method: "POST",
      body: { studentCode },
    });
  }

  /**
   * Download a resource file (PDF/HTML/image) with automatic 401 refresh retry.
   * Public resources also retry anonymously if an expired token is present.
   * Returns { blob, filename, contentType }.
   */
  async function downloadResource(id, inline = false, retry = true, allowAuth = true) {
    const token = allowAuth ? getAccessToken() : null;
    const headers = { Accept: "application/pdf,text/html,image/*,*/*;q=0.8" };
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
      // The resource endpoint is public; a stale token should never block reading.
      try {
        return await downloadResource(id, inline, false, false);
      } catch (anonymousError) {
        if (anonymousError?.status !== 401 && anonymousError?.status !== 403) {
          throw anonymousError;
        }
      }
      try {
        await refreshToken();
        return downloadResource(id, inline, false, true);
      } catch (refreshError) {
        if (refreshError?.code === "session_expired") handleExpiredSession();
        throw refreshError;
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
    const contentType = response.headers.get("Content-Type") || blob.type || "";
    return { blob, filename, contentType };
  }

  return {
    getBaseUrl,
    setBaseUrl,
    getAccessToken,
    setAccessToken,
    hasRememberedSession,
    setRememberedSession,
    request,
    // health
    health,
    readiness,
    // auth
    registerStudent,
    verifyRegistrationEmail,
    resendRegistrationEmailCode,
    forgotPassword,
    resetPassword,
    login,
    googleSignIn,
    completeGoogleRegistration,
    refreshToken,
    logout,
    getCurrentUser,
    changePassword,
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
    listRelatedFiles,
    uploadResource,
    addDriveLink,
    deleteResource,
    updateResourceMetadata,
    replaceResourceFile,
    listFileTypes,
    createFileType,
    updateFileType,
    deleteFileType,
    setResourceWebOnly,
    listAdminStudents,
    listUnverifiedAccounts,
    verifyUnverifiedAccount,
    deleteUnverifiedAccount,
    listBlockedRegistrationEmails,
    releaseBlockedRegistrationEmail,
    getAdminStudent,
    getPublicProfile,
    getMyUploadQuota,
    sendContactMessage,
    analyzeAiFile,
    setStudentActive,
    setStudentBan,
    deleteStudentAccount,
    createCohortAdmin,
    createVerifiedStudent,
    listCohortAdmins,
    listAuditLogs,
    trackVisit,
    getAdminAnalytics,
    listNotifications,
    broadcastReleaseNotification,
    markNotificationRead,
    markAllNotificationsRead,
    demoteCohortAdmin,
    promoteCohortAdminToSystemAdmin,
    demoteSystemAdminToCohortAdmin,
    promoteStudentToCohortAdmin,
    downloadResource,
  };
})();
