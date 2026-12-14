'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Minus, Plus } from 'lucide-react';
import { Alert, IconButton } from '@/components/ui';
import { friendlyError } from '@/lib/pdf/errors';
import { openPdfDocument, renderPdfPage } from '@/lib/pdf/render';

/** Zoom steps offered by the preview toolbar (percent). */
export const PREVIEW_ZOOM_STEPS = [100, 150, 200, 300] as const;

function normalizeZoom(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 100;
}

export type PagePreviewInfo = {
  /** Page width in PDF points. */
  pageWidth: number;
  /** Page height in PDF points. */
  pageHeight: number;
  /** Rendered image width in CSS pixels. */
  width: number;
  /** Rendered image height in CSS pixels. */
  height: number;
};

/**
 * Renders one PDF page as an image and exposes a positioned overlay for
 * editors (sign, redact, annotate). Coordinates inside the overlay are
 * percentages of the page, so the editor stays correct at every screen size.
 */
export function PdfPagePreview({
  data,
  page,
  pageCount,
  onPageChange,
  children,
  className,
  maxHeight = '70vh',
  label = 'Page preview',
  zoom: controlledZoom,
  onZoomChange,
  interactive = true,
}: {
  data: Uint8Array;
  page: number;
  pageCount: number;
  onPageChange?: (page: number) => void;
  children?: (info: PagePreviewInfo) => ReactNode;
  className?: string;
  maxHeight?: string;
  label?: string;
  /** Controlled zoom percent. Omit for internal state (starts at 100%). */
  zoom?: number;
  /** Called when the zoom toolbar changes zoom in controlled mode. */
  onZoomChange?: (zoom: number) => void;
  /**
   * When false the overlay is pointer-events-none, so touch/pointer drags
   * scroll the page instead of drawing (scroll mode). Default true preserves
   * the existing draw behaviour, including the tools' `touch-none` overlay.
   */
  interactive?: boolean;
}) {
  const [internalZoom, setInternalZoom] = useState<number>(100);
  const zoom = normalizeZoom(controlledZoom ?? internalZoom);
  const zoomed = zoom > 100;
  const nextZoomStep = PREVIEW_ZOOM_STEPS.find((step) => step > zoom);
  const prevZoomStep = [...PREVIEW_ZOOM_STEPS].reverse().find((step) => step < zoom);
  const zoomReadOnly = controlledZoom !== undefined && !onZoomChange;

  function applyZoom(next: number) {
    if (controlledZoom === undefined) setInternalZoom(next);
    onZoomChange?.(next);
  }

  const [url, setUrl] = useState<string | null>(null);
  const [info, setInfo] = useState<PagePreviewInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const generation = useRef(0);

  useEffect(() => {
    const current = ++generation.current;
    let objectUrl: string | null = null;
    let document: Awaited<ReturnType<typeof openPdfDocument>> | null = null;
    let cancelled = false;

    setLoading(true);
    setError(null);
    setUrl(null);
    setInfo(null);

    (async () => {
      try {
        document = await openPdfDocument(data);
        if (cancelled || current !== generation.current) return;

        const pdfPage = await document.getPage(page);
        const base = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(1.6, 1200 / Math.max(base.width, base.height));
        const { canvas, viewport } = await renderPdfPage(pdfPage, scale);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png'),
        );
        canvas.width = 0;
        canvas.height = 0;
        pdfPage.cleanup();

        if (!blob) throw new Error('This page could not be rendered.');
        if (cancelled || current !== generation.current) return;

        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        setInfo({
          pageWidth: base.width,
          pageHeight: base.height,
          width: viewport.width,
          height: viewport.height,
        });
      } catch (caught) {
        if (!cancelled && current === generation.current) setError(friendlyError(caught));
      } finally {
        if (!cancelled && current === generation.current) setLoading(false);
        if (document) await document.loadingTask.destroy().catch(() => undefined);
      }
    })();

    return () => {
      cancelled = true;
      generation.current += 1;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [data, page]);

  return (
    <div className={className}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1" role="group" aria-label="Preview zoom">
            <IconButton
              label="Zoom out"
              onClick={() => prevZoomStep !== undefined && applyZoom(prevZoomStep)}
              disabled={zoomReadOnly || prevZoomStep === undefined}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <span
              className="min-w-[52px] text-center text-xs tabular-nums text-ink-muted"
              aria-live="polite"
            >
              {zoom}%
            </span>
            <IconButton
              label="Zoom in"
              onClick={() => nextZoomStep !== undefined && applyZoom(nextZoomStep)}
              disabled={zoomReadOnly || nextZoomStep === undefined}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
          {pageCount > 1 && onPageChange ? (
            <div className="flex items-center gap-1">
              <IconButton
                label="Previous page"
                onClick={() => onPageChange(Math.max(1, page - 1))}
                disabled={page <= 1}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </IconButton>
              <span className="min-w-[92px] text-center text-xs tabular-nums text-ink-muted">
                Page {page} of {pageCount}
              </span>
              <IconButton
                label="Next page"
                onClick={() => onPageChange(Math.min(pageCount, page + 1))}
                disabled={page >= pageCount}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>
          ) : null}
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <div
        className="overflow-auto rounded-xl border border-line bg-cream p-2 sm:p-3"
        style={{ maxHeight }}
      >
        {loading || !url || !info ? (
          <div
            className="mx-auto grid w-full max-w-[720px] place-items-center rounded-lg bg-white"
            style={{ aspectRatio: '1 / 1.414' }}
            role="status"
          >
            <span className="flex items-center gap-2 text-sm text-ink-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Rendering page {page}…
            </span>
          </div>
        ) : (
          <div
            className={zoomed ? 'relative' : 'relative mx-auto w-full max-w-[720px]'}
            style={zoomed ? { width: `${zoom}%`, maxWidth: 'none' } : undefined}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={`PDF page ${page}`}
              className="block h-auto w-full select-none rounded-lg bg-white shadow-sm"
              draggable={false}
            />
            <div className={`absolute inset-0${interactive ? '' : ' pointer-events-none'}`}>
              {children?.(info)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
