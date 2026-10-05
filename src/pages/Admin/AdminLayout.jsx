import {useEffect,useState} from 'react';
import {NavLink,Outlet,useLocation,useNavigate,Navigate} from 'react-router-dom';
import {Activity,BookOpen,Building2,ChevronLeft,ClipboardList,Cloud,FileCheck2,LayoutDashboard,LogOut,Menu,RefreshCw,Settings,ShieldCheck,UploadCloud,UserCog,Users,X} from 'lucide-react';
import {getAdminSession,hasPermission,ROLE_DESCRIPTIONS,ROLE_LABELS} from '../../services/adminService';
import {signOut} from '../../services/authService';
import './admin.css';

const items=[
 {to:'/admin/profile',label:'Profile',icon:UserCog},
 {to:'/admin/stats',label:'Dashboard Stats',icon:LayoutDashboard},
 {to:'/admin/drive',label:'Drive Stats',icon:Cloud,permission:'view_drive_stats'},
 {to:'/admin/upload',label:'Upload Paper',icon:UploadCloud,permission:'publish_papers'},
 {to:'/admin/review',label:'Review Queue',icon:FileCheck2,permission:'review_submissions'},
 {to:'/admin/papers',label:'Paper Management',icon:BookOpen,permission:'manage_papers'},
 {to:'/admin/departments',label:'Departments',icon:Building2,permission:'manage_departments'},
 {to:'/admin/administrators',label:'Administrators',icon:Users,permission:'manage_admins'},
 {to:'/admin/audit-log',label:'Audit Log',icon:ClipboardList,permission:'view_audit_log'},
 {to:'/admin/settings',label:'Settings',icon:Settings,permission:'manage_settings'}
];

export default function AdminLayout(){
 const navigate=useNavigate();const location=useLocation();
 const[user,setUser]=useState(null);const[open,setOpen]=useState(false);const[checking,setChecking]=useState(true);
 useEffect(()=>{let mounted=true;getAdminSession().then(v=>{if(mounted)setUser(v)}).catch(()=>{if(mounted)setUser(null)}).finally(()=>{if(mounted)setChecking(false)});return()=>{mounted=false}},[]);
 if(checking)return <div className="admin-page"><div className="admin-loading">Checking administrator session...</div></div>;
 if(!user)return <Navigate to="/admin/login" replace state={{from:location.pathname}}/>;
 if(user._adminDenied)return <Navigate to="/" replace/>;
 const current=items.find(i=>location.pathname===i.to || (i.to!=='/admin/profile'&&location.pathname.startsWith(`${i.to}/`)));
 if(current?.permission && !hasPermission(user.tier,current.permission))return <div className="admin-page"><div className="admin-shell"><main className="admin-main"><div className="admin-content"><div className="admin-denied"><ShieldCheck size={28}/><h2>Access denied</h2><p>Your {ROLE_LABELS[user.tier]||user.tier} tier does not have permission to open this page.</p><button className="secondary-btn" onClick={()=>navigate('/admin/profile')}>Back to profile</button></div></div></main></div></div>;
 const logout=async()=>{await signOut();navigate('/admin/login',{replace:true})};
 const visible=items.filter(i=>!i.permission||hasPermission(user.tier,i.permission));
 return <div className="admin-page"><div className="admin-shell">
   <aside className={`admin-sidebar ${open?'open':''}`}>
    <div className="admin-brand"><ShieldCheck size={20}/><div><strong>BHATTADEVEXAMVAULT</strong><span>Admin Control Centre</span></div><button className="mobile-close" onClick={()=>setOpen(false)}><X size={18}/></button></div>
    <div className="admin-user-mini"><div className="admin-avatar">{(user.name||user.email||'A').slice(0,1).toUpperCase()}</div><div><strong>{user.name||'Administrator'}</strong><span>{ROLE_LABELS[user.tier]||user.tier}</span></div></div>
    <nav className="admin-nav">{visible.map(({to,label,icon:Icon})=><NavLink key={to} to={to} onClick={()=>setOpen(false)} className={({isActive})=>isActive?'active':''}><Icon size={16}/><span>{label}</span></NavLink>)}</nav>
    <div className="admin-sidebar-foot"><button onClick={()=>navigate('/')}><ChevronLeft size={15}/> Back to website</button><button onClick={logout}><LogOut size={15}/> Sign out</button></div>
   </aside>
   {open&&<button className="admin-overlay" onClick={()=>setOpen(false)} aria-label="Close menu"/>}
   <main className="admin-main"><header className="admin-topbar"><button className="mobile-menu" onClick={()=>setOpen(true)}><Menu size={20}/></button><div><span className="eyebrow">ADMIN CONTROL CENTRE</span><h1>{ROLE_LABELS[user.tier]||'Administrator'} Workspace</h1></div><div className="admin-top-actions"><span className="tier-pill"><ShieldCheck size={13}/>{ROLE_LABELS[user.tier]||user.tier}</span><button className="ghost-btn" onClick={()=>window.location.reload()} title="Refresh"><RefreshCw size={15}/></button></div></header>
    <section className="admin-tier-banner"><ShieldCheck size={18}/><div><strong>{ROLE_LABELS[user.tier]||user.tier} access</strong><span>{ROLE_DESCRIPTIONS[user.tier]||'Role-based administrator access.'}</span></div></section>
    <Outlet context={{user}}/>
   </main>
 </div></div>;
}

