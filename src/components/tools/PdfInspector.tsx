'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Download, Loader2, X } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Button, IconButton, RadioPill, SegmentedControl } from '@/components/ui';
import { cx } from '@/lib/format';

type RenderHandle = {
  cancel: () => void;
  promise: Promise<unknown>;
};

/**
 * Full-document preview for a produced PDF. The file is already in memory, so
 * every page is rendered locally with pdf.js and nothing is uploaded. Pages are
 * rendered on demand rather than all at once, which keeps long documents light.
 */
export function PdfInspector({
  data,
  name,
  onClose,
  onDownload,
}: {
  data: Blob | Uint8Array;
  name: string;
  onClose: () => void;
  onDownload: () => void;
}) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: { destroy: () => Promise<void> } | null = null;

    setDoc(null);
    setLoading(true);
    setError(null);
    setPageNumber(1);
    setPageInput('1');

    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
        const task = pdfjs.getDocument({ data: new Uint8Array(bytes) });
        loadingTask = task;
        if (cancelled) {
          void task.destroy().catch(() => undefined);
          return;
        }
        const loaded = await task.promise;
        if (cancelled) return;
        setDoc(loaded);
        setPageCount(loaded.numPages);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError('This PDF could not be opened for preview. You can still download it.');
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (loadingTask) void loadingTask.destroy().catch(() => undefined);
    };
  }, [data]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const measure = () => setContainerWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!doc || !canvas || containerWidth <= 0) return;

    let cancelled = false;
    let task: RenderHandle | null = null;
    setRendering(true);
    setError(null);

    void (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;

        const base = page.getViewport({ scale: 1 });
        const available = Math.max(160, containerWidth - 24);
        const cssWidth = Math.round(available * zoom);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = Math.min(
          (cssWidth * dpr) / base.width,
          4096 / base.width,
          4096 / base.height,
        );
        const viewport = page.getViewport({ scale });

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = 'auto';

        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas unavailable');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        task = page.render({
          canvas,
          canvasContext: context,
          viewport,
          background: '#ffffff',
        });
        await task.promise;
        if (!cancelled) {
          setRendering(false);
          page.cleanup();
        }
      } catch (caught) {
        if (cancelled) return;
        const errorName = caught instanceof Error ? caught.name : '';
        if (errorName === 'RenderingCancelledException') return;
        setError('This page could not be rendered. Try another page or download the file.');
        setRendering(false);
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageNumber, zoom, containerWidth]);

  useEffect(() => {
    setPageInput(String(pageNumber));
    scrollRef.current?.scrollTo({ top: 0, left: 0 });
  }, [pageNumber, zoom]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setPageNumber((current) => Math.max(1, current - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setPageNumber((current) => Math.min(pageCount, current + 1));
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        setZoom((current) => (current === 1 ? 1.5 : 2));
      } else if (event.key === '-') {
        event.preventDefault();
        setZoom((current) => (current === 2 ? 1.5 : 1));
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, pageCount]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function commitPageInput() {
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) {
      setPageNumber(Math.min(pageCount, Math.max(1, parsed)));
    } else {
      setPageInput(String(pageNumber));
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-inspector-title"
        className="flex h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-line bg-paper shadow-lift sm:h-[90vh] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p id="pdf-inspector-title" className="truncate text-sm font-medium text-ink">
              {name}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {pageCount ? `Page ${pageNumber} of ${pageCount}` : 'Opening preview…'}
            </p>
          </div>
          <IconButton label="Close preview" autoFocus onClick={onClose}>
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 sm:px-4">
          <div className="flex items-center gap-1">
            <IconButton
              label="Previous page"
              className="h-9 w-9 border border-line bg-white"
              disabled={loading || pageNumber <= 1}
              onClick={() => setPageNumber((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <input
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(event) => setPageInput(event.target.value)}
              onBlur={commitPageInput}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commitPageInput();
                }
              }}
              aria-label="Page number"
              disabled={loading || pageCount === 0}
              className="h-9 w-12 rounded-lg border border-line bg-white px-1 text-center text-xs tabular-nums text-ink transition-colors focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 disabled:bg-cream disabled:text-ink-muted"
            />
            <span className="text-xs text-ink-muted">of {pageCount || '…'}</span>
            <IconButton
              label="Next page"
              className="h-9 w-9 border border-line bg-white"
              disabled={loading || pageNumber >= pageCount}
              onClick={() => setPageNumber((current) => Math.min(pageCount, current + 1))}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SegmentedControl label="Preview zoom" className="gap-1">
              {([1, 1.5, 2] as const).map((level) => (
                <RadioPill
                  key={level}
                  name="inspector-zoom"
                  value={String(level)}
                  checked={zoom === level}
                  onChange={() => setZoom(level)}
                >
                  {level === 1 ? 'Fit' : `${level}×`}
                </RadioPill>
              ))}
            </SegmentedControl>
            <Button type="button" variant="outline" size="sm" onClick={onDownload}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download
            </Button>
          </div>
        </div>

        <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto bg-cream/50 p-3 sm:p-4">
          <div
            className={cx(
              'flex min-h-full',
              zoom > 1 ? 'justify-start' : 'justify-center',
              (loading || error) && 'hidden',
            )}
          >
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`Page ${pageNumber} of ${name}`}
              className="rounded-lg bg-white shadow-card"
            />
          </div>

          {loading ? (
            <div
              className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink-muted"
              role="status"
            >
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Opening preview…
            </div>
          ) : null}

          {error ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
              <p className="max-w-sm text-sm leading-relaxed text-ink-muted">{error}</p>
              <Button type="button" variant="secondary" size="sm" onClick={onDownload}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download instead
              </Button>
            </div>
          ) : null}

          {rendering && !loading && !error ? (
            <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-[10px] font-medium text-cream">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              Rendering
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 sm:px-5">
          <p className="hidden text-[10px] text-ink-muted sm:block">
            Arrow keys change page · + / − zoom · Esc closes
          </p>
          <p className="text-[10px] text-ink-muted sm:hidden">Use the arrows to change page.</p>
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
