/**
 * ==========================================================
 * Config / constants
 * ----------------------------------------------------------
 * Central place for fixed values and backend settings.
 *
 * BACKEND BASE URL:
 * Set API_BASE_URL below (or set window.CH_API_BASE_URL in
 * index.html before js/config.js loads). Every request in
 * the app uses this value.
 *
 * Example:
 *   API_BASE_URL: "https://your-coursehub-api.example.com"
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.config = {
  // ----- Backend -----
  API_BASE_URL: String(window.CH_API_BASE_URL ?? "https://coursehub-app.runasp.net").replace(/\/+$/, ""),
  TOKEN_KEY: "coursehub_access_token",
  REMEMBER_ME_KEY: "coursehub_remember_me",

  // ----- Static UI options (aligned with backend schemas) -----
  YEARS: ["Year 1", "Year 2", "Year 3", "Year 4"],
  TERMS: ["Semester 1", "Semester 2"],

  // Backend resource categories (upload form / filters)
  CATEGORIES: [
    { value: "LectureNotes", label: "ملاحظات محاضرات" },
    { value: "Summary", label: "ملخص" },
    { value: "PreviousExam", label: "امتحان سابق" },
    { value: "UserCreatedExam", label: "امتحان من إعداد الطالب" },
    { value: "QuestionBank", label: "بنك أسئلة" },
    { value: "SolvedQuestions", label: "أسئلة محلولة" },
    { value: "Quiz", label: "كويز" },
    { value: "Assignment", label: "أسايمنت" },
    { value: "AssignmentSolution", label: "حل أسايمنت" },
    { value: "LabSheet", label: "شيت عملي" },
    { value: "Material", label: "ماتيريال" },
  ],

  // Allowed upload extensions. The backend must accept the same list.
  ALLOWED_EXTENSIONS: ["pdf", "html", "htm", "jpg", "jpeg", "png", "webp"],
  MAX_FILE_SIZE: 3 * 1024 * 1024, // 3 MiB per file; account quota is enforced by the API.
  MAX_USER_UPLOAD_SIZE: 50 * 1024 * 1024,
};

// Keep upload/edit categories available while sharing the narrower file filters.
window.CourseHub.config.FILE_FILTER_CATEGORIES = window.CourseHub.config.CATEGORIES
  .filter(item => !["Assignment", "AssignmentSolution"].includes(item.value));
