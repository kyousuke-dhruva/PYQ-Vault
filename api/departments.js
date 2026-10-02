import { json, method } from './_lib/http.js';
import { getDepartments } from './_lib/catalog.js';
import { getPapers } from './_lib/catalog.js';
export default async function handler(req,res){ if(!method(req,res,['GET']))return; try{ const [deps,papers]=await Promise.all([getDepartments(),getPapers()]); const counts={}; papers.filter(p=>(p.status||'approved')==='approved').forEach(p=>counts[p.department_code||p.department]=(counts[p.department_code||p.department]||0)+1); return json(res,200,{departments:deps.map(d=>({...d,paper_count:counts[d.code]||0,count:counts[d.code]||0}))}); }catch(e){return json(res,500,{error:e.message})} }
