'use client';

import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { cx } from '@/lib/format';
import '@/lib/pdf/promise-try-polyfill';

/**
 * Renders the first page of a produced PDF as a local thumbnail. The bytes are
 * already in memory, so this never touches the network. A failed render falls
 * back to a file icon rather than showing a broken image.
 */
export function PdfThumbnail({
  data,
  alt,
  width = 160,
  className,
  fallbackClassName,
}: {
  data: Blob | Uint8Array;
  alt: string;
  width?: number;
  className?: string;
  fallbackClassName?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    setFailed(false);

    void (async () => {
      try {
        const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
        const page = await doc.getPage(1);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(1.5, Math.max(0.12, width / base.width));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas unavailable');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;
        const url = canvas.toDataURL('image/jpeg', 0.75);
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
        await doc.loadingTask.destroy();
        if (!cancelled) setSrc(url);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [data, width]);

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} className={className} />
    );
  }

  if (failed) {
    return (
      <span
        className={cx('grid place-items-center bg-mint-50 text-mint-700', fallbackClassName)}
        aria-label={`${alt} unavailable`}
      >
        <FileText className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      className={cx('block animate-pulse bg-gradient-to-b from-line/40 to-line/10', className)}
      aria-label={`Rendering preview of ${alt}`}
    />
  );
}
