import {apiGet} from './api';
import {departments as fallbackDepartments} from '../data/departments';
export async function getPublicDepartments(){try{const {departments}=await apiGet('departments');return departments?.length?departments:fallbackDepartments}catch{return fallbackDepartments}}
export async function getDepartmentPaperCounts(){return getPublicDepartments()}
