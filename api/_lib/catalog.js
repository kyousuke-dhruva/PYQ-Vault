import { readJson } from './github.js';
export const papersFile = 'data/papers.json';
export const departmentsFile = 'data/departments.json';
export async function getPapers() { return readJson(papersFile, []); }
export async function getDepartments() { return readJson(departmentsFile, []); }
export function mapPaper(p) { return { ...p, department: p.department_name || p.department || p.department_code || '', examType: p.paper_type || p.examType || '', paperType: p.paper_type || p.paperType || '' }; }
