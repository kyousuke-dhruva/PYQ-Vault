const DEPT_CODE_FALLBACK = {
  Botany: 'BOT', Chemistry: 'CHM', 'Computer Science & Engineering': 'CSE', Mathematics: 'MAT', Physics: 'PHY', Statistics: 'STA', Zoology: 'ZOO', Economics: 'ECO', Education: 'EDU', Geography: 'GGY', History: 'HIS', 'Mass Communication & Journalism': 'MCJ', Philosophy: 'PHI', Sociology: 'SOC', 'Political Science': 'POL', Commerce: 'COM', Assamese: 'ASM', English: 'ENG', Sanskrit: 'SKT'
};

function compact(value='') { return String(value).replace(/[^a-zA-Z0-9]+/g, ''); }

export function buildPaperFilename({department='', subject='', semester='', year=''}) {
  const code = department?.code || DEPT_CODE_FALLBACK[department] || compact(department).toUpperCase().slice(0, 5) || 'DEPT';
  const sem = String(semester || '').trim();
  const semOrdinal = sem ? `${['1st','2nd','3rd'][Number(sem)-1] || `${sem}th`}sem` : 'sem';
  return `${compact(code)}${compact(subject)}${semOrdinal}${compact(year)}.pdf`;
}
