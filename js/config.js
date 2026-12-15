/**
 * ==========================================================
 * Config / constants — Qalam Academic Design System (QADS v1.0)
 * ----------------------------------------------------------
 * Keeps exact CourseHub backend settings and enum values
 * while exposing 100% pure Arabic UI labels.
 * ==========================================================
 */

window.CourseHub = window.CourseHub || {};

window.CourseHub.config = {
  API_BASE_URL: String(window.CH_API_BASE_URL ?? "https://coursehub-app.runasp.net").replace(/\/+$/, ""),
  TOKEN_KEY: "coursehub_access_token",

  YEARS: [
    { value: "1", label: "المستوى 1" },
    { value: "2", label: "المستوى 2" },
    { value: "3", label: "المستوى 3" },
    { value: "4", label: "المستوى 4" },
  ],

  TERMS: [
    { value: "1", label: "الفصل الأول" },
    { value: "2", label: "الفصل الثاني" },
  ],

  // Backend enum values stay exact ("LectureNotes", "Summary", "PreviousExam")
  CATEGORIES: [
    {
      value: "PreviousExam",
      label: "اختبار سابق",
      pluralLabel: "اختبارات سابقة",
      tone: "exam",
      icon: "quiz",
    },
    {
      value: "Summary",
      label: "ملخص",
      pluralLabel: "ملخصات",
      tone: "summary",
      icon: "menu_book",
    },
    {
      value: "LectureNotes",
      label: "شرائح ومحاضرات",
      pluralLabel: "شرائح ومحاضرات",
      tone: "lecture",
      icon: "slideshow",
    },
  ],

  ALLOWED_EXTENSIONS: ["pdf", "html"],
  MAX_FILE_SIZE: 20 * 1024 * 1024, // 20 م.ب (حد الخادم)
};
