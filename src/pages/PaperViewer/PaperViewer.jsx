import {ArrowLeft,Download,ExternalLink} from "lucide-react";import {Link,useParams} from "react-router-dom";import {useEffect,useState} from "react";import PDFViewer from "../../components/pdf/PDFViewer";import {getPaperById,getPaperFileUrl} from "../../services/paperService";import "./paper-viewer.css";

export default function PaperViewer(){
  const{id}=useParams(),[paper,setPaper]=useState(null),[loading,setLoading]=useState(true);

  useEffect(()=>{
    setLoading(true);
    getPaperById(id).then(r=>{
      setPaper(r);
      setLoading(false);
    });
  },[id]);

  if(loading)return <div className="page"><div className="container viewer-page"><div className="viewer-back-skeleton"/><div className="viewer-title-skeleton"/><div className="viewer-meta-skeleton"/><div className="viewer-buttons-skeleton"/><div className="viewer-page-skeleton"><div className="viewer-page-toolbar"/><div className="viewer-paper-skeleton">{[1,2,3,4,5,6,7,8].map(n=><i key={n}/>)}</div></div></div></div>;

  if(!paper)return <div className="page"><div className="container viewer-page"><div className="empty-state"><strong>Paper not found</strong>The requested question paper does not exist.<div style={{marginTop:14}}><Link className="secondary-btn" to="/papers">Back to Papers</Link></div></div></div></div>;

  const paperName=paper.subject||paper.title||paper.filename||"Question Paper";

  return <div className="page">
    <div className="container viewer-page">
      <Link to="/papers" className="back-results"><ArrowLeft size={14}/> Back to Results</Link>

      <div className="viewer-heading">
        <div>
          <h1>{paperName} - {paper.year}</h1>
          <p>{paper.department||paper.department_name||"Department"} | {paper.level||"Level"} | {paper.course||"Course"} | Semester {paper.semester} | {paper.year} | {paper.examType||paper.paperType||""}</p>
        </div>

        <div className="viewer-actions">
          <a className="secondary-btn" href={getPaperFileUrl(paper)} target="_blank" rel="noreferrer">
            <ExternalLink size={14}/> Open in New Tab
          </a>
          <a className="primary-btn" href={getPaperFileUrl(paper,{download:true})} download>
            <Download size={14}/> Download PDF
          </a>
        </div>
      </div>

      <PDFViewer
        src={getPaperFileUrl(paper)}
        downloadSrc={getPaperFileUrl(paper,{download:true})}
        title={`${paperName} ${paper.year}`}
        watermarkText="BHATTADEVEXAMVAULT"
      />
    </div>
  </div>
}
