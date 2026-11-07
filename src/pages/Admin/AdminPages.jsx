import {useEffect,useState} from "react";
import {useOutletContext} from "react-router-dom";
import {Activity,AlertTriangle,BookOpen,Building2,Check,CheckCircle2,Cloud,Database,FileCheck2,FileText,FolderOpen,KeyRound,Lock,Save,Settings,ShieldCheck,Trash2,UploadCloud,UserCog,Users,X,ClipboardList,Eye,EyeOff} from "lucide-react";
import {departments} from "../../data/departments";
import {getAdminStats,getDriveStats,getPendingSubmissions,reviewSubmission,getAdmins,createAdmin,updateAdmin,deleteAdmin,getPapers,getDepartments,getAuditLog,getAdminProfile,updateAdminProfile,hasPermission,ROLE_LABELS} from "../../services/adminService";
import AdminUpload from "./AdminUpload";

const emptyStats={totalPapers:0,totalSubmissions:0,pendingSubmissions:0,totalAdmins:0,uploadsThisMonth:0};
const emptyDrive={totalFiles:0,totalFolders:0,storageUsedBytes:0,uploadsThisMonth:0,lastUploadAt:null,failedUploads:0,syncStatus:"unknown",byDepartment:[]};
const fmtNum=n=>new Intl.NumberFormat("en-IN").format(Number(n||0));
const fmtDate=v=>v?new Date(v).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"-";
const fmtBytes=n=>{if(!n)return "0 B";const u=["B","KB","MB","GB","TB"];const i=Math.floor(Math.log(n)/Math.log(1024));return `${(n/Math.pow(1024,i)).toFixed(i?1:0)} ${u[i]}`};
function Panel({title,subtitle,icon:Icon,children,actions}){return <section className="admin-panel"><div className="panel-head"><div className="panel-icon"><Icon size={16}/></div><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{actions&&<div className="panel-actions">{actions}</div>}</div>{children}</section>}
function State({loading,error,children}){if(loading)return <div className="admin-empty">Loading...</div>;if(error)return <div className="admin-error">{error}</div>;return children}

export function ProfilePage(){const {user}=useOutletContext();const [form,setForm]=useState({name:user.name||"",email:user.email||""}),[saving,setSaving]=useState(false),[message,setMessage]=useState("");useEffect(()=>{getAdminProfile().then(v=>v&&setForm({name:v.name||"",email:v.email||user.email||""})).catch(()=>{})},[]);const save=async e=>{e.preventDefault();setSaving(true);setMessage("");try{await updateAdminProfile({name:form.name});setMessage("Profile updated successfully. Refresh the workspace to see the new display name everywhere.")}catch(e){setMessage(e.message)}finally{setSaving(false)}};return <div className="admin-content"><div className="page-title"><div><span className="eyebrow">ACCOUNT</span><h2>Admin Profile</h2><p>Manage your administrator identity and review your current access.</p></div></div><div className="admin-two-col"><Panel title="Profile details" subtitle="Changes are sent to the authenticated admin endpoint." icon={UserCog}><form className="admin-form" onSubmit={save}><label>Display name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Email<input value={form.email} disabled/></label><label>Access tier<input value={ROLE_LABELS[user.tier]||user.tier} disabled/></label><button className="primary-btn" disabled={saving}><Save size={15}/>{saving?"Saving...":"Save profile"}</button>{message&&<div className="admin-inline-message">{message}</div>}</form></Panel><Panel title="Access summary" subtitle="These permissions are determined by your server-side tier." icon={ShieldCheck}><div className="profile-card"><div className="large-avatar">{(user.name||user.email||"A").slice(0,1).toUpperCase()}</div><strong>{user.name||"Administrator"}</strong><span>{user.email}</span><b>{ROLE_LABELS[user.tier]||user.tier}</b></div><PermissionGrid role={user.tier}/></Panel></div></div>}

function PermissionGrid({role}){const ps=["view_drive_stats","trusted_upload","review_submissions","publish_papers","manage_papers","manage_departments","manage_admins","manage_settings","view_audit_log"];return <div className="permission-grid">{ps.map(p=><div key={p} className={hasPermission(role,p)?"allowed":"locked"}><span>{hasPermission(role,p)?<Check size={13}/>:<Lock size={12}/>}</span>{p.replaceAll("_"," ")}</div>)}</div>}

export function StatsPage(){const {user}=useOutletContext();const [stats,setStats]=useState(emptyStats),[drive,setDrive]=useState(emptyDrive),[loading,setLoading]=useState(true),[error,setError]=useState("");useEffect(()=>{Promise.all([getAdminStats(),hasPermission(user.tier,"view_drive_stats")?getDriveStats():Promise.resolve(emptyDrive)]).then(([s,d])=>{setStats({...emptyStats,...s});setDrive({...emptyDrive,...d})}).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[user.tier]);const cards=[["Published papers",stats.totalPapers,Database],["All submissions",stats.totalSubmissions,FileText],["Pending review",stats.pendingSubmissions,FileCheck2],["Active admins",stats.totalAdmins,Users],["Uploads this month",stats.uploadsThisMonth,UploadCloud],["Failed Drive uploads",drive.failedUploads,AlertTriangle]];return <div className="admin-content"><PageIntro eyebrow="OVERVIEW" title="Dashboard Statistics" text="High-level library, submission and administrator metrics."/><State loading={loading} error={error}><div className="admin-stats-grid">{cards.map(([l,v,I])=><div className="admin-stat-card" key={l}><div className="admin-stat-icon"><I size={17}/></div><div><span>{l}</span><strong>{fmtNum(v)}</strong><small>Current backend value</small></div></div>)}</div><Panel title="System status" subtitle="A quick test surface for the admin data pipeline." icon={Activity}><div className="status-grid"><Status label="Admin API" value="Vercel API + GitHub JSON"/><Status label="Paper catalogue" value={`${fmtNum(stats.totalPapers)} records`}/><Status label="Review queue" value={`${fmtNum(stats.pendingSubmissions)} pending`}/><Status label="Drive sync" value={drive.syncStatus}/></div></Panel></State></div>}

export function DrivePage(){const [drive,setDrive]=useState(emptyDrive),[loading,setLoading]=useState(true),[error,setError]=useState("");useEffect(()=>{getDriveStats().then(v=>setDrive({...emptyDrive,...v})).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[]);return <div className="admin-content"><PageIntro eyebrow="STORAGE" title="Google Drive Statistics" text="Track files, folders, storage and department distribution."/><State loading={loading} error={error}><div className="admin-stats-grid">{[["Files",drive.totalFiles,FileText],["Folders",drive.totalFolders,FolderOpen],["Storage used",fmtBytes(drive.storageUsedBytes),Cloud],["Uploads this month",drive.uploadsThisMonth,UploadCloud],["Failed uploads",drive.failedUploads,AlertTriangle],["Last upload",fmtDate(drive.lastUploadAt),Activity]].map(([l,v,I])=><div className="admin-stat-card" key={l}><div className="admin-stat-icon"><I size={17}/></div><div><span>{l}</span><strong className="stat-small">{v}</strong><small>Drive telemetry</small></div></div>)}</div><Panel title="Department distribution" subtitle="Files grouped by department returned by the Drive service." icon={Building2}><div className="bar-list">{(drive.byDepartment||[]).map(r=><div className="bar-row" key={r.department}><div><span>{r.department}</span><b>{fmtNum(r.count)}</b></div><div className="bar-track"><i style={{width:`${Math.min(100,(r.count/Math.max(...(drive.byDepartment||[]).map(x=>x.count),1))*100)}%`}}/></div></div>)}</div></Panel></State></div>}

export function UploadPage(){const {user}=useOutletContext();return <div className="admin-content"><PageIntro eyebrow="CONTENT" title="Trusted Paper Upload" text="Upload approved papers directly through the admin pipeline."/><Panel title="Publish a paper" subtitle="Server validation should still verify metadata, duplicates, PDF type and Drive destination." icon={UploadCloud}><AdminUpload user={user}/></Panel></div>}

export function ReviewPage(){
  const [items,setItems]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState("");

  const load=()=>{
    setLoading(true);
    setError("");

    getPendingSubmissions()
      .then(setItems)
      .catch(e=>setError(e.message))
      .finally(()=>setLoading(false));
  };

  useEffect(load,[]);

  const act=async(id,a)=>{
    let reason="";

    if(a==="reject"){
      reason=window.prompt("Rejection reason")||"";

      if(!reason.trim()){
        return;
      }
    }

    setBusy(id);

    try{
      await reviewSubmission(id,a,reason);

      setItems(v=>v.filter(x=>x.id!==id));

    }catch(e){
      setError(e.message);

    }finally{
      setBusy("");
    }
  };

  return(
    <div className="admin-content">

      <PageIntro
        eyebrow="WORKFLOW"
        title="Contributor Review Queue"
        text="Review submitted papers before they become public."
      />

      <Panel
        title={`${items.length} pending submissions`}
        subtitle="Open the submitted PDF, check its metadata, then approve or reject it."
        icon={FileCheck2}
      >

        <State
          loading={loading}
          error={error}
        >

          {!items.length ? (

            <div className="admin-empty">
              <CheckCircle2 size={24}/>
              <strong>Queue is clear</strong>
              <span>No pending contributor submissions.</span>
            </div>

          ) : (

            <div className="data-list">

              {items.map(s=>(

                <div
                  className="data-row"
                  key={s.id}
                >

                  <div>

                    <strong>
                      {s.subject || s.title || "Untitled submission"}
                    </strong>

                    <span>
                      {s.department}
                      {"  -  "}
                      {s.course}
                      {"  -  Semester "}
                      {s.semester}
                      {"  -  "}
                      {s.year}
                      {"  -  "}
                      {s.paper_type || s.paperType || "MAJOR"}
                    </span>

                    <small>
                      Submitted by: {s.submitterName || "Unknown"}
                    </small>

                    <small>
                      Contributor email: {s.submitter_email || "Not provided"}
                    </small>

                    <small>
                      {fmtDate(
                        s.created_at ||
                        s.submittedAt
                      )}
                    </small>

                  </div>

                  <div className="row-actions">

                    {s.drive_file_id && (
                      <a
                        className="secondary-btn"
                        href={`/api/review-file?id=${encodeURIComponent(s.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <FileText size={14}/>
                        View PDF
                      </a>
                    )}

                    <button
                      className="approve-btn"
                      disabled={busy===s.id}
                      onClick={()=>
                        act(s.id,"approve")
                      }
                    >
                      <Check size={14}/>
                      Approve
                    </button>

                    <button
                      className="reject-btn"
                      disabled={busy===s.id}
                      onClick={()=>
                        act(s.id,"reject")
                      }
                    >
                      <X size={14}/>
                      Reject
                    </button>

                  </div>

                </div>

              ))}

            </div>

          )}

        </State>

      </Panel>

    </div>
  );
}

export function PapersPage(){const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState("");useEffect(()=>{getPapers().then(setItems).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[]);return <div className="admin-content"><PageIntro eyebrow="LIBRARY" title="Paper Management" text="Inspect approved paper metadata and Drive references."/><Panel title="Published papers" subtitle="Deletion/edit endpoints can be connected without changing this page structure." icon={BookOpen}><State loading={loading} error={error}>{!items.length?<div className="admin-empty">No papers returned.</div>:<div className="table-wrap"><table><thead><tr><th>Title</th><th>Course</th><th>Department</th><th>Sem</th><th>Year</th><th>Status</th></tr></thead><tbody>{items.map(p=><tr key={p.id}><td><strong>{p.title}</strong><small>{p.subject}</small></td><td>{p.course}</td><td>{p.department}</td><td>{p.semester}</td><td>{p.year}</td><td><span className="status-pill">{p.status||"approved"}</span></td></tr>)}</tbody></table></div>}</State></Panel></div>}

export function DepartmentsPage(){const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState("");useEffect(()=>{getDepartments().then(setItems).catch(e=>{setError(e.message);setItems(departments.map(d=>({...d,paper_count:0}))) }).finally(()=>setLoading(false))},[]);return <div className="admin-content"><PageIntro eyebrow="CATALOGUE" title="Department Management" text="Review the 19-department catalogue and paper counts."/><Panel title="Departments" subtitle="The public filter is backed by the same department list." icon={Building2}><State loading={loading} error={error&&!items.length?error:""}><div className="department-admin-grid">{items.map(d=><div className="department-admin-card" key={d.id}><div><strong>{d.name}</strong><span>{d.code||"-"}</span></div><b>{fmtNum(d.paper_count||0)}</b><small>papers</small></div>)}</div></State></Panel></div>}

  export function AdministratorsPage(){
    const {user}=useOutletContext();
    const [admins,setAdmins]=useState([]);
    const [loading,setLoading]=useState(true);
    const [message,setMessage]=useState("");
    const [showPassword,setShowPassword]=useState(false);
    const [form,setForm]=useState({
      email:"",
      name:"",
      tier:"reviewer",
      password:""
    });

    const load=async()=>{
      setLoading(true);
      try{
        const data=await getAdmins();
        setAdmins(data||[]);
      }catch(e){
        setMessage(e.message);
      }finally{
        setLoading(false);
      }
    };

    useEffect(()=>{
      load();
    },[]);

    const save=async e=>{
      e.preventDefault();
      setMessage("");

      try{
        await createAdmin(form);
        setForm({
          email:"",
          name:"",
          tier:"reviewer",
          password:""
        });
        setShowPassword(false);
        setMessage("Administrator created.");
        await load();
      }catch(e){
        setMessage(e.message);
      }
    };

    const role=async(id,value)=>{
      try{
        await updateAdmin(id,{tier:value});
        setMessage("Access tier updated.");
        await load();
      }catch(e){
        setMessage(e.message);
      }
    };

    const resetPassword=async id=>{
      const password=prompt("Enter a new temporary password:");
      if(!password) return;

      if(password.length<6){
        setMessage("Password must be at least 6 characters.");
        return;
      }

      try{
        await updateAdmin(id,{password});
        setMessage("Password reset successfully.");
        await load();
      }catch(e){
        setMessage(e.message);
      }
    };

    const setActive=async(id,is_active)=>{
      const action=is_active?"enable":"disable";

      if(!confirm(
        is_active
          ? "Enable this administrator?"
          : "Disable this administrator?"
      )) return;

      try{
        await updateAdmin(id,{is_active});
        setMessage(
          is_active
            ? "Administrator enabled successfully."
            : "Administrator disabled successfully."
        );
        await load();
      }catch(e){
        setMessage(e.message);
      }
    };

    const remove=async id=>{
      if(!confirm(
        "Permanently delete this administrator?\n\nThis cannot be undone."
      )) return;

      try{
        await deleteAdmin(id);
        setMessage("Administrator permanently deleted.");
        await load();
      }catch(e){
        setMessage(e.message);
      }
    };

    return(
      <div className="admin-content">

        <PageIntro
          eyebrow="ACCESS"
          title="Administrator Management"
          text="Create accounts, change tiers, enable or disable administrators, and permanently delete non-Super Admin accounts."
        />

        <div className="admin-management">

          <Panel
            title="Administrator accounts"
            subtitle="Super Admin accounts and your own account are protected."
            icon={Users}
          >
            <State
              loading={loading}
              error={message&&!admins.length?message:""}
            >
              <div className="data-list">

                {admins.map(a=>{
                  const isSelf=a.id===user.id;
                  const isSuperAdmin=a.role==="super_admin"||a.tier==="super_admin";
                  const protectedAccount=isSelf||isSuperAdmin;
                  const active=a.is_active!==false;

                  return(
                    <div className="data-list-row" key={a.id}>

                      <div className="data-list-main">
                        <div className="data-list-icon">
                          <UserCog size={15}/>
                        </div>

                        <div>
                          <strong>{a.name||"Administrator"}</strong>

                          <span>
                            {a.email}
                          </span>

                          <small>
                            {isSuperAdmin
                              ? "Super Admin"
                              : active
                                ? "Active"
                                : "Disabled"
                            }

                            {" · Last login "}
                            {fmtDate(a.last_login_at)}
                          </small>
                        </div>
                      </div>

                      <select
                        value={a.role||a.tier}
                        disabled={protectedAccount}
                        onChange={e=>role(a.id,e.target.value)}
                      >
                        <option value="reviewer">
                          Reviewer
                        </option>

                        <option value="admin">
                          Admin
                        </option>

                        {isSuperAdmin&&(
                          <option value="super_admin">
                            Super Admin
                          </option>
                        )}
                      </select>

                      <button
                        className="secondary-btn"
                        disabled={protectedAccount}
                        onClick={()=>resetPassword(a.id)}
                      >
                        Reset Password
                      </button>

                      {!protectedAccount&&(
                        <>
                          <button
                            className="secondary-btn"
                            onClick={()=>
                              setActive(a.id,!active)
                            }
                          >
                            {active
                              ? "Disable"
                              : "Enable"
                            }
                          </button>

                          <button
                            className="icon-danger"
                            title="Permanently delete administrator"
                            aria-label="Permanently delete administrator"
                            onClick={()=>remove(a.id)}
                          >
                            <Trash2 size={15}/>
                          </button>
                        </>
                      )}

                      {protectedAccount&&(
                        <span className="admin-protected-label">
                          Protected
                        </span>
                      )}

                    </div>
                  );
                })}

              </div>
            </State>
          </Panel>

          <Panel
            title="Create administrator"
            subtitle="Assign the access tier immediately."
            icon={UserCog}
          >

            <form
              className="admin-form"
              onSubmit={save}
            >

              <label>
                Name
                <input
                  value={form.name}
                  onChange={e=>
                    setForm({...form,name:e.target.value})
                  }
                  required
                />
              </label>

              <label>
                Email
                <input
                  type="email"
                  value={form.email}
                  onChange={e=>
                    setForm({...form,email:e.target.value})
                  }
                  required
                />
              </label>

              <label>
                Access tier
                <select
                  value={form.tier}
                  onChange={e=>
                    setForm({...form,tier:e.target.value})
                  }
                >
                  <option value="reviewer">
                    Reviewer
                  </option>

                  <option value="admin">
                    Admin
                  </option>
                </select>
              </label>

              <label>
                Password
                <div className="admin-password-wrap">
                  <input
                    type={showPassword?"text":"password"}
                    value={form.password}
                    onChange={e=>
                      setForm({...form,password:e.target.value})
                    }
                    required
                  />

                  <button
                    type="button"
                    className="admin-password-toggle"
                    onClick={()=>
                      setShowPassword(v=>!v)
                    }
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    title={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showPassword
                      ? <EyeOff size={17}/>
                      : <Eye size={17}/>
                    }
                  </button>
                </div>
              </label>

              <button className="primary-btn">
                <Users size={15}/>
                Create administrator
              </button>

              {message&&(
                <div className="admin-inline-message">
                  {message}
                </div>
              )}

            </form>
          </Panel>

        </div>
      </div>
    );
  }

export function AuditPage(){const [logs,setLogs]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState("");useEffect(()=>{getAuditLog().then(setLogs).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[]);return <div className="admin-content"><PageIntro eyebrow="SECURITY" title="Audit Log" text="Review privileged actions for accountability and troubleshooting."/><Panel title="Recent activity" subtitle="Recommended production fields: actor, action, target, timestamp and result." icon={ClipboardList}><State loading={loading} error={error}>{!logs.length?<div className="admin-empty">No audit entries.</div>:<div className="data-list">{logs.map(l=><div className="audit-row" key={l.id}><div className="audit-dot"><Activity size={13}/></div><div><strong>{l.action}</strong><span>{l.actor} {"->"} {l.target}</span><small>{fmtDate(l.created_at)}</small></div><span className="status-pill">{l.status||"success"}</span></div>)}</div>}</State></Panel></div>}

export function SettingsPage(){const {user}=useOutletContext();return <div className="admin-content"><PageIntro eyebrow="SYSTEM" title="Admin Settings" text="Configuration controls reserved for Super Admin."/><div className="admin-two-col"><Panel title="Security settings" subtitle="These controls should map to server-side configuration." icon={Settings}><div className="settings-list"><Setting title="Require backend authentication" description="Never trust client-side tier checks as authorization." locked/><Setting title="Audit privileged actions" description="Log login, upload, approval, rejection, role changes and deletion."/><Setting title="Protect Super Admin self-disable" description="Prevent an administrator from accidentally disabling their own account."/></div></Panel><Panel title="Current environment" subtitle="Useful while testing the website locally." icon={KeyRound}><div className="env-list"><Status label="Current tier" value={ROLE_LABELS[user.tier]||user.tier}/><Status label="API base" value="Vercel API + Google Drive"/><Status label="Frontend" value="Vite + React"/></div></Panel></div></div>}

function PageIntro({eyebrow,title,text}){return <div className="page-title"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><p>{text}</p></div></div>}
function Status({label,value}){return <div className="status-item"><span>{label}</span><strong>{value}</strong></div>}
function Setting({title,description,locked}){return <div className="setting-row"><div><strong>{title}</strong><span>{description}</span></div><span className={`toggle ${locked?"off":"on"}`}>{locked?"Locked":"Enabled"}</span></div>}









