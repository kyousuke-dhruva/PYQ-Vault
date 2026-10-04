import {useEffect,useState} from "react";import {AlertTriangle,Download,ExternalLink,FileText,Maximize2,ZoomIn,ZoomOut} from "lucide-react";import "./pdf.css";

export default function PDFViewer({src,downloadSrc=src,title,watermarkText="BHATTADEVEXAMVAULT"}){
  const[state,setState]=useState("loading"),[scale,setScale]=useState(1);

  useEffect(()=>setState("loading"),[src]);

  return <div className="pdf-shell">
    <div className="pdf-toolbar">
      <div className="pdf-toolbar-left"><FileText size={15}/><span>PDF Viewer</span></div>

      <div className="pdf-toolbar-actions">
        <button onClick={()=>setScale(s=>Math.max(.7,+(s-.1).toFixed(1)))} aria-label="Zoom out"><ZoomOut size={14}/></button>
        <span>{Math.round(scale*100)}%</span>
        <button onClick={()=>setScale(s=>Math.min(1.5,+(s+.1).toFixed(1)))} aria-label="Zoom in"><ZoomIn size={14}/></button>
        <a href={src} target="_blank" rel="noreferrer" aria-label="Open PDF in new tab"><ExternalLink size={14}/></a>
        <a href={downloadSrc} download aria-label="Download PDF"><Download size={14}/></a>
        <button aria-label="Full screen"><Maximize2 size={14}/></button>
      </div>
    </div>

    <div className={`pdf-stage ${state==="ready"?"is-ready":""}`}>
      {state!=="ready"&&<PDFSkeleton/>}

      <iframe
        title={title}
        src={src}
        className="pdf-frame"
        style={{transform:`scale(${scale})`}}
        onLoad={()=>setState("ready")}
        onError={()=>setState("error")}
      />

      {state==="ready"&&
        <div className="pdf-watermark-overlay" aria-hidden="true">
          <span>{watermarkText}</span>
          <span>{watermarkText}</span>
          <span>{watermarkText}</span>
        </div>
      }

      {state==="error"&&
        <div className="pdf-error">
          <span className="error-icon"><AlertTriangle size={22}/></span>
          <strong>Unable to load PDF</strong>
          <p>The question paper could not be loaded right now.</p>
          <div>
            <button className="primary-btn" onClick={()=>setState("loading")}>Try Again</button>
            <a className="secondary-btn" href={downloadSrc} download>Download PDF</a>
          </div>
        </div>
      }
    </div>
  </div>
}

function PDFSkeleton(){
  return <div className="pdf-skeleton" role="status" aria-label="Loading PDF">
    <div className="skeleton-toolbar"/>
    <div className="skeleton-page">
      <div className="skeleton-line wide"/>
      <div className="skeleton-line medium"/>
      <div className="skeleton-line short"/>
      <div className="skeleton-gap"/>
      {[1,2,3,4,5,6,7].map(n=><div className="skeleton-line" key={n}/>)}
      <div className="skeleton-gap"/>
      <div className="skeleton-line wide"/>
      <div className="skeleton-line medium"/>
    </div>
  </div>
}
