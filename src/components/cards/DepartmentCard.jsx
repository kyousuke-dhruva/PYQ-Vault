import {ChevronRight, Building2} from "lucide-react";
import {Link} from "react-router-dom";
import "./cards.css";
export default function DepartmentCard({department,count=0}){return <Link className="department-card" to={`/papers?department=${encodeURIComponent(department.name)}`}><span className="department-icon"><Building2 size={19}/></span><span className="department-copy"><strong>{department.name}</strong><small>{count} papers · {department.faculty}</small></span><ChevronRight size={16} className="card-arrow"/></Link>}
