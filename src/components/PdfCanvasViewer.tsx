import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  blob: Blob;
  title: string;
  downloadsLocked?: boolean;
}

export function PdfCanvasViewer({
  blob,
  title,
  downloadsLocked = false,
}: PdfCanvasViewerProps) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    setLoading(true);
    setError('');
    setPageNumber(1);
    setNumPages(0);
    setPdfDoc(null);

    blob
      .arrayBuffer()
      .then(async (buffer) => {
        if (cancelled) return;
        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const doc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            downloadsLocked
              ? 'Không thể hiển thị tệp PDF này trực tuyến.'
              : 'Không thể hiển thị tệp PDF này. Hãy thử tải file gốc về máy.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [blob]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    pdfDoc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled || !canvasRef.current) return;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({
          canvasContext: context,
          canvas,
          viewport,
        });
        return renderTask.promise;
      })
      .catch((err: unknown) => {
        if (
          !cancelled &&
          err instanceof Error &&
          err.name !== 'RenderingCancelledException'
        ) {
          setError('Lỗi khi kết xuất trang PDF.');
        }
      });

    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, pageNumber, scale]);

  const zoomPercent = Math.round((scale / 1.25) * 100);

  return (
    <div className="flex-1 flex flex-col h-full bg-[#FFF7F7]">
      {/* PDF Controls Toolbar */}
      <div className="px-4 py-2.5 bg-white border-b border-[#FCE4E4] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pageNumber <= 1 || loading}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            aria-label="Trang PDF trước"
            className="p-1.5 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-[#6B1D26] hover:bg-[#FCE4E4] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span
            data-testid="pdf-page-indicator"
            className="text-xs font-mono font-semibold text-[#1A1A1A] tabular-nums px-1"
          >
            Trang {numPages > 0 ? pageNumber : 0} / {numPages}
          </span>
          <button
            type="button"
            disabled={pageNumber >= numPages || loading}
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
            aria-label="Trang PDF tiếp theo"
            className="p-1.5 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-[#6B1D26] hover:bg-[#FCE4E4] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.2).toFixed(2))))}
            aria-label="Thu nhỏ trang PDF"
            className="p-1.5 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-[#6B1D26] hover:bg-[#FCE4E4] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setScale(1.25)}
            className="px-3 py-1 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-xs font-mono font-semibold text-[#6B1D26] tabular-nums hover:bg-[#FCE4E4] cursor-pointer"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.4, Number((s + 0.2).toFixed(2))))}
            aria-label="Phóng to trang PDF"
            className="p-1.5 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-[#6B1D26] hover:bg-[#FCE4E4] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Rendered PDF Page Canvas */}
      <div className="flex-1 overflow-auto p-4 sm:p-6 flex justify-center items-start">
        {loading ? (
          <div className="py-16 text-sm font-medium text-[#6E3B41]">
            Đang kết xuất tài liệu PDF...
          </div>
        ) : error ? (
          <div className="py-16 text-center space-y-2 max-w-md">
            <p className="font-display font-bold text-sm text-[#B81D24]">{error}</p>
            <p className="text-xs text-[#6E3B41]">
              {downloadsLocked
                ? 'Chức năng tải tệp gốc về máy hiện đang bị khóa.'
                : 'Bạn có thể dùng nút Tải file gốc ở thanh phía trên để mở trực tiếp trên thiết bị.'}
            </p>
          </div>
        ) : (
          <div
            onContextMenu={(e) => {
              if (downloadsLocked) e.preventDefault();
            }}
            className="bg-white rounded-[12px] border border-[#F2D2D2] shadow-soft-red p-2 sm:p-3 inline-block select-none"
          >
            <canvas
              ref={canvasRef}
              aria-label={`Nội dung PDF ${title} — Trang ${pageNumber}`}
              data-testid="pdf-canvas"
              className="block rounded-[6px] bg-white"
            />
          </div>
        )}
      </div>
    </div>
  );
}
