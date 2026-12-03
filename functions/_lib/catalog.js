import { readJson } from "./github.js";

export const papersFile = "data/papers.json";
export const departmentsFile = "data/departments.json";

export async function getPapers(env) {
  return readJson(papersFile, [], env);
}

export async function getDepartments(env) {
  return readJson(departmentsFile, [], env);
}

export function mapPaper(paper) {
  return {
    ...paper,
    department: paper.department_name || paper.department || paper.department_code || "",
    examType: paper.paper_type || paper.examType || "",
    paperType: paper.paper_type || paper.paperType || "",
  };
}
