import {RotateCcw} from "lucide-react";
import {useEffect,useMemo,useState} from "react";
import {getPublicDepartments} from "../../services/catalogService";
import {PAPER_TYPES} from "../../constants/paperTypes";
import "./filters.css";

const COURSES=["BSc","BA","BCom"];

const COURSE_DEPARTMENTS={
  BSc:[
    "Botany",
    "Chemistry",
    "Computer Science & Engineering",
    "Mathematics",
    "Physics",
    "Statistics",
    "Zoology"
  ],
  BA:[
    "Assamese",
    "Economics",
    "Education",
    "English",
    "Geography",
    "History",
    "Mass Communication & Journalism",
    "Philosophy",
    "Political Science",
    "Sociology",
    "Sanskrit"
  ],
  BCom:[
    "Commerce"
  ]
};

const YEARS=[2025,2024,2023,2022,2021,2020,2019,2018,2017];
const SEMESTERS=[1,2,3,4,5,6,7,8];

export default function FilterSidebar({filters,setFilters,onApply,onClear,papers=[]}){
  const[departments,setDepartments]=useState([]);

  useEffect(()=>{
    let active=true;

    getPublicDepartments().then(v=>{
      if(active)setDepartments(v);
    });

    return()=>{
      active=false;
    };
  },[]);

  const availableDepartments=useMemo(()=>{
    if(!filters.course)return departments;

    const allowed=COURSE_DEPARTMENTS[filters.course]||[];

    return departments.filter(d=>allowed.includes(d.name));
  },[departments,filters.course]);

  useEffect(()=>{
    if(
      filters.department &&
      filters.course &&
      !availableDepartments.some(d=>d.name===filters.department)
    ){
      setFilters(x=>({...x,department:""}));
    }
  },[
    availableDepartments,
    filters.course,
    filters.department,
    setFilters
  ]);

  const update=(k,v)=>setFilters(x=>({...x,[k]:v}));

  return <aside className="filter-sidebar">
    <div className="filter-head">
      <strong>Filters</strong>
      <button onClick={onClear}>
        <RotateCcw size={11}/>
        Clear All
      </button>
    </div>

    <Filter
      label="Course"
      value={filters.course}
      onChange={v=>update("course",v)}
    >
      <option value="">All Courses</option>
      {COURSES.map(course=>
        <option key={course} value={course}>
          {course}
        </option>
      )}
    </Filter>

    <Filter
      label="Department"
      value={filters.department}
      onChange={v=>update("department",v)}
    >
      <option value="">All Departments</option>

      {availableDepartments.map(d=>
        <option key={d.id} value={d.name}>
          {d.name}
        </option>
      )}
    </Filter>

    <Filter
      label="Year"
      value={filters.year}
      onChange={v=>update("year",v)}
    >
      <option value="">All Years</option>
      {YEARS.map(year=>
        <option key={year} value={year}>
          {year}
        </option>
      )}
    </Filter>

    <Filter
      label="Semester"
      value={filters.semester}
      onChange={v=>update("semester",v)}
    >
      <option value="">All Semesters</option>
      {SEMESTERS.map(semester=>
        <option key={semester} value={semester}>
          Semester {semester}
        </option>
      )}
    </Filter>

    <Filter
      label="Paper Type"
      value={filters.paperType}
      onChange={v=>update("paperType",v)}
    >
      <option value="">All Types</option>
      {PAPER_TYPES.map(type=>
        <option key={type.value} value={type.value}>
          {type.label}
        </option>
      )}
    </Filter>

    <button className="primary-btn filter-apply" onClick={onApply}>
      Apply Filters
    </button>
  </aside>;
}

function Filter({label,value,onChange,children}){
  return <label className="filter-field">
    <span>{label}</span>

    <select
      value={value}
      onChange={e=>onChange(e.target.value)}
    >
      {children}
    </select>
  </label>;
}
