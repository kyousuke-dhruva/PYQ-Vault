import {apiGet,apiPost} from './api';
export const TIERS={VIEWER:'viewer',MODERATOR:'moderator',ADMIN:'admin',SUPER_ADMIN:'super_admin'};
export const TIER_LABELS={viewer:'Viewer',moderator:'Moderator',admin:'Admin',super_admin:'Super Admin'};
export const TIER_DESCRIPTIONS={viewer:'Read approved papers only.',moderator:'Review contributor submissions and manage the review queue.',admin:'Review submissions and publish trusted papers.',super_admin:'Full control over administrators, content, settings and audit access.'};
export const TIER_RANK={viewer:0,moderator:1,admin:2,super_admin:3};
export function tierLabel(tier){return TIER_LABELS[tier]||tier||'Unknown'}
export function hasTierAtLeast(tier,required){return (TIER_RANK[tier]??-1)>=(TIER_RANK[required]??99)}
export function hasPermission(tier,permission){const p={viewer:['read_papers'],moderator:['read_papers','review_submissions','view_drive_stats','view_audit_log'],admin:['read_papers','review_submissions','publish_papers','manage_papers','view_drive_stats','view_audit_log'],super_admin:['read_papers','review_submissions','publish_papers','manage_papers','manage_departments','manage_admins','manage_settings','view_drive_stats','view_audit_log']};return(p[tier]||[]).includes(permission)}
export async function getCurrentUserProfile(){const {user}=await apiGet('auth');return user||null}
export async function signIn(email,password){const {user}=await apiPost('auth',{email,password});return user}
export async function signOut(){await fetch('/api/auth',{method:'DELETE',credentials:'include'})}
export function subscribeToAuthChanges(){return {data:{subscription:{unsubscribe(){}}}}}
