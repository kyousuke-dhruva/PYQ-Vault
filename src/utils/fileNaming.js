const DEPT_CODE_FALLBACK = {
  Botany: 'BOT',
  Chemistry: 'CHM',
  'Computer Science & Engineering': 'CSE',
  Mathematics: 'MAT',
  Physics: 'PHY',
  Statistics: 'STA',
  Zoology: 'ZOO',
  Economics: 'ECO',
  Education: 'EDU',
  Geography: 'GGY',
  History: 'HIS',
  'Mass Communication & Journalism': 'MCJ',
  Philosophy: 'PHI',
  Sociology: 'SOC',
  'Political Science': 'POL',
  Commerce: 'COM',
  Assamese: 'ASM',
  English: 'ENG',
  Sanskrit: 'SKT'
};

function compact(value='') {
  return String(value).replace(/[^a-zA-Z0-9]+/g, '');
}

function formatPaperType(value='') {
  const type = String(value || '').trim().toUpperCase();

  const labels = {
    MAJOR: 'MAJOR',
    MAJOR_MID_SEM: 'MAJOR-MID-SEM',
    MINOR: 'MINOR',
    MINOR_MID_SEM: 'MINOR-MID-SEM',
    VAC: 'VAC',
    AEC: 'AEC',
    MDC: 'MDC',
    SEC: 'SEC',
    SEC_MID_SEM: 'SEC-MID-SEM'
  };

  return labels[type] || compact(type) || 'MAJOR';
}

export function buildPaperFilename({
  department='',
  subject='',
  semester='',
  year='',
  paperType=''
}) {
  const code =
    department?.code ||
    DEPT_CODE_FALLBACK[department] ||
    compact(department).toUpperCase().slice(0, 5) ||
    'DEPT';

  const type = formatPaperType(paperType);
  const sem = String(semester || '').trim();
  const semesterPart = sem ? `${sem}Sem` : 'Sem';

  return `${compact(code)}(${type})${compact(subject)}${semesterPart}${compact(year)}.pdf`;
}
