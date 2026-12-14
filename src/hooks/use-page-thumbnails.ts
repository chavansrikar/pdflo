'use client';

import { useEffect, useState } from 'react';
import type { PdfInput } from '@/types/pdf';
import '../lib/pdf/promise-try-polyfill';

type ThumbnailState = {
  thumbs: string[];
  loading: boolean;
  renderedCount: number;
  totalPages: number;
  error: string | null;
};

/**
 * Renders small page previews locally with pdf.js. Thumbnails are data URLs,
 * never uploaded, and capped so a 500-page scan does not freeze the tab.
 */
export function usePageThumbnails(
  input: PdfInput | null,
  options: { maxPages?: number; width?: number } = {},
): ThumbnailState {
  const maxPages = options.maxPages ?? 150;
  const targetWidth = options.width ?? 150;
  const [state, setState] = useState<ThumbnailState>({
    thumbs: [],
    loading: false,
    renderedCount: 0,
    totalPages: 0,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    if (!input) {
      setState({ thumbs: [], loading: false, renderedCount: 0, totalPages: 0, error: null });
      return;
    }

    setState({ thumbs: [], loading: true, renderedCount: 0, totalPages: 0, error: null });

    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const doc = await pdfjs.getDocument({ data: new Uint8Array(input.data), verbosity: 0 }).promise;
        const totalPages = doc.numPages;
        const limit = Math.min(totalPages, maxPages);
        if (cancelled) {
          await doc.loadingTask.destroy();
          return;
        }
        setState((current) => ({ ...current, totalPages }));

        const thumbs: string[] = [];
        for (let pageNumber = 1; pageNumber <= limit; pageNumber += 1) {
          if (cancelled) break;
          const page = await doc.getPage(pageNumber);
          const base = page.getViewport({ scale: 1 });
          const scale = Math.min(1.5, Math.max(0.12, targetWidth / base.width));
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const context = canvas.getContext('2d');
          if (!context) break;
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;
          thumbs.push(canvas.toDataURL('image/jpeg', 0.72));
          canvas.width = 0;
          canvas.height = 0;
          page.cleanup();

          setState({
            thumbs: [...thumbs],
            loading: pageNumber < limit,
            renderedCount: pageNumber,
            totalPages,
            error: null,
          });

          // Yield to the browser between pages so reordering stays responsive
          // while a long document is still rendering.
          if (pageNumber < limit) {
            await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
          }
        }
        await doc.loadingTask.destroy();
        if (!cancelled) {
          setState((current) => ({ ...current, loading: false, renderedCount: thumbs.length }));
        }
      } catch {
        if (!cancelled) {
          setState((current) => ({
            ...current,
            loading: false,
            error: 'Page previews could not be rendered in this browser. You can still reorder by page number.',
          }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [input, maxPages, targetWidth]);

  return state;
}
