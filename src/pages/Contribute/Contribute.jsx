import {useEffect,useState} from "react";
import {
  CheckCircle2,
  FileUp,
  ShieldCheck,
  UploadCloud
} from "lucide-react";

import {getPublicDepartments} from "../../services/catalogService";
import {submitContribution} from "../../services/contributionService";
import {buildPaperFilename} from "../../utils/fileNaming";
import {
  MAX_PDF_SIZE,
  MAX_PDF_SIZE_MB,
  validatePdfFile
} from "../../utils/upload";
import {PAPER_TYPES} from "../../constants/paperTypes";

import "./contribute.css";

export default function Contribute(){

  const[departments,setDepartments]=useState([]);

  useEffect(()=>{
    getPublicDepartments().then(setDepartments);
  },[]);

  const[state,setState]=useState({
    name:"",
    email:"",
    department:"",
    subject:"",
    level:"",
    course:"",
    semester:"",
    year:"",
    paperType:"MAJOR",
    title:"",
    notes:""
  });

  const[file,setFile]=useState(null);
  const[status,setStatus]=useState("idle");
  const[msg,setMsg]=useState("");

  const update=(k,v)=>{
    setState(s=>({...s,[k]:v}));
  };

  const submit=async e=>{
    e.preventDefault();
    setMsg("");

    const email = state.email.trim().toLowerCase();
    const gmailPattern = /^[a-z0-9][a-z0-9.]{4,28}[a-z0-9]@gmail\.com$/;
    const username = email.split("@")[0];

    if (!gmailPattern.test(email) || username.includes("..")) {
      setStatus("error");
      setMsg("Please enter a valid Gmail address.");
      return;
    }
    const validationError=validatePdfFile(file);

    if(validationError){
      setStatus("error");
      setMsg(validationError);
      return;
    }

    setStatus("loading");

    try{
      await submitContribution({
        ...state,
        email,
        file,
        generatedFileName:buildPaperFilename(state)
      });

      setStatus("success");

    }catch(err){
      setStatus("error");
      setMsg(
        err.message ||
        "Submission failed. Please try again later."
      );
    }
  };

  if(status==="success"){
    return(
      <div className="page">
        <div className="container contribution-wrap">
          <div className="contribution-success">
            <CheckCircle2 size={42}/>

            <h1>Submission received</h1>

            <p>
              Your paper has been placed in the review queue.
              It will only appear publicly after an administrator approves it.
            </p>

            <button
              className="primary-btn"
              onClick={()=>{
                setStatus("idle");
                setFile(null);
              }}
            >
              Submit another paper
            </button>
          </div>
        </div>
      </div>
    );
  }

  return(
    <div className="page">
      <div className="container contribution-wrap">

        <div className="page-heading">
          <h1>Contribute a Question Paper</h1>

          <p>
            Help other students by submitting a previous-year paper to the library.
          </p>
        </div>

        <div className="review-notice">
          <ShieldCheck size={21}/>

          <div>
            <strong>Every submission is reviewed</strong>

            <p>
              Uploaded files stay private and pending until an administrator
              checks the metadata, file quality and relevance.
            </p>
          </div>
        </div>

        <form
          className="contribution-form"
          onSubmit={submit}
        >

          <div className="form-grid">

            <Field label="Your name">
              <input
                required
                value={state.name}
                onChange={e=>update("name",e.target.value)}
                placeholder="Your name"
              />
            </Field>

            <Field label="Email">
              <input
                type="email"
                required
                value={state.email}
                onChange={e=>update("email",e.target.value)}
                placeholder="you@gmail.com"
              />
            </Field>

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
                  <option key={d.id}>
                    {d.name}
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

                <option value="BSc">BSc</option>
                <option value="BA">BA</option>
                <option value="BCom">BCom</option>
                <option value="MSc">MSc</option>
                <option value="MA">MA</option>
                <option value="MCom">MCom</option>
              </select>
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

                {[1,2,3,4,5,6,7,8].map(s=>(
                  <option key={s}>
                    {s}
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
              This name is generated from the department code,
              paper type, subject, semester and year.
              The server will recalculate it before storing the file.
            </small>
          </div>

          <label
            className={`file-drop${file?" file-selected":""}`}
          >
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={e=>setFile(e.target.files?.[0]||null)}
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
              placeholder="Anything the reviewer should know?"
              rows="4"
            />
          </Field>

          {status==="error" && (
            <p className="form-error">
              {msg}
            </p>
          )}

          <button
            className="primary-btn submit-contribution"
            disabled={status==="loading"}
          >
            {status==="loading" ? (
              <>
                <FileUp size={16}/>
                Uploading...
              </>
            ) : (
              <>
                <UploadCloud size={16}/>
                Submit for review
              </>
            )}
          </button>

        </form>
      </div>
    </div>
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







