'use client';

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { FileText } from 'lucide-react';
import { cx } from '@/lib/format';
import '@/lib/pdf/promise-try-polyfill';

/**
 * A lazy page thumbnail for the editor rail. Rendering starts only when the
 * tile is near the viewport, so a 500-page document does not create 500 canvases
 * at once. All rendering stays in the tab.
 */
export function PdfPageThumb({
  doc,
  pageNumber,
  width = 76,
  className,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width?: number;
  className?: string;
}) {
  const holderRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px 0px' },
    );
    observer.observe(holder);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;

    void (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(1, Math.max(0.1, width / base.width));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas unavailable');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;
        const url = canvas.toDataURL('image/jpeg', 0.72);
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
        if (!cancelled) setSrc(url);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [doc, pageNumber, visible, width]);

  return (
    <span
      ref={holderRef}
      className={cx(
        'relative block overflow-hidden rounded-sm bg-white ring-1 ring-line',
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`Page ${pageNumber}`} className="block h-auto w-full" loading="lazy" />
      ) : (
        <span className="grid aspect-[3/4] w-full place-items-center bg-cream text-ink-muted">
          {failed ? (
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <span className="text-[9px] tabular-nums">{pageNumber}</span>
          )}
        </span>
      )}
    </span>
  );
}
