import type { PdfInput } from '@/types/pdf';
import { PdfError } from './errors';
import { assertPdfBytes } from './io';
import { canvasToPngBytes, createCanvas, openPdfDocument, renderPdfPage } from './render';

export type CompareOptions = { dpi?: number; threshold?: number };

export type ComparePage = {
  page: number;
  changed: boolean;
  /** Fraction of differing pixels, 0..1. Extra pages report 1. */
  difference: number;
  diffPng?: Uint8Array;
};

export type CompareResult = {
  pagesA: number;
  pagesB: number;
  changedPages: number[];
  diffs: ComparePage[];
  summary: string;
};

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Builds the plain-English summary shown above the page grid. */
export function summarizeComparison(
  pagesA: number,
  pagesB: number,
  changedPages: number[],
): string {
  const shared = Math.min(pagesA, pagesB);
  const changedShared = changedPages.filter((page) => page <= shared).length;
  const parts: string[] = [];

  if (changedShared === 0) {
    parts.push(`No differences found in ${plural(shared, 'shared page')}.`);
  } else {
    parts.push(`${changedShared} of ${shared} shared ${shared === 1 ? 'page' : 'pages'} changed.`);
  }

  if (pagesB > pagesA) {
    const extra = pagesB - pagesA;
    parts.push(`${plural(extra, 'page')} added in the new file.`);
  } else if (pagesA > pagesB) {
    const missing = pagesA - pagesB;
    parts.push(`${plural(missing, 'page')} missing from the new file.`);
  }

  return parts.join(' ');
}

/** A stable pixel signature: red where the pages differ, grey where they match. */
export function buildDiffPixels(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 32,
): { pixels: Uint8ClampedArray; changed: number; total: number } {
  const total = width * height;
  const pixels = new Uint8ClampedArray(total * 4);
  let changed = 0;

  for (let index = 0; index < total; index += 1) {
    const offset = index * 4;
    const delta =
      Math.abs(a[offset]! - b[offset]!) +
      Math.abs(a[offset + 1]! - b[offset + 1]!) +
      Math.abs(a[offset + 2]! - b[offset + 2]!);

    if (delta > threshold) {
      changed += 1;
      pixels[offset] = 220;
      pixels[offset + 1] = 38;
      pixels[offset + 2] = 38;
    } else {
      const grey = 238;
      pixels[offset] = grey;
      pixels[offset + 1] = grey;
      pixels[offset + 2] = grey;
    }
    pixels[offset + 3] = 255;
  }

  return { pixels, changed, total };
}

async function composePage(
  document: Awaited<ReturnType<typeof openPdfDocument>>,
  pageNumber: number,
  width: number,
  height: number,
  dpi: number,
): Promise<{ canvas: HTMLCanvasElement; context: CanvasRenderingContext2D }> {
  const page = await document.getPage(pageNumber);
  const { canvas: pageCanvas } = await renderPdfPage(page, dpi / 72);
  page.cleanup();

  const { canvas, context } = createCanvas(width, height);
  const x = Math.max(0, Math.round((width - pageCanvas.width) / 2));
  const y = Math.max(0, Math.round((height - pageCanvas.height) / 2));
  context.drawImage(pageCanvas, x, y);
  pageCanvas.width = 0;
  pageCanvas.height = 0;
  return { canvas, context };
}

/**
 * Renders both documents at the same DPI and compares shared pages pixel by
 * pixel. Pages are centered on a common canvas so different page sizes still
 * compare fairly. Browser-only: pdf.js needs a canvas.
 */
export async function comparePdfs(
  a: PdfInput,
  b: PdfInput,
  options: CompareOptions = {},
): Promise<CompareResult> {
  if (!a?.data?.length || !b?.data?.length) {
    throw new PdfError('Choose both PDFs to compare.', 'empty');
  }
  assertPdfBytes(a.data, a.name || 'The first PDF');
  assertPdfBytes(b.data, b.name || 'The second PDF');

  const dpi = Math.min(200, Math.max(90, Math.round(options.dpi ?? 120)));
  const threshold = Math.min(1, Math.max(0, options.threshold ?? 0.005));
  const documentA = await openPdfDocument(a.data);
  const documentB = await openPdfDocument(b.data);

  try {
    const pagesA = documentA.numPages;
    const pagesB = documentB.numPages;
    if (!pagesA || !pagesB) throw new PdfError('Both PDFs need at least one page.', 'empty');

    const shared = Math.min(pagesA, pagesB);
    const diffs: ComparePage[] = [];
    const changedPages: number[] = [];

    for (let pageNumber = 1; pageNumber <= shared; pageNumber += 1) {
      const pageA = await documentA.getPage(pageNumber);
      const pageB = await documentB.getPage(pageNumber);
      const baseA = pageA.getViewport({ scale: 1 });
      const baseB = pageB.getViewport({ scale: 1 });
      pageA.cleanup();
      pageB.cleanup();

      const scale = dpi / 72;
      const width = Math.max(1, Math.ceil(Math.max(baseA.width, baseB.width) * scale));
      const height = Math.max(1, Math.ceil(Math.max(baseA.height, baseB.height) * scale));

      const composedA = await composePage(documentA, pageNumber, width, height, dpi);
      const pixelsA = composedA.context.getImageData(0, 0, width, height).data;
      composedA.canvas.width = 0;
      composedA.canvas.height = 0;

      const composedB = await composePage(documentB, pageNumber, width, height, dpi);
      const pixelsB = composedB.context.getImageData(0, 0, width, height).data;
      composedB.canvas.width = 0;
      composedB.canvas.height = 0;

      const diff = buildDiffPixels(pixelsA, pixelsB, width, height);
      const difference = diff.total > 0 ? diff.changed / diff.total : 0;
      const changed = difference > threshold;
      let diffPng: Uint8Array | undefined;

      if (changed) {
        const { canvas, context } = createCanvas(width, height);
        context.putImageData(new ImageData(new Uint8ClampedArray(diff.pixels), width, height), 0, 0);
        diffPng = await canvasToPngBytes(canvas);
        canvas.width = 0;
        canvas.height = 0;
        changedPages.push(pageNumber);
      }

      diffs.push({ page: pageNumber, changed, difference, ...(diffPng ? { diffPng } : {}) });
    }

    if (pagesB > pagesA) {
      for (let pageNumber = pagesA + 1; pageNumber <= pagesB; pageNumber += 1) {
        changedPages.push(pageNumber);
        diffs.push({ page: pageNumber, changed: true, difference: 1 });
      }
    } else if (pagesA > pagesB) {
      for (let pageNumber = pagesB + 1; pageNumber <= pagesA; pageNumber += 1) {
        changedPages.push(pageNumber);
        diffs.push({ page: pageNumber, changed: true, difference: 1 });
      }
    }

    return {
      pagesA,
      pagesB,
      changedPages,
      diffs,
      summary: summarizeComparison(pagesA, pagesB, changedPages),
    };
  } finally {
    await Promise.all([
      documentA.loadingTask.destroy().catch(() => undefined),
      documentB.loadingTask.destroy().catch(() => undefined),
    ]);
  }
}
