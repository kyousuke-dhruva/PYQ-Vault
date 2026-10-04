import {useEffect,useState} from "react";
import {RotateCcw} from "lucide-react";
import {getPublicDepartments} from "../../services/catalogService";
import {PAPER_TYPES} from "../../constants/paperTypes";
import "./filters.css";

const COURSES=["BSc","BA","BCom"];

const SEMESTERS=[1,2,3,4,5,6,7,8];

export default function FilterSidebar({filters,setFilters,onApply,onClear,papers=[]}){
  const[departments,setDepartments]=useState([]);
  const years=[...new Set(
    papers
      .map(p=>Number(p.year))
      .filter(year=>Number.isFinite(year))
  )].sort((a,b)=>b-a);
  useEffect(()=>{let active=true;getPublicDepartments().then(v=>{if(active)setDepartments(v)});return()=>{active=false}},[]);
  const update=(k,v)=>setFilters(x=>({...x,[k]:v}));
  return <aside className="filter-sidebar">
    <div className="filter-head"><strong>Filters</strong><button onClick={onClear}><RotateCcw size={11}/> Clear All</button></div>
    <Filter label="UG / PG" value={filters.level} onChange={v=>update("level",v)}>
      <option value="">All Levels</option>
      <option value="UG">UG</option>
      <option value="PG">PG</option>
    </Filter>
    <Filter label="Course" value={filters.course} onChange={v=>update("course",v)}><option value="">All Courses</option>{COURSES.map(course=><option key={course} value={course}>{course}</option>)}</Filter>
    <Filter label="Department" value={filters.department} onChange={v=>update("department",v)}><option value="">All Departments</option>{departments.map(d=><option key={d.id} value={d.name}>{d.name}</option>)}</Filter>
    <Filter label="Year" value={filters.year} onChange={v=>update("year",v)}><option value="">All Years</option>{years.map(year=><option key={year} value={year}>{year}</option>)}</Filter>
    <Filter label="Semester" value={filters.semester} onChange={v=>update("semester",v)}><option value="">All Semesters</option>{SEMESTERS.map(semester=><option key={semester} value={semester}>Semester {semester}</option>)}</Filter>
    <Filter label="Paper Type" value={filters.paperType} onChange={v=>update("paperType",v)}><option value="">All Types</option>{PAPER_TYPES.map(type=><option key={type.value} value={type.value}>{type.label}</option>)}</Filter>
    <button className="primary-btn filter-apply" onClick={onApply}>Apply Filters</button>
  </aside>;
}

function Filter({label,value,onChange,children}){
  return <label className="filter-field"><span>{label}</span><select value={value} onChange={e=>onChange(e.target.value)}>{children}</select></label>
}

