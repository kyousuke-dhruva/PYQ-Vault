import {SlidersHorizontal} from "lucide-react";
import {useEffect,useMemo,useState} from "react";
import {useSearchParams} from "react-router-dom";
import PaperCard from "../../components/cards/PaperCard";
import FilterSidebar from "../../components/filters/FilterSidebar";
import MobileFilterSheet from "../../components/filters/MobileFilterSheet";
import {getPapers,filterPapers} from "../../services/paperService";
import "./papers.css";

const empty={
  search:"",
  level:"",
  course:"",
  semester:"",
  department:"",
  year:"",
  paperType:""
};

export default function Papers(){
  const [params,setParams]=useSearchParams();
  const [source,setSource]=useState([]);
  const [loading,setLoading]=useState(true);
  const [mobile,setMobile]=useState(false);
  const [error,setError]=useState("");
  const [sort,setSort]=useState("latest");

  const [filters,setFilters]=useState({
    ...empty,
    search:params.get("search")||"",
    level:params.get("level")||"",
    department:params.get("department")||"",
    year:params.get("year")||"",
    semester:params.get("semester")||"",
    course:params.get("course")||"",
    paperType:params.get("paperType")||""
  });

  useEffect(()=>{
    getPapers()
      .then(d=>setSource(d))
      .catch(e=>setError(e.message||"Unable to load papers."))
      .finally(()=>setLoading(false));
  },[]);

  useEffect(()=>{
    const department=params.get("department")||"";

    setFilters(prev=>({
      ...prev,
      search:params.get("search")||"",
      level:params.get("level")||"",
      department,
      year:params.get("year")||"",
      semester:params.get("semester")||"",
      course:params.get("course")||"",
      paperType:params.get("paperType")||""
    }));
  },[params]);

  const results=useMemo(
    ()=>filterPapers(source,filters).sort((a,b)=>{
      const yearA=Number(a.year)||0;
      const yearB=Number(b.year)||0;
      return sort==="oldest" ? yearA-yearB : yearB-yearA;
    }),
    [source,filters,sort]
  );

  const apply=()=>{
    const p=new URLSearchParams();

    Object.entries(filters).forEach(([k,v])=>{
      if(v) p.set(k,v);
    });

    setParams(p);
    setMobile(false);
  };

  const clear=()=>{
    setFilters(empty);
    setParams({});
    setMobile(false);
  };

  const title=
    filters.department ||
    (filters.search
      ? `Search results for “${filters.search}”`
      : "All Papers");

  return (
    <div className="page">
      <div className="container papers-layout">

        <div className="mobile-filter-row">
          <button
            className="secondary-btn"
            onClick={()=>setMobile(true)}
          >
            <SlidersHorizontal size={15}/>
            Filters
          </button>
        </div>

        <div className="desktop-filter">
          <FilterSidebar
            filters={filters}
            setFilters={setFilters}
            onApply={apply}
            onClear={clear}
            papers={source}
          />
        </div>

        <section className="papers-results">
          <div className="papers-heading">
            <div>
              <h1>{title}</h1>
              <p>{results.length} Papers Found</p>
            </div>

            <label className="sort-control">
              <span>Sort by</span>
              <select value={sort} onChange={e=>setSort(e.target.value)}>
                <option value="latest">Latest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </label>
          </div>

          {loading ? (
            <PaperListSkeleton/>
          ) : error ? (
            <div className="empty-state">
              <strong>Catalogue unavailable</strong>
              {error}
              <div style={{marginTop:14}}>
                <button
                  className="secondary-btn"
                  onClick={()=>window.location.reload()}
                >
                  Retry
                </button>
              </div>
            </div>
          ) : results.length ? (
            <div className="paper-list">
              {results.map(p=>(
                <PaperCard key={p.id} paper={p}/>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <strong>No papers found</strong>
              Try changing your search or filters.
              <div style={{marginTop:14}}>
                <button
                  className="secondary-btn"
                  onClick={clear}
                >
                  Clear Filters
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <MobileFilterSheet
        open={mobile}
        onClose={()=>setMobile(false)}
        filters={filters}
        setFilters={setFilters}
        onApply={apply}
        onClear={clear}
        papers={source}
      />
    </div>
  );
}

function PaperListSkeleton(){
  return (
    <div className="paper-list">
      {[1,2,3,4,5].map(n=>(
        <div className="paper-list-skeleton" key={n}>
          <span/>
          <div>
            <i/>
            <b/>
          </div>
          <em/>
        </div>
      ))}
    </div>
  );
}
