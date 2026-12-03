const FALLBACK = {
  Botany: "BOT",
  Chemistry: "CHM",
  "Computer Science & Engineering": "CSE",
  Mathematics: "MAT",
  Physics: "PHY",
  Statistics: "STA",
  Zoology: "ZOO",
  Economics: "ECO",
  Education: "EDU",
  Geography: "GGY",
  History: "HIS",
  "Mass Communication & Journalism": "MCJ",
  Philosophy: "PHI",
  Sociology: "SOC",
  "Political Science": "POL",
  Commerce: "COM",
  Assamese: "ASM",
  English: "ENG",
  Sanskrit: "SKT",
};

export function safe(value = "") {
  return String(value).replace(/[^a-zA-Z0-9]+/g, "");
}

function formatPaperType(value = "") {
  const type = String(value || "").trim().toUpperCase();
  const labels = {
    MAJOR: "MAJOR",
    MAJOR_MID_SEM: "MAJOR-MID-SEM",
    MINOR: "MINOR",
    MINOR_MID_SEM: "MINOR-MID-SEM",
    VAC: "VAC",
    AEC: "AEC",
    MDC: "MDC",
    SEC: "SEC",
    SEC_MID_SEM: "SEC-MID-SEM",
  };
  return labels[type] || safe(type) || "MAJOR";
}

export function buildFilename({
  department = "",
  subject = "",
  semester = "",
  year = "",
  paperType = "",
}) {
  const name = typeof department === "object" ? department.name : department;
  const code = typeof department === "object"
    ? (department.code || safe(name).toUpperCase().slice(0, 5))
    : (FALLBACK[name] || safe(name).toUpperCase().slice(0, 5) || "DEPT");

  const type = formatPaperType(paperType);
  const sem = String(semester || "").trim();
  const semesterPart = sem ? `${sem}Sem` : "Sem";

  return `${safe(code)}(${type})${safe(subject)}${semesterPart}${safe(year)}.pdf`;
}
