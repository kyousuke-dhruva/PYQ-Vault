import {useEffect,useState} from "react";
import {CheckCircle2,FileUp,ShieldCheck,UploadCloud} from "lucide-react";
import {getPublicDepartments} from "../../services/catalogService";
import {uploadTrustedPaper} from "../../services/adminService";
import {buildPaperFilename} from "../../utils/fileNaming";
import {
  MAX_PDF_SIZE,
  MAX_PDF_SIZE_MB,
  validatePdfFile
} from "../../utils/upload";
import {PAPER_TYPES} from "../../constants/paperTypes";
import "../Contribute/contribute.css";

const COURSES=["BSc","BA","BCom"];
const SEMESTERS=[1,2,3,4,5,6,7,8];

export default function AdminUpload({user,onUploaded}){
  const[departments,setDepartments]=useState([]);

  const[state,setState]=useState({
    department:"",
    subject:"",
    level:"",
    course:"",
    semester:"",
    year:"",
    paperType:"MAJOR",
    notes:""
  });

  const[file,setFile]=useState(null);
  const[status,setStatus]=useState("idle");
  const[message,setMessage]=useState("");
  const[result,setResult]=useState(null);

  useEffect(()=>{
    getPublicDepartments().then(setDepartments);
  },[]);

  const update=(key,value)=>setState(v=>({...v,[key]:value}));

  const submit=async e=>{
    e.preventDefault();
    setMessage("");

    const validationError=validatePdfFile(file);

    if(validationError){
      setStatus("error");
      setMessage(validationError);
      return;
    }

    setStatus("loading");

    try{
      const response=await uploadTrustedPaper({
        ...state,
        file,
        uploadedBy:user.id||user.email
      });

      setResult(response);
      setStatus("success");

      setMessage(
        response?.message||
        "Paper uploaded and published successfully."
      );

      onUploaded?.(response);

    }catch(error){
      setStatus("error");
      setMessage(
        error.message||
        "Upload failed. Please try again."
      );
    }
  };

  if(status==="success"){
    return(
      <div className="contribution-success">
        <CheckCircle2 size={42}/>

        <h1>Upload complete</h1>

        <p>
          The paper has been published successfully and added to the
          question-paper library.
        </p>

        <div
          style={{
            display:"flex",
            gap:10,
            justifyContent:"center",
            flexWrap:"wrap"
          }}
        >
          {result?.driveUrl&&(
            <a
              className="secondary-btn"
              href={result.driveUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Drive
            </a>
          )}

          <button
            className="secondary-btn"
            onClick={()=>{
              setStatus("idle");
              setFile(null);
              setResult(null);
              setMessage("");

              setState({
                department:"",
    subject:"",
    level:"",
    course:"",
                semester:"",
                year:"",
                paperType:"MAJOR",
                notes:""
              });
            }}
          >
            Upload another paper
          </button>
        </div>
      </div>
    );
  }

  return(
    <form
      className="contribution-form admin-contribution-form"
      onSubmit={submit}
    >

      <div className="review-notice admin-trusted-notice">
        <ShieldCheck size={21}/>

        <div>
          <strong>Trusted admin upload</strong>

          <p>
            This upload is performed by an authenticated administrator.
            It bypasses the contributor review queue and is published
            immediately after server validation.
          </p>
        </div>
      </div>

      <div className="form-grid">

        <Field label="Department">
          <select
            required
            value={state.department}
            onChange={e=>update("department",e.target.value)}
          >
            <option value="">
              Select department
            </option>

            {departments.map(d=>(
              <option
                key={d.id}
                value={d.name}
              >
                {d.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Level">
          <select
            required
            value={state.level}
            onChange={e=>update("level",e.target.value)}
          >
            <option value="">
              Select level
            </option>
            <option value="UG">
              UG
            </option>
            <option value="PG">
              PG
            </option>
          </select>
        </Field>

        <Field label="Course / Programme">
          <select
            required
            value={state.course}
            onChange={e=>update("course",e.target.value)}
          >
            <option value="">
              Select course
            </option>

            {COURSES.map(v=>(
              <option
                key={v}
                value={v}
              >
                {v}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Subject / Paper Code">
          <input
            required
            value={state.subject}
            onChange={e=>update("subject",e.target.value)}
            placeholder="e.g. CSE5104C"
          />
        </Field>

        <Field label="Semester">
          <select
            required
            value={state.semester}
            onChange={e=>update("semester",e.target.value)}
          >
            <option value="">
              Select semester
            </option>

            {SEMESTERS.map(v=>(
              <option
                key={v}
                value={v}
              >
                {v}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Year">
          <input
            required
            type="text" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={state.year} onChange={e=>update("year",e.target.value.replace(/\D/g,"").slice(0,4))} placeholder="2025"
          />
        </Field>

        <Field label="Paper type">
          <select
            value={state.paperType}
            onChange={e=>update("paperType",e.target.value)}
          >
            {PAPER_TYPES.map(type=>(
              <option
                key={type.value}
                value={type.value}
              >
                {type.label}
              </option>
            ))}
          </select>
        </Field>

      </div>

      <div className="filename-preview">
        <span>Public filename</span>

        <code>
          {buildPaperFilename(state)}
        </code>

        <small>
          This name is generated from the department code, subject,
          semester and year. The server will recalculate it before
          storing the file.
        </small>
      </div>

      <label
        className={`file-drop${file?" file-selected":""}`}
      >
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={e=>{
            setFile(e.target.files?.[0]||null);
            setMessage("");
            setStatus("idle");
          }}
        />

        {file ? (
          <>
            <CheckCircle2 size={28}/>

            <strong>
              {file.name}
            </strong>

            <small>
              PDF selected · Click to replace
            </small>
          </>
        ) : (
          <>
            <UploadCloud size={28}/>

            <strong>
              Choose a PDF to upload
            </strong>

            <small>
              PDF only · maximum {MAX_PDF_SIZE_MB} MB
            </small>
          </>
        )}
      </label>

      {file && file.size > MAX_PDF_SIZE && (
        <div className="file-size-warning">
          <strong>
            ? File size exceeded
          </strong>

          <span>
            {(file.size/(1024*1024)).toFixed(2)} MB selected.
            The maximum allowed size is {MAX_PDF_SIZE_MB} MB.
          </span>
        </div>
      )}

      <Field label="Notes">
        <textarea
          value={state.notes}
          onChange={e=>update("notes",e.target.value)}
          placeholder="Anything worth noting about this paper?"
          rows="4"
        />
      </Field>

      {status==="error"&&(
        <p className="form-error">
          {message}
        </p>
      )}

      <button
        className="primary-btn submit-contribution"
        disabled={status==="loading"}
      >
        {status==="loading"?(
          <>
            <FileUp size={16}/>
            Uploading...
          </>
        ):(
          <>
            <UploadCloud size={16}/>
            Upload & Publish
          </>
        )}
      </button>

    </form>
  );
}

function Field({label,children}){
  return(
    <label className="form-field">
      <span>{label}</span>
      {children}
    </label>
  );
}








