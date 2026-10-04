import {apiGet,apiPost,apiPatch,apiDelete,apiForm} from './api';
import {hasPermission as tierHasPermission,TIER_LABELS,TIER_DESCRIPTIONS} from './authService';
export const ADMIN_ROLES={REVIEWER:'reviewer',ADMIN:'admin',SUPER_ADMIN:'super_admin'};
export const ROLE_LABELS=TIER_LABELS;export const ROLE_DESCRIPTIONS=TIER_DESCRIPTIONS;export const hasPermission=tierHasPermission;
export async function adminLogin(email,password){const {signIn}=await import('./authService');return signIn(email,password)}
export async function getAdminSession(){const {getCurrentUserProfile}=await import('./authService');const user=await getCurrentUserProfile();if(!user)return null;if(!hasPermission(user.tier,'review_submissions')&&!hasPermission(user.tier,'read_papers'))return {...user,_adminDenied:true};return user}
export function storeAdminSession(){}export function clearAdminSession(){}export function getStoredAdmin(){return null}
export async function getPendingSubmissions(){const {items}=await apiGet('admin?action=review-queue');return items||[]}
export async function getSubmission(id){const items=await getPendingSubmissions();return items.find(x=>x.id===id)||null}
export async function reviewSubmission(id,action,rejection_reason=''){return apiPost('admin?action=review',{id,action,rejection_reason})}
export async function uploadTrustedPaper(payload){const form=new FormData();Object.entries(payload).forEach(([k,v])=>{if(v!==undefined&&v!==null)form.append(k,v)});return apiForm('admin?action=upload',form)}
export async function getAdminStats(){return apiGet('admin?action=stats')}
export async function getDriveStats(){return apiGet('admin?action=drive-stats')}
export async function getAuditLog(){const {logs}=await apiGet('admin?action=audit');return logs||[]}
export async function getAdmins(){const {admins}=await apiGet('admin?action=admins');return(admins||[]).map(p=>({...p,name:p.name||'Unnamed',role:p.tier||p.role||'reviewer',email:p.email||''}))}
export async function createAdmin(payload){return apiPost('admin?action=admin',{email:payload.email,password:payload.password,name:payload.name,tier:payload.tier||payload.role||'reviewer'})}
export async function updateAdmin(id,payload){const body={id};if(payload.tier||payload.role)body.tier=payload.tier||payload.role;if(typeof payload.is_active==="boolean")body.is_active=payload.is_active;if(payload.password)body.password=payload.password;const {admin}=await apiPatch('admin?action=admin',body);return admin}
export async function deleteAdmin(id){return apiDelete('admin?action=admin',{id})}
export async function getPapers(){const {papers}=await apiGet('admin?action=papers');return papers||[]}
export async function getDepartments(){const {departments}=await apiGet('admin?action=departments');return departments||[]}
export async function getAdminProfile(){const {user}=await apiGet('admin?action=profile');return user}
export async function updateAdminProfile(payload){const {user}=await apiPatch('admin?action=profile',{name:payload.name});return user}

