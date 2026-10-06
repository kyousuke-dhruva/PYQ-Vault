import { useEffect, useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { getPublicDepartments } from "../../services/catalogService";
import { PAPER_TYPES } from "../../constants/paperTypes";
import "./filters.css";

const COURSES = ["BSc", "BA", "BCom"];

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function FilterSidebar({
  filters,
  setFilters,
  onApply,
  onClear,
  papers = []
}) {
  const [departments, setDepartments] = useState([]);

  const years = [...new Set(
    papers
      .map(p => Number(p.year))
      .filter(year => Number.isFinite(year))
  )].sort((a, b) => b - a);

  useEffect(() => {
    let active = true;

    getPublicDepartments().then(v => {
      if (active) setDepartments(v);
    });

    return () => {
      active = false;
    };
  }, []);

  const filteredDepartments = useMemo(() => {
    if (!filters.course && !filters.level) {
      return departments;
    }

    const matchingDepartments = new Set(
      papers
        .filter(p => {
          if (
            filters.course &&
            String(p.course || "").trim().toUpperCase() !==
              String(filters.course || "").trim().toUpperCase()
          ) {
            return false;
          }

          if (
            filters.level &&
            String(p.level || "").trim().toUpperCase() !==
              String(filters.level || "").trim().toUpperCase()
          ) {
            return false;
          }

          return true;
        })
        .map(p =>
          String(
            p.department_name ||
            p.department ||
            p.department_code ||
            ""
          ).trim()
        )
        .filter(Boolean)
    );

    return departments.filter(d =>
      matchingDepartments.has(d.name)
    );
  }, [papers, departments, filters.course, filters.level]);

  useEffect(() => {
    if (!departments.length) return;

    if (
      filters.department &&
      !filteredDepartments.some(
        d => d.name === filters.department
      )
    ) {
      setFilters(current => ({
        ...current,
        department: ""
      }));
    }
  }, [
    departments,
    filteredDepartments,
    filters.department,
    setFilters
  ]);
  const update = (key, value) => {
    setFilters(current => ({
      ...current,
      [key]: value
    }));
  };

  return (
    <aside className="filter-sidebar">
      <div className="filter-head">
        <strong>Filters</strong>

        <button onClick={onClear}>
          <RotateCcw size={11} />
          Clear All
        </button>
      </div>

      <Filter
        label="UG / PG"
        value={filters.level}
        onChange={value => update("level", value)}
      >
        <option value="">All Levels</option>
        <option value="UG">UG</option>
        <option value="PG">PG</option>
      </Filter>

      <Filter
        label="Course"
        value={filters.course}
        onChange={value => update("course", value)}
      >
        <option value="">All Courses</option>

        {COURSES.map(course => (
          <option key={course} value={course}>
            {course}
          </option>
        ))}
      </Filter>

      <Filter
        label="Department"
        value={filters.department}
        onChange={value => update("department", value)}
      >
        <option value="">All Departments</option>

        {filteredDepartments.map(department => (
          <option
            key={department.id}
            value={department.name}
          >
            {department.name}
          </option>
        ))}
      </Filter>

      <Filter
        label="Year"
        value={filters.year}
        onChange={value => update("year", value)}
      >
        <option value="">All Years</option>

        {years.map(year => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </Filter>

      <Filter
        label="Semester"
        value={filters.semester}
        onChange={value => update("semester", value)}
      >
        <option value="">All Semesters</option>

        {SEMESTERS.map(semester => (
          <option key={semester} value={semester}>
            Semester {semester}
          </option>
        ))}
      </Filter>

      <Filter
        label="Paper Type"
        value={filters.paperType}
        onChange={value => update("paperType", value)}
      >
        <option value="">All Types</option>

        {PAPER_TYPES.map(type => (
          <option key={type.value} value={type.value}>
            {type.label}
          </option>
        ))}
      </Filter>

      <button
        className="primary-btn filter-apply"
        onClick={onApply}
      >
        Apply Filters
      </button>
    </aside>
  );
}

function Filter({
  label,
  value,
  onChange,
  children
}) {
  return (
    <label className="filter-field">
      <span>{label}</span>

      <select
        value={value}
        onChange={event =>
          onChange(event.target.value)
        }
      >
        {children}
      </select>
    </label>
  );
}

