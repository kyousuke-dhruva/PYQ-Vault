import {useEffect,useRef,useState} from "react";
import {Menu,Search,X,Sun,Moon,ShieldCheck} from "lucide-react";
import {NavLink,useLocation,useNavigate} from "react-router-dom";
import Logo from "./Logo";
import {getCurrentUserProfile} from "../../services/authService";
import "./common.css";

const links=[
  {label:"Home",to:"/"},
  {label:"Departments",to:"/departments"},
  {label:"Contribute",to:"/contribute"},
  {label:"About",to:"/about"}
];

export default function Header(){
  const[open,setOpen]=useState(false);
  const[query,setQuery]=useState("");
  const[dark,setDark]=useState(()=>localStorage.getItem("pyq-theme")==="dark");
  const ref=useRef(null);
  const navigate=useNavigate();
  const location=useLocation();
  const isHome=location.pathname==="/";
  const[isAdminSignedIn,setIsAdminSignedIn]=useState(false);
  useEffect(()=>{let active=true;getCurrentUserProfile({requireAdmin:true}).then(u=>{if(active)setIsAdminSignedIn(Boolean(u&&!u._adminDenied))}).catch(()=>{if(active)setIsAdminSignedIn(false)});return()=>{active=false}},[location.pathname]);

  useEffect(()=>{
    document.documentElement.dataset.theme=dark?"dark":"light";
    localStorage.setItem("pyq-theme",dark?"dark":"light");
  },[dark]);

  useEffect(()=>{
    const f=e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
        e.preventDefault();
        ref.current?.focus();
      }
      if(e.key==="Escape")setOpen(false);
    };
    addEventListener("keydown",f);
    return()=>removeEventListener("keydown",f);
  },[]);

  const submit=e=>{
    e.preventDefault();
    if(query.trim())navigate(`/papers?search=${encodeURIComponent(query.trim())}`);
  };

  const ThemeToggle=()=> <button className="theme-toggle" onClick={()=>setDark(v=>!v)} aria-label={dark?"Switch to light mode":"Switch to dark mode"} title={dark?"Light mode":"Dark mode"}>{dark?<Sun size={16}/>:<Moon size={16}/>}</button>;

  return <header className="site-header">
    <div className="header-inner container">
      <Logo/>
      <nav className="desktop-nav">
        {links.map(l=><NavLink key={l.to} to={l.to} end={l.to==="/"} className={({isActive})=>isActive?"nav-link active":"nav-link"}>{l.label}</NavLink>)}
      </nav>
      {!isHome&&<form className="global-search" onSubmit={submit}>
        <Search size={15}/><input ref={ref} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search papers..." aria-label="Search papers"/><kbd>Ctrl K</kbd>
      </form>}
      <NavLink className="admin-shortcut" to={isAdminSignedIn?"/admin":"/admin/login"} aria-label={isAdminSignedIn?"Admin profile":"Admin login"} title={isAdminSignedIn?"Admin profile":"Admin login"}><ShieldCheck size={16}/></NavLink>
      <ThemeToggle/>
      <button className="mobile-menu-button" onClick={()=>setOpen(v=>!v)} aria-label="Toggle menu">{open?<X/>:<Menu/>}</button>
    </div>
    {open&&<div className="mobile-nav-panel">
      <div className="container mobile-nav-content">
        {!isHome&&<form className="mobile-search" onSubmit={submit}><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search papers..."/></form>}
        <nav>{links.map(l=><NavLink key={l.to} to={l.to} end={l.to==="/"} onClick={()=>setOpen(false)} className={({isActive})=>isActive?"mobile-nav-link active":"mobile-nav-link"}>{l.label}</NavLink>)}<NavLink to={isAdminSignedIn?"/admin":"/admin/login"} onClick={()=>setOpen(false)} className="mobile-nav-link"><ShieldCheck size={15}/> {isAdminSignedIn?"Admin Profile":"Admin"}</NavLink></nav>
        <div className="mobile-theme-row"><span>Appearance</span><ThemeToggle/></div>
      </div>
    </div>}
  </header>
}
