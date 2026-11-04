import {apiGet} from './api';
import {departments as fallbackDepartments} from '../data/departments';

function isValidDepartments(data) {
  return Array.isArray(data) &&
    data.length > 0 &&
    data.every(d =>
      d &&
      typeof d.id === 'string' && d.id.trim() &&
      typeof d.name === 'string' && d.name.trim() &&
      typeof d.code === 'string' && d.code.trim() &&
      typeof d.faculty === 'string' && d.faculty.trim()
    );
}

export async function getPublicDepartments() {
  try {
    const response = await apiGet('departments');
    const departments = response?.departments;

    return isValidDepartments(departments)
      ? departments
      : fallbackDepartments;
  } catch (error) {
    console.error("Failed to fetch departments. Using fallback data:", error);
    return fallbackDepartments;
  }
}

export async function getDepartmentPaperCounts() {
  return getPublicDepartments();
}
