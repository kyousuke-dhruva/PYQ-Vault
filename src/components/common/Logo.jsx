import {BookOpen} from "lucide-react";import {Link} from "react-router-dom";import "./common.css";export default function Logo(){return <Link className="brand" to="/" aria-label="BHATTADEV EXAM VAULT home"><span className="brand-icon"><BookOpen size={20}/></span><span>BHATTADEV EXAM VAULT</span></Link>}

