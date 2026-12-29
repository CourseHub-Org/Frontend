module.exports = {
  content: ["./index.html", "./offline.html", "./leaderboard-preview.html", "./js/**/*.js"],
  theme: {
    extend: {
      colors: {
        p: "#0759c7", pc: "#0876e5", s: "#08aee2", b: "#08aee2",
        sv: "#eaf3ff", bg: "#f4f9ff", lo: "#eaf2fb", ov: "#d5e4f5",
        mu: "#53657b", ok: "#15803d", er: "#c62828"
      },
      fontFamily: { sans: ['"IBM Plex Sans Arabic"', "sans-serif"] }
    }
  }
};
