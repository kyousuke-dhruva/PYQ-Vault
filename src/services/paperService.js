import { apiGet } from './api';

function normalize(value) {
  return String(value ?? '')
    .trim()
    .toUpperCase();
}

function mapPaper(p) {
  const paperType = p.paper_type || p.paperType || '';
  const isVAC = normalize(paperType) === 'VAC';

  return {
    ...p,
    department: isVAC
      ? ''
      : p.department_name || p.department || p.department_code || '',
    department_name: isVAC ? '' : p.department_name,
    department_code: isVAC ? '' : p.department_code,
    examType: paperType,
    paperType
  };
}

export async function getPapers() {
  const { papers } = await apiGet('papers');
  return (papers || []).map(mapPaper);
}

export async function getPaperById(id) {
  const papers = await getPapers();
  return papers.find(p => p.id === id) || null;
}

export function filterPapers(source, filters) {
  return source.filter(p => {
    if (
      filters.search &&
      !`${p.title || ''} ${p.subject || ''} ${p.department || ''} ${p.course || ''}`
        .toLowerCase()
        .includes(filters.search.toLowerCase())
    ) {
      return false;
    }

    if (
      filters.course &&
      normalize(p.course) !== normalize(filters.course)
    ) {
      return false;
    }

    if (
      filters.level &&
      normalize(p.level) !== normalize(filters.level)
    ) {
      return false;
    }

    if (
      filters.semester &&
      String(p.semester) !== String(filters.semester)
    ) {
      return false;
    }

    if (
      filters.department &&
      normalize(p.department) !== normalize(filters.department) &&
      normalize(p.department_code) !== normalize(filters.department)
    ) {
      return false;
    }

    if (
      filters.year &&
      String(p.year) !== String(filters.year)
    ) {
      return false;
    }

    if (
      filters.paperType &&
      p.paperType !== filters.paperType &&
      p.examType !== filters.paperType
    ) {
      return false;
    }

    return true;
  });
}

export function getPaperFileUrl(
  paperOrId,
  { download = false } = {}
) {
  const id =
    typeof paperOrId === 'string'
      ? paperOrId
      : paperOrId?.id;

  if (!id) return '';

  return `/api/paper-file?id=${encodeURIComponent(id)}${
    download ? '&download=true' : ''
  }`;
}
