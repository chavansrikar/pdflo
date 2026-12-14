import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { MAX_TOTAL_PAGES, PdfError } from './errors';
import { loadPdf, sealPdf } from './io';
import { deletePdfPages } from './transform';
import './promise-try-polyfill';

/**
 * Rebuilds a PDF with its pages in reverse order. Pages are copied, not
 * re-rendered, so text, vectors, and image quality are preserved.
 */
export async function reversePdfPages(input: PdfInput): Promise<Uint8Array> {
  const { PDFDocument } = await loadPdfLib();
  const source = await loadPdf(input.data);
  const indices = source.getPageIndices();
  if (!indices.length) throw new PdfError('This PDF has no pages.', 'empty');
  if (indices.length > MAX_TOTAL_PAGES) {
    throw new RangeError(`This tool handles up to ${MAX_TOTAL_PAGES} pages at once.`);
  }

  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, [...indices].reverse());
  for (const page of copied) output.addPage(page);
  return sealPdf(output, `${safeBaseName(input.name)} — reversed`);
}

/**
 * Alternates pages from two PDFs: A1, B1, A2, B2 … until both run out. Useful
 * for merging scanned spreads, invoices with their receipts, or two versions
 * of a form without manually rebuilding the order.
 */
export async function interleavePdfs(first: PdfInput, second: PdfInput): Promise<Uint8Array> {
  const { PDFDocument } = await loadPdfLib();
  const a = await loadPdf(first.data);
  const b = await loadPdf(second.data);
  const aPages = a.getPageIndices();
  const bPages = b.getPageIndices();
  if (!aPages.length || !bPages.length) {
    throw new PdfError('Both PDFs need at least one page.', 'empty');
  }
  if (aPages.length + bPages.length > MAX_TOTAL_PAGES) {
    throw new RangeError(
      `These files would exceed ${MAX_TOTAL_PAGES} pages. Use smaller files for interleaving.`,
    );
  }

  const output = await PDFDocument.create();
  // Copy each source once, in bulk. Copying a single page at a time flushes
  // the copied objects on every call, which is quadratic on interleave-heavy
  // files; a bulk copy followed by `addPage` in interleaved order is O(n).
  const copiedA = await output.copyPages(a, aPages);
  const copiedB = await output.copyPages(b, bPages);
  for (let index = 0; index < Math.max(copiedA.length, copiedB.length); index += 1) {
    if (copiedA[index]) output.addPage(copiedA[index]!);
    if (copiedB[index]) output.addPage(copiedB[index]!);
  }

  return sealPdf(output, 'Interleaved document');
}

export type BlankPageScanResult = {
  /** Zero-based indices of pages detected as blank. */
  blankPages: number[];
  /** Zero-based indices of pages that could not be rendered/checked. */
  failedPages: number[];
};

/**
 * Detects visually blank pages by rasterising each page at a small scale and
 * looking for any pixel that is not near-white (threshold 245/255 per channel).
 * This catches blank scans and exported slides that contain no text layer,
 * which a text-only check misses.
 *
 * A failure on one page (e.g. a corrupt page) no longer aborts the whole scan:
 * that page is reported in `failedPages` so callers must not claim every
 * remaining page was checked. Only failures to open the document at all throw.
 */
export async function findBlankPages(
  data: Uint8Array,
  onProgress?: (done: number, total: number) => void,
): Promise<BlankPageScanResult> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data), verbosity: 0 }).promise;
  const blankPages: number[] = [];
  const failedPages: number[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      let page: Awaited<ReturnType<typeof doc.getPage>> | null = null;
      try {
        page = await doc.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 0.35 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(8, Math.floor(viewport.width));
        canvas.height = Math.max(8, Math.floor(viewport.height));
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error('Canvas is unavailable in this browser.');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;

        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let hasInk = false;
        for (let index = 0; index < pixels.length; index += 4) {
          if (pixels[index]! < 245 || pixels[index + 1]! < 245 || pixels[index + 2]! < 245) {
            hasInk = true;
            break;
          }
        }
        if (!hasInk) blankPages.push(pageNumber - 1);
      } catch {
        failedPages.push(pageNumber - 1);
      } finally {
        page?.cleanup();
        onProgress?.(pageNumber, doc.numPages);
      }
    }
  } finally {
    await doc.loadingTask.destroy();
  }

  return { blankPages, failedPages };
}

/** Removes pages detected as blank and rebuilds the PDF. */
export async function removeBlankPages(input: PdfInput, blanks: number[]): Promise<Uint8Array> {
  if (!blanks.length) return new Uint8Array(input.data);
  return deletePdfPages(input, blanks);
}
