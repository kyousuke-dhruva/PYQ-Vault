import {useEffect,useState} from "react";
import {CheckCircle2,FileUp,UploadCloud} from "lucide-react";
import {getPublicDepartments} from "../../services/catalogService";
import {uploadTrustedPaper} from "../../services/adminService";
import {buildPaperFilename} from "../../utils/fileNaming";
import {MAX_PDF_SIZE_MB,validatePdfFile} from "../../utils/upload";
import {PAPER_TYPES} from "../../constants/paperTypes";

const COURSES=["BSc","BA","BCom"];
const SEMESTERS=[1,2,3,4,5,6,7,8];

export default function AdminUpload({user,onUploaded}){
  const[departments,setDepartments]=useState([]);
  useEffect(()=>{getPublicDepartments().then(setDepartments)},[]);
  const[state,setState]=useState({department:"",subject:"",course:"",semester:"",year:"",paperType:"MAJOR",title:"",notes:""});
  const[file,setFile]=useState(null),[status,setStatus]=useState("idle"),[message,setMessage]=useState(""),[result,setResult]=useState(null);
  const update=(key,value)=>setState(v=>({...v,[key]:value}));
  const submit=async e=>{
    e.preventDefault();setMessage("");
    const validationError=validatePdfFile(file);
    if(validationError){setStatus("error");setMessage(validationError);return}
    setStatus("loading");
    try{
      const response=await uploadTrustedPaper({...state,file,uploadedBy:user.id||user.email});
      setResult(response);
      setStatus("success");
      setMessage(response?.message||"Paper uploaded and published successfully.");
      onUploaded?.(response);
    }catch(error){setStatus("error");setMessage(error.message||"Upload failed.")}
  };
  if(status==="success")return <div className="admin-upload-success"><CheckCircle2 size={32}/><strong>Upload complete</strong><span>{message}</span><div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap"}}>{result?.driveUrl&&<a className="secondary-btn" href={result.driveUrl} target="_blank" rel="noreferrer">Open in Google Drive</a>}<button className="secondary-btn" onClick={()=>{setStatus("idle");setFile(null);setResult(null);setMessage("")}}>Upload another</button></div></div>;
  return <form className="admin-upload-form" onSubmit={submit}>
    <div className="admin-trusted-notice"><UploadCloud size={17}/><div><strong>Trusted admin upload</strong><span>Uploads by authenticated administrators bypass the contributor review queue and are published after server validation.</span></div></div>
    <div className="admin-upload-grid">
      <Field label="Department"><select required value={state.department} onChange={e=>update("department",e.target.value)}><option value="">Select department</option>{departments.map(d=><option key={d.id}>{d.name}</option>)}</select></Field>
      <Field label="Course"><select required value={state.course} onChange={e=>update("course",e.target.value)}><option value="">Select course</option>{COURSES.map(v=><option key={v}>{v}</option>)}</select></Field>
      <Field label="Year"><input required type="number" min="2000" max="2100" value={state.year} onChange={e=>update("year",e.target.value)} placeholder="2025"/></Field>
      <Field label="Semester"><select required value={state.semester} onChange={e=>update("semester",e.target.value)}><option value="">Select semester</option>{SEMESTERS.map(v=><option key={v}>{v}</option>)}</select></Field>
      <Field label="Subject / Course"><input required value={state.subject} onChange={e=>update("subject",e.target.value)} placeholder="e.g. Data Structures"/></Field>
      <Field label="Paper type"><select value={state.paperType} onChange={e=>update("paperType",e.target.value)}>{PAPER_TYPES.map(type=><option key={type.value} value={type.value}>{type.label}</option>)}</select></Field>
      <Field label="Paper title"><input required value={state.title} onChange={e=>update("title",e.target.value)} placeholder="Question paper title"/></Field>
      <Field label="Notes"><input value={state.notes} onChange={e=>update("notes",e.target.value)} placeholder="Optional notes"/></Field>
    </div>
    <div className="filename-preview"><span>Server-generated filename</span><code>{buildPaperFilename(state)}</code><small>The backend recalculates this name and creates the missing Drive path automatically: Department / Semester / Year / PDF.</small></div>
    <label className="admin-file-drop"><input type="file" accept="application/pdf,.pdf" onChange={e=>setFile(e.target.files?.[0]||null)}/><FileUp size={26}/><strong>{file?file.name:"Choose PDF"}</strong><small>PDF only Â· maximum {MAX_PDF_SIZE_MB} MB</small></label>
    {status==="error"&&<div className="admin-error">{message}</div>}
    <button className="primary-btn" disabled={status==="loading"}>{status==="loading"?"Uploadingâ€¦":"Upload & Publish"}</button>
  </form>;
}
function Field({label,children}){return <label className="admin-field"><span>{label}</span>{children}</label>}


