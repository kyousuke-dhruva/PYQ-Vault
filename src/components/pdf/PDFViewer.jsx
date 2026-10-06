import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "./pdf.css";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export default function PDFViewer({
  src,
  downloadSrc = src,
  title,
  watermarkText = "BHATTADEVEXAMVAULT"
}) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const pdfRef = useRef(null);
  const renderTaskRef = useRef(null);

  const [state, setState] = useState("loading");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [scale, setScale] = useState(1);
  const [fitWidth, setFitWidth] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadPdf() {
      try {
        setState("loading");
        setPage(1);
        setPageCount(0);

        const loadingTask = pdfjsLib.getDocument({
          url: src,
          disableAutoFetch: false,
          disableStream: false
        });

        const pdf = await loadingTask.promise;

        if (cancelled) return;

        pdfRef.current = pdf;
        setPageCount(pdf.numPages);
        setState("ready");
      } catch (error) {
        console.error("PDF load error:", error);
        if (!cancelled) setState("error");
      }
    }

    loadPdf();

    return () => {
      cancelled = true;

      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      if (pdfRef.current) {
        pdfRef.current.destroy();
        pdfRef.current = null;
      }
    };
  }, [src]);

  useEffect(() => {
    if (state !== "ready" || !pdfRef.current) return;

    let cancelled = false;

    async function renderPage() {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        const pdf = pdfRef.current;
        const pdfPage = await pdf.getPage(page);

        if (cancelled) return;

        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const stageWidth =
          stageRef.current?.clientWidth || window.innerWidth;

        const horizontalPadding =
          window.innerWidth <= 600 ? 16 : 48;

        const availableWidth = Math.max(
          280,
          stageWidth - horizontalPadding
        );

        const calculatedScale = fitWidth
          ? availableWidth / baseViewport.width
          : scale;

        const viewport = pdfPage.getViewport({
          scale: calculatedScale
        });

        const canvas = canvasRef.current;
        if (!canvas) return;

        const context = canvas.getContext("2d", {
          alpha: false
        });

        const devicePixelRatio = Math.min(
          window.devicePixelRatio || 1,
          2
        );

        canvas.width = Math.floor(
          viewport.width * devicePixelRatio
        );
        canvas.height = Math.floor(
          viewport.height * devicePixelRatio
        );

        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        context.setTransform(
          devicePixelRatio,
          0,
          0,
          devicePixelRatio,
          0,
          0
        );

        renderTaskRef.current = pdfPage.render({
          canvasContext: context,
          viewport
        });

        await renderTaskRef.current.promise;

        if (!cancelled) {
          renderTaskRef.current = null;
        }
      } catch (error) {
        if (error?.name !== "RenderingCancelledException") {
          console.error("PDF render error:", error);
        }
      }
    }

    renderPage();

    return () => {
      cancelled = true;

      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [state, page, scale, fitWidth]);

  useEffect(() => {
    const handleResize = () => {
      if (fitWidth) {
        setScale(value => value);
      }
    };

    window.addEventListener("resize", handleResize);

    return () =>
      window.removeEventListener("resize", handleResize);
  }, [fitWidth]);

  const zoomOut = () => {
    setFitWidth(false);
    setScale(value =>
      Math.max(0.5, +(value - 0.1).toFixed(1))
    );
  };

  const zoomIn = () => {
    setFitWidth(false);
    setScale(value =>
      Math.min(2.5, +(value + 0.1).toFixed(1))
    );
  };

  const fitToWidth = () => {
    setFitWidth(true);
  };

  const previousPage = () => {
    setPage(value => Math.max(1, value - 1));
  };

  const nextPage = () => {
    setPage(value =>
      Math.min(pageCount, value + 1)
    );
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await stageRef.current?.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch (error) {
      console.error("Fullscreen error:", error);
    }
  };

  useEffect(() => {
    const handleFullscreen = () => {
      setFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener(
      "fullscreenchange",
      handleFullscreen
    );

    return () =>
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreen
      );
  }, []);

  if (state === "loading") {
    return (
      <div className="pdf-shell">
        <PDFSkeleton />
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="pdf-shell">
        <div className="pdf-error">
          <span className="error-icon">
            <AlertTriangle size={22} />
          </span>

          <strong>Unable to load PDF</strong>

          <p>
            The question paper could not be loaded right now.
          </p>

          <div>
            <button
              className="primary-btn"
              onClick={() => window.location.reload()}
            >
              Try Again
            </button>

            <a
              className="secondary-btn"
              href={downloadSrc}
              download
            >
              <Download size={14} />
              Download PDF
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`pdf-shell ${
        fullscreen ? "pdf-fullscreen" : ""
      }`}
    >
      <div className="pdf-toolbar">
        <div className="pdf-toolbar-left">
          <FileText size={15} />
          <span>PDF Viewer</span>
        </div>

        <div className="pdf-toolbar-actions">
          <button
            onClick={previousPage}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
          </button>

          <span className="pdf-page-count">
            {page} / {pageCount}
          </span>

          <button
            onClick={nextPage}
            disabled={page >= pageCount}
            aria-label="Next page"
          >
            <ChevronRight size={15} />
          </button>

          <button
            onClick={zoomOut}
            aria-label="Zoom out"
          >
            <ZoomOut size={14} />
          </button>

          <span className="pdf-zoom">
            {fitWidth
              ? "Fit"
              : `${Math.round(scale * 100)}%`}
          </span>

          <button
            onClick={zoomIn}
            aria-label="Zoom in"
          >
            <ZoomIn size={14} />
          </button>

          <button
            onClick={fitToWidth}
            className={fitWidth ? "is-active" : ""}
            aria-label="Fit to width"
          >
            <span className="fit-label">Fit</span>
          </button>

          <button
            onClick={toggleFullscreen}
            aria-label={
              fullscreen
                ? "Exit fullscreen"
                : "Fullscreen"
            }
          >
            {fullscreen ? (
              <Minimize2 size={14} />
            ) : (
              <Maximize2 size={14} />
            )}
          </button>

          <a
            href={downloadSrc}
            download
            aria-label="Download PDF"
          >
            <Download size={14} />
          </a>
        </div>
      </div>

      <div
        ref={stageRef}
        className="pdf-stage pdf-custom-stage"
      >
        <div className="pdf-page-container">
          <canvas
            ref={canvasRef}
            className="pdf-canvas"
          />

          <div
            className="pdf-watermark-overlay"
            aria-hidden="true"
          >
            <span>{watermarkText}</span>
            <span>{watermarkText}</span>
            <span>{watermarkText}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PDFSkeleton() {
  return (
    <div
      className="pdf-skeleton"
      role="status"
      aria-label="Loading PDF"
    >
      <div className="skeleton-toolbar" />

      <div className="skeleton-page">
        <div className="skeleton-line wide" />
        <div className="skeleton-line medium" />
        <div className="skeleton-line short" />

        <div className="skeleton-gap" />

        {[1, 2, 3, 4, 5, 6, 7].map(n => (
          <div
            className="skeleton-line"
            key={n}
          />
        ))}

        <div className="skeleton-gap" />

        <div className="skeleton-line wide" />
        <div className="skeleton-line medium" />
      </div>
    </div>
  );
}
