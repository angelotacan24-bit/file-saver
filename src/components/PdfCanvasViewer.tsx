import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, Loader2, ZoomIn, ZoomOut } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Native unblocked PDF viewer powered by pdfjs-dist with local Vite ?url worker
 * and HiDPI <canvas> rendering. Properly cleans up loadingTask on unmount/change.
 */
export function PdfCanvasViewer({
  source,
  fileName,
}: {
  source: string | ArrayBuffer;
  fileName: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    setLoading(true);
    setError(null);
    setPageNum(1);
    setNumPages(0);
    setPdfDoc(null);

    try {
      const param =
        typeof source === 'string'
          ? { url: source }
          : { data: source.slice(0) };
      loadingTask = pdfjsLib.getDocument(param);
      loadingTask.promise
        .then((doc) => {
          if (!active) {
            return;
          }
          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : 'Unable to render PDF document.');
          setLoading(false);
        });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open PDF.');
      setLoading(false);
    }

    return () => {
      active = false;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [source]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderTask = page.render({ canvasContext: ctx, viewport, canvas });
      renderTask.promise.catch(() => {
        // cancelled render
      });
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pageNum, pdfDoc, scale]);

  return (
    <div className="flex flex-col h-full min-h-[380px]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white dark:bg-[#231C21] border-b border-[#EDD8DF] dark:border-[#3A2D35] text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageNum <= 1}
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg border border-[#E7CED7] dark:border-[#493742] disabled:opacity-35 hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2 font-mono tabular-nums text-[#2E1F27] dark:text-[#F5ECEF]">
            Page {numPages ? pageNum : 0} / {numPages}
          </span>
          <button
            type="button"
            disabled={pageNum >= numPages}
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            className="p-1.5 rounded-lg border border-[#E7CED7] dark:border-[#493742] disabled:opacity-35 hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.6, +(s - 0.2).toFixed(2)))}
            className="p-1.5 rounded-lg border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="w-12 text-center font-mono tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.5, +(s + 0.2).toFixed(2)))}
            className="p-1.5 rounded-lg border border-[#E7CED7] dark:border-[#493742] hover:bg-[#FCEBF0] dark:hover:bg-[#34242D]"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto fs-scroll bg-[#F6ECF0] dark:bg-[#141014] p-5 flex items-start justify-center">
        {loading && (
          <div className="flex flex-col items-center gap-2 py-16 text-sm text-[#725864] dark:text-[#B9A3AE]">
            <Loader2 className="w-6 h-6 animate-spin text-[#B65373]" />
            <span>Rendering {fileName}…</span>
          </div>
        )}
        {!loading && error && (
          <div className="p-6 text-center text-sm text-[#A63A4C] bg-white dark:bg-[#231C21] rounded-xl border border-[#EDD8DF] dark:border-[#3A2D35]">
            {error}
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={`rounded-md shadow-md bg-white ${loading || error ? 'hidden' : 'block'}`}
        />
      </div>
    </div>
  );
}
