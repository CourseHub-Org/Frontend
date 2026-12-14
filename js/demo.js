/**
 * ==========================================================
 * Guest preview mode (client-side mock API)
 * ----------------------------------------------------------
 * Lets anyone explore the full frontend (including Admin,
 * Library, PDF preview/download, and Upload) before setting
 * window.CH_API_BASE_URL / config.API_BASE_URL.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.demo = (() => {
  const GUEST_KEY = "coursehub_guest_mode";
  const DATA_KEY = "coursehub_guest_data_v1";

  const GUEST_USER = Object.freeze({
    id: 9001,
    fullName: "حساب ضيف",
    email: "guest@coursehub.demo",
    role: "Admin",
    studentCode: "20260001",
    enrollmentYear: 2024,
    suggestedLevel: 3,
    specialization: { id: 1, name: "Computer Science", code: "CS" },
  });

  const uploadedBlobs = new Map();

  function isGuestMode() {
    try {
      return sessionStorage.getItem(GUEST_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function needsBaseUrl() {
    const base = String(
      window.CourseHub.config?.API_BASE_URL || window.CH_API_BASE_URL || ""
    ).trim();
    return !base;
  }

  function enterGuestMode() {
    try {
      sessionStorage.setItem(GUEST_KEY, "1");
    } catch (_) {
      /* Optional persistence. */
    }
    return guestSession();
  }

  function exitGuestMode() {
    try {
      sessionStorage.removeItem(GUEST_KEY);
    } catch (_) {
      /* Optional persistence. */
    }
  }

  function guestSession() {
    return {
      accessToken: "guest-preview-token",
      expiresAtUtc: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      user: GUEST_USER,
    };
  }

  function seedData() {
    const now = Date.now();
    const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString();

    const specializations = [
      { id: 1, name: "علوم الحاسوب", code: "CS", description: "الخوارزميات والأنظمة", isActive: true },
      { id: 2, name: "هندسة البرمجيات", code: "SE", description: "المعمارية والاختبار", isActive: true },
      { id: 3, name: "الذكاء الاصطناعي", code: "AI", description: "تعلم الآلة وعلوم البيانات", isActive: true },
    ];

    const subjects = [
      {
        id: 101,
        code: "CS101",
        name: "أساسيات البرمجة",
        description: "حل المشكلات والتحكم والعودية وهيكلة البرامج.",
        isActive: true,
        specializations: [
          { specializationId: 1, level: 1, semester: 1 },
          { specializationId: 2, level: 1, semester: 1 },
          { specializationId: 3, level: 1, semester: 1 },
        ],
      },
      {
        id: 102,
        code: "CS204",
        name: "هياكل البيانات والخوارزميات",
        description: "الأشجار والرسوم البيانية والفرز وتحليل التعقيد.",
        isActive: true,
        specializations: [
          { specializationId: 1, level: 2, semester: 1 },
          { specializationId: 2, level: 2, semester: 1 },
        ],
      },
      {
        id: 103,
        code: "SE210",
        name: "نظم قواعد البيانات",
        description: "التصميم العلائقي وSQL والفهرسة والمعاملات.",
        isActive: true,
        specializations: [
          { specializationId: 1, level: 2, semester: 2 },
          { specializationId: 2, level: 2, semester: 2 },
        ],
      },
      {
        id: 104,
        code: "AI310",
        name: "تعلم الآلة",
        description: "التعلم الموجّه والتنظيم والشبكات العصبية والتقييم.",
        isActive: true,
        specializations: [
          { specializationId: 3, level: 3, semester: 1 },
          { specializationId: 1, level: 3, semester: 2 },
        ],
      },
      {
        id: 105,
        code: "SE414",
        name: "هندسة البرمجيات",
        description: "المعمارية النظيفة والتصميم والاختبار والنشر.",
        isActive: true,
        specializations: [
          { specializationId: 2, level: 4, semester: 1 },
          { specializationId: 1, level: 4, semester: 1 },
        ],
      },
      {
        id: 106,
        code: "CS308",
        name: "نظم التشغيل",
        description: "العمليات والجدولة والذاكرة الافتراضية ونظم الملفات.",
        isActive: true,
        specializations: [
          { specializationId: 1, level: 3, semester: 1 },
        ],
      },
    ];

    const resources = [
      {
        id: 1001,
        title: "الأسبوع 07 — المعمارية النظيفة",
        description: "قاعدة الاعتماديات وفصل الطبقات.",
        category: "LectureNotes",
        academicYear: 2026,
        fileName: "SE414-Week07.pdf",
        fileSize: 2_450_000,
        uploadedAt: daysAgo(1),
        subject: { id: 105, code: "SE414", name: "هندسة البرمجيات" },
        uploader: { id: 2, fullName: "مريم خالد" },
      },
      {
        id: 1002,
        title: "ملخص منتصف الفصل — الأشجار والرسوم البيانية",
        description: "BFS وDFS وDijkstra وأمثلة سريعة.",
        category: "Summary",
        academicYear: 2026,
        fileName: "CS204-Midterm-Summary.pdf",
        fileSize: 1_180_000,
        uploadedAt: daysAgo(2),
        subject: { id: 102, code: "CS204", name: "هياكل البيانات والخوارزميات" },
        uploader: { id: 3, fullName: "عمر حسن" },
      },
      {
        id: 1003,
        title: "الامتحان النهائي — ربيع 2025",
        description: "أسئلة التطبيع واستعلامات SQL.",
        category: "PreviousExam",
        academicYear: 2025,
        fileName: "SE210-Final-2025.pdf",
        fileSize: 890_000,
        uploadedAt: daysAgo(3),
        subject: { id: 103, code: "SE210", name: "نظم قواعد البيانات" },
        uploader: { id: 4, fullName: "نور علي" },
      },
      {
        id: 1004,
        title: "ملاحظات الانحدار والتنظيم L1/L2",
        description: "موازنة الانحياز والتباين والتحقق المتقاطع.",
        category: "LectureNotes",
        academicYear: 2026,
        fileName: "AI310-Regularization.pdf",
        fileSize: 3_120_000,
        uploadedAt: daysAgo(4),
        subject: { id: 104, code: "AI310", name: "تعلم الآلة" },
        uploader: { id: 5, fullName: "يوسف طارق" },
      },
      {
        id: 1005,
        title: "ملخص الذاكرة الافتراضية والصفحات",
        description: "جداول الصفحات وTLB وخوارزميات الاستبدال.",
        category: "Summary",
        academicYear: 2025,
        fileName: "CS308-Paging.pdf",
        fileSize: 1_540_000,
        uploadedAt: daysAgo(5),
        subject: { id: 106, code: "CS308", name: "نظم التشغيل" },
        uploader: { id: 2, fullName: "مريم خالد" },
      },
      {
        id: 1006,
        title: "امتحان منتصف الفصل — خريف 2025",
        description: "تتبع العودية والمصفوفات.",
        category: "PreviousExam",
        academicYear: 2025,
        fileName: "CS101-Midterm-2025.pdf",
        fileSize: 640_000,
        uploadedAt: daysAgo(7),
        subject: { id: 101, code: "CS101", name: "أساسيات البرمجة" },
        uploader: { id: 3, fullName: "عمر حسن" },
      },
    ];

    return { nextId: 2000, specializations, subjects, resources };
  }

  function loadState() {
    try {
      const raw = sessionStorage.getItem(DATA_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      /* Fall back to fresh seed. */
    }
    const seeded = seedData();
    saveState(seeded);
    return seeded;
  }

  function saveState(state) {
    try {
      sessionStorage.setItem(DATA_KEY, JSON.stringify(state));
    } catch (_) {
      /* Ignore storage quota issues. */
    }
  }

  function escapePdfText(text) {
    return String(text ?? "")
      .replace(/[^\x20-\x7E]/g, " ")
      .replaceAll("\\", "\\\\")
      .replaceAll("(", "\\(")
      .replaceAll(")", "\\)");
  }

  function buildSamplePdfBlob(resource) {
    const code = escapePdfText(resource?.subject?.code || "COURSE");
    const file = escapePdfText(resource?.fileName || "sample.pdf");
    const note = escapePdfText("CourseHub Guest Preview - Set CH_API_BASE_URL to connect backend.");
    const stream = `BT\n/F1 18 Tf\n56 740 Td\n(${code} - ${file}) Tj\n/F1 12 Tf\n0 -28 Td\n(${note}) Tj\nET`;
    const objects = [
      "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
      "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
      "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
      "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
      `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (const obj of objects) {
      offsets.push(pdf.length);
      pdf += obj;
    }
    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i += 1) {
      pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return new Blob([pdf], { type: "application/pdf" });
  }

  function paginate(items, page = 1, pageSize = 50) {
    const safeSize = Math.min(50, Math.max(1, Number(pageSize) || 50));
    const totalCount = items.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
    const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const start = (current - 1) * safeSize;
    return {
      items: items.slice(start, start + safeSize),
      page: current,
      pageSize: safeSize,
      totalCount,
      totalPages,
    };
  }

  const mockApi = {
    async refreshToken() {
      return guestSession();
    },
    async logout() {
      exitGuestMode();
      return null;
    },
    async getCurrentUser() {
      return GUEST_USER;
    },
    async listSpecializations(includeInactive = false) {
      const state = loadState();
      return includeInactive
        ? state.specializations
        : state.specializations.filter((sp) => sp.isActive !== false);
    },
    async createSpecialization(data) {
      const state = loadState();
      const created = {
        id: state.nextId++,
        name: data.name,
        code: data.code,
        description: data.description || null,
        isActive: data.isActive !== false,
      };
      state.specializations.push(created);
      saveState(state);
      return created;
    },
    async updateSpecialization(id, data) {
      const state = loadState();
      const target = state.specializations.find((sp) => String(sp.id) === String(id));
      if (target) {
        target.name = data.name;
        target.code = data.code;
        target.description = data.description || null;
        target.isActive = data.isActive !== false;
        saveState(state);
      }
      return target || null;
    },
    async deleteSpecialization(id) {
      const state = loadState();
      state.specializations = state.specializations.filter((sp) => String(sp.id) !== String(id));
      saveState(state);
      return null;
    },
    async listSubjects(filters = {}) {
      const state = loadState();
      return state.subjects.filter((subject) => {
        if (!filters.includeInactive && subject.isActive === false) return false;
        const links = subject.specializations || [];
        if (filters.level && !links.some((l) => Number(l.level) === Number(filters.level))) return false;
        if (filters.semester && !links.some((l) => Number(l.semester) === Number(filters.semester))) return false;
        if (
          filters.specializationId &&
          !links.some((l) => Number(l.specializationId) === Number(filters.specializationId))
        ) {
          return false;
        }
        return true;
      });
    },
    async getSubject(id) {
      const state = loadState();
      return state.subjects.find((s) => String(s.id) === String(id)) || null;
    },
    async createSubject(data) {
      const state = loadState();
      const created = {
        id: state.nextId++,
        name: data.name,
        code: data.code,
        description: data.description || null,
        isActive: data.isActive !== false,
        specializations: data.specializations || [],
      };
      state.subjects.push(created);
      saveState(state);
      return created;
    },
    async updateSubject(id, data) {
      const state = loadState();
      const target = state.subjects.find((s) => String(s.id) === String(id));
      if (target) {
        target.name = data.name;
        target.code = data.code;
        target.description = data.description || null;
        target.isActive = data.isActive !== false;
        target.specializations = data.specializations || [];
        saveState(state);
      }
      return target || null;
    },
    async deleteSubject(id) {
      const state = loadState();
      const hasResources = state.resources.some((r) => String(r.subject?.id) === String(id));
      if (hasResources) {
        const target = state.subjects.find((s) => String(s.id) === String(id));
        if (target) target.isActive = false;
        saveState(state);
        return { outcome: "deactivated" };
      }
      state.subjects = state.subjects.filter((s) => String(s.id) !== String(id));
      saveState(state);
      return { outcome: "deleted" };
    },
    async listResourcesForSubject(subjectId, opts = {}) {
      return this.searchResources({ subjectId, ...opts });
    },
    async searchResources({ query = "", subjectId, category, order = "desc", page = 1, pageSize = 50 } = {}) {
      const state = loadState();
      const q = String(query || "").trim().toLowerCase();
      let list = [...state.resources];
      if (subjectId) list = list.filter((r) => String(r.subject?.id) === String(subjectId));
      if (category) list = list.filter((r) => r.category === category);
      if (q) {
        list = list.filter((r) =>
          `${r.title || ""} ${r.description || ""} ${r.subject?.name || ""} ${r.subject?.code || ""}`
            .toLowerCase()
            .includes(q)
        );
      }
      const dir = order === "asc" ? 1 : -1;
      list.sort((a, b) => (Date.parse(a.uploadedAt) - Date.parse(b.uploadedAt)) * dir);
      return paginate(list, page, pageSize);
    },
    async getResource(id) {
      const state = loadState();
      return state.resources.find((r) => String(r.id) === String(id)) || null;
    },
    async uploadResource(formData) {
      const state = loadState();
      const subjectId = String(formData.get("subjectId") || "");
      const subject = state.subjects.find((s) => String(s.id) === subjectId);
      const file = formData.get("file");
      const year = formData.get("academicYear");
      const id = state.nextId++;
      const created = {
        id,
        title: String(formData.get("title") || "Untitled"),
        description: String(formData.get("description") || ""),
        category: String(formData.get("category") || "LectureNotes"),
        academicYear: year ? Number(year) : null,
        fileName: file?.name || "resource.pdf",
        fileSize: file?.size || 256_000,
        uploadedAt: new Date().toISOString(),
        subject: subject ? { id: subject.id, code: subject.code, name: subject.name } : null,
        uploader: { id: GUEST_USER.id, fullName: GUEST_USER.fullName },
      };
      if (file instanceof Blob) uploadedBlobs.set(String(id), file);
      state.resources.unshift(created);
      saveState(state);
      return created;
    },
    async deleteResource(id) {
      const state = loadState();
      state.resources = state.resources.filter((r) => String(r.id) !== String(id));
      uploadedBlobs.delete(String(id));
      saveState(state);
      return null;
    },
    async downloadResource(id) {
      const state = loadState();
      const resource = state.resources.find((r) => String(r.id) === String(id));
      const blob = uploadedBlobs.get(String(id)) || buildSamplePdfBlob(resource);
      return { blob, filename: resource?.fileName || `resource-${id}.pdf` };
    },
  };

  return {
    isGuestMode,
    needsBaseUrl,
    enterGuestMode,
    exitGuestMode,
    guestSession,
    api: mockApi,
  };
})();
