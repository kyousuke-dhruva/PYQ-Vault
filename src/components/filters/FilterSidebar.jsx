import { RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getPublicDepartments } from "../../services/catalogService";
import { PAPER_TYPES } from "../../constants/paperTypes";
import "./filters.css";

const COURSES = ["BSc", "BA", "BCom", "MSc", "MA", "MCom"];
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

const normalize = value =>
  String(value ?? "")
    .trim()
    .toUpperCase();

function courseMatches(paperCourse, selectedCourse) {
  if (!selectedCourse) return true;

  const paper = normalize(paperCourse);
  const selected = normalize(selectedCourse);

  if (!paper) return false;

  /*
   * Supports both:
   * BSc
   * BSc Computer Science
   * BSC COMPUTER SCIENCE
   */
  return (
    paper === selected ||
    paper.startsWith(`${selected} `) ||
    paper.startsWith(`${selected}-`)
  );
}

function paperMatchesBaseFilters(paper, filters) {
  if (
    filters.course &&
    !courseMatches(paper.course, filters.course)
  ) {
    return false;
  }

  if (
    filters.level &&
    normalize(paper.level) !== normalize(filters.level)
  ) {
    return false;
  }

  return true;
}

export default function FilterSidebar({
  filters,
  setFilters,
  onApply,
  onClear,
  papers = []
}) {
  const [departments, setDepartments] = useState([]);

  useEffect(() => {
    let active = true;

    getPublicDepartments()
      .then(data => {
        if (active) {
          setDepartments(data || []);
        }
      })
      .catch(() => {
        if (active) {
          setDepartments([]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  /*
   * Papers matching the currently selected
   * Level and Course.
   */
  const basePapers = useMemo(() => {
    return papers.filter(paper =>
      paperMatchesBaseFilters(paper, filters)
    );
  }, [
    papers,
    filters.course,
    filters.level
  ]);

  /*
   * Departments available for the selected
   * Course / Level.
   */
  const availableDepartments = useMemo(() => {
    if (!filters.course && !filters.level) {
      return departments;
    }

    const availableNames = new Set(
      basePapers
        .map(paper =>
          String(
            paper.department_name ||
            paper.department ||
            paper.department_code ||
            ""
          ).trim()
        )
        .filter(Boolean)
    );

    return departments.filter(department =>
      availableNames.has(department.name)
    );
  }, [
    departments,
    basePapers,
    filters.course,
    filters.level
  ]);

  /*
   * Years available for the selected
   * Course / Level / Department.
   */
  const availableYears = useMemo(() => {
    const filteredPapers = basePapers.filter(paper => {
      if (!filters.department) {
        return true;
      }

      const department =
        String(
          paper.department_name ||
          paper.department ||
          paper.department_code ||
          ""
        ).trim();

      return (
        department === filters.department ||
        normalize(paper.department_code) ===
          normalize(filters.department)
      );
    });

    return [
      ...new Set(
        filteredPapers
          .map(paper => Number(paper.year))
          .filter(year => Number.isFinite(year))
      )
    ].sort((a, b) => b - a);
  }, [
    basePapers,
    filters.department
  ]);

  /*
   * If the selected department is no longer
   * valid after changing Course / Level,
   * clear it.
   */
  useEffect(() => {
    if (
      filters.department &&
      !availableDepartments.some(
        department =>
          department.name === filters.department
      )
    ) {
      setFilters(current => ({
        ...current,
        department: "",
        year: ""
      }));
    }
  }, [
    availableDepartments,
    filters.department,
    setFilters
  ]);

  /*
   * If the selected year is no longer available,
   * clear it.
   */
  useEffect(() => {
    if (
      filters.year &&
      !availableYears.includes(Number(filters.year))
    ) {
      setFilters(current => ({
        ...current,
        year: ""
      }));
    }
  }, [
    availableYears,
    filters.year,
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
        onChange={value => {
          update("level", value);
        }}
      >
        <option value="">All Levels</option>
        <option value="UG">UG</option>
        <option value="PG">PG</option>
      </Filter>

      <Filter
        label="Course"
        value={filters.course}
        onChange={value => {
          setFilters(current => ({
            ...current,
            course: value,
            department: "",
            year: ""
          }));
        }}
      >
        <option value="">All Courses</option>

        {COURSES.map(course => (
          <option
            key={course}
            value={course}
          >
            {course}
          </option>
        ))}
      </Filter>

      <Filter
        label="Department"
        value={filters.department}
        onChange={value => {
          setFilters(current => ({
            ...current,
            department: value,
            year: ""
          }));
        }}
      >
        <option value="">
          All Departments
        </option>

        {availableDepartments.map(department => (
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
        onChange={value =>
          update("year", value)
        }
      >
        <option value="">
          All Years
        </option>

        {availableYears.map(year => (
          <option
            key={year}
            value={year}
          >
            {year}
          </option>
        ))}
      </Filter>

      <Filter
        label="Semester"
        value={filters.semester}
        onChange={value =>
          update("semester", value)
        }
      >
        <option value="">
          All Semesters
        </option>

        {SEMESTERS.map(semester => (
          <option
            key={semester}
            value={semester}
          >
            Semester {semester}
          </option>
        ))}
      </Filter>

      <Filter
        label="Paper Type"
        value={filters.paperType}
        onChange={value =>
          update("paperType", value)
        }
      >
        <option value="">
          All Types
        </option>

        {PAPER_TYPES.map(type => (
          <option
            key={type.value}
            value={type.value}
          >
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
