import {apiForm} from './api';
export async function submitContribution(payload){const form=new FormData();Object.entries(payload).forEach(([k,v])=>{if(v!==undefined&&v!==null)form.append(k,v)});return apiForm('contribute',form)}
