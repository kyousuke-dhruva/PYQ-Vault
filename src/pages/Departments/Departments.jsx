import {
  Search,
  BookOpen,
  ChevronRight
} from "lucide-react";

import {
  useEffect,
  useMemo,
  useState
} from "react";

import { Link } from "react-router-dom";
import DepartmentCard from "../../components/cards/DepartmentCard";
import { getDepartmentPaperCounts } from "../../services/catalogService";
import { getPapers } from "../../services/paperService";

import "./departments.css";

const groups = [
  "Natural & Mathematical Sciences",
  "Humanities & Social Sciences",
  "Commerce"
];

export default function Departments() {
  const [q, setQ] = useState("");
  const [departments, setDepartments] = useState([]);
  const [vacCount, setVacCount] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([
      getDepartmentPaperCounts(),
      getPapers()
    ])
      .then(([data, papers]) => {
        if (!active) return;

        setDepartments(data || []);

        setVacCount(
          papers.filter(
            paper =>
              String(
                paper.paperType ||
                paper.paper_type ||
                ""
              ).toUpperCase() === "VAC"
          ).length
        );
      })
      .catch(error => {
        console.error("Failed to load departments:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () =>
      departments.filter(
        d =>
          d.name.toLowerCase().includes(q.trim().toLowerCase()) ||
          String(d.faculty || "")
            .toLowerCase()
            .includes(q.trim().toLowerCase())
      ),
    [q, departments]
  );

  const search = q.trim().toLowerCase();

  const showVAC =
    !search ||
    "value added courses".includes(search) ||
    "vac".includes(search);

  return (
    <div className="page">
      <div className="container page-content">
        <div className="page-heading">
          <h1>Departments</h1>
          <p>
            Browse question papers by department across
            Bhattadev University.
          </p>
        </div>

        <div className="department-search">
          <Search size={17} />
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search departments..."
            aria-label="Search departments"
          />
        </div>

        {showVAC && (
          <section className="department-group">
            <div className="department-group-heading">
              <h2>Other Categories</h2>
              <span>1 category</span>
            </div>

            <div className="departments-grid">
              <Link
                className="department-card"
                to="/papers?paperType=VAC"
              >
                <span className="department-icon">
                  <BookOpen size={19} />
                </span>

                <span className="department-copy">
                  <strong>Value Added Courses</strong>
                  <small>{vacCount} papers · VAC</small>
                </span>

                <ChevronRight
                  size={16}
                  className="card-arrow"
                />
              </Link>
            </div>
          </section>
        )}

        {filtered.length ? (
          groups.map(group => {
            const items = filtered.filter(
              d => d.faculty === group
            );

            return items.length ? (
              <section
                className="department-group"
                key={group}
              >
                <div className="department-group-heading">
                  <h2>{group}</h2>
                  <span>{items.length} departments</span>
                </div>

                <div className="departments-grid">
                  {items.map(d => (
                    <DepartmentCard
                      key={d.id}
                      department={d}
                      count={d.count || 0}
                    />
                  ))}
                </div>
              </section>
            ) : null;
          })
        ) : !showVAC ? (
          <div className="empty-state">
            <strong>No departments found</strong>
            Try another search term.
          </div>
        ) : null}
      </div>
    </div>
  );
}
