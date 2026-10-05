import {useEffect,useState} from 'react';
import {Navigate,useLocation,useNavigate} from 'react-router-dom';
import {ShieldCheck,LockKeyhole,ArrowLeft,Eye,EyeOff} from 'lucide-react';
import {getAdminSession,adminLogin} from '../../services/adminService';
import './admin.css';

export default function AdminLogin(){
  const navigate=useNavigate();
  const location=useLocation();
  const[email,setEmail]=useState('');
  const[password,setPassword]=useState('');
  const[showPassword,setShowPassword]=useState(false);
  const[error,setError]=useState('');
  const[loading,setLoading]=useState(true);
  const[existing,setExisting]=useState(null);

  useEffect(()=>{getAdminSession().then(v=>setExisting(v)).catch(()=>setExisting(null)).finally(()=>setLoading(false))},[]);
  if(loading)return <div className="admin-page"><div className="admin-loading">Checking administrator session...</div></div>;
  if(existing)return <Navigate to="/admin/profile" replace/>;

  const submit=async e=>{
    e.preventDefault();setError('');setLoading(true);
    try{await adminLogin(email,password);navigate(location.state?.from||'/admin/profile',{replace:true})}
    catch(err){setError(err.message||'Unable to sign in.');setLoading(false)}
  };
  return <div className="admin-page"><div className="admin-auth-card"><button className="admin-back" onClick={()=>navigate(-1)}><ArrowLeft size={15}/> Back</button><div className="admin-icon"><ShieldCheck size={26}/></div><span className="eyebrow">BHATTADEVEXAMVAULT ADMIN</span><h1>Admin Sign In</h1><p>Use your administrator account. Access is checked by the secure Vercel backend.</p><form onSubmit={submit}><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username"/></label><label>Password<div className="admin-password-wrap"><input type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/><button type="button" className="admin-password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'} title={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>{error&&<div className="admin-error">{error}</div>}<button className="primary-btn admin-submit" disabled={loading}>{loading?'Signing inâ€¦':'Sign in'}</button></form><small><LockKeyhole size={13}/> Authentication is handled by the server. Your session cookie is HttpOnly and no admin token is stored in the browser.</small></div></div>
}


