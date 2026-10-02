import { json, method } from './_lib/http.js';
import { getPapers, mapPaper } from './_lib/catalog.js';
export default async function handler(req,res){ if(!method(req,res,['GET']))return; try{ const papers=await getPapers(); return json(res,200,{papers:papers.filter(p=>(p.status||'approved')==='approved').map(mapPaper)}); }catch(e){return json(res,500,{error:e.message})} }
