import { json, method } from './_lib/http.js';
import { getDepartments } from './_lib/catalog.js';
import { getPapers } from './_lib/catalog.js';
import { fileExistsCached } from './_lib/drive.js';
export default async function handler(req,res){ if(!method(req,res,['GET']))return; try{ const [deps,papers]=await Promise.all([getDepartments(),getPapers()]); const counts={}; const approved=await Promise.all(papers.filter(p=>(p.status||'approved')==='approved').map(async p=>({paper:p,exists:await fileExistsCached(p.drive_file_id)}))); approved.filter(x=>x.exists).forEach(({paper:p})=>counts[p.department_code||p.department]=(counts[p.department_code||p.department]||0)+1); return json(res,200,{departments:deps.map(d=>({...d,paper_count:counts[d.code]||0,count:counts[d.code]||0}))}); }catch(e){return json(res,500,{error:e.message})} }

