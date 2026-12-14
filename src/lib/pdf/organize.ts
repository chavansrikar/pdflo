import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { MAX_TOTAL_PAGES, PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type PageState = {
  /** Zero-based index in the source document. */
  source: number;
  /** Additional rotation in degrees: 0, 90, 180, or 270. */
  rotation: number;
  deleted: boolean;
};

function normalizeRotation(value: number): number {
  const normalized = ((Math.round(value / 90) * 90) % 360 + 360) % 360;
  return normalized;
}

/**
 * Rebuilds a PDF with the provided page order, rotation, and deletions.
 * Deleted pages are excluded. Content is copied without re-rendering.
 */
export async function organizePdf(input: PdfInput, pages: PageState[]): Promise<Uint8Array> {
  const kept = pages.filter((page) => !page.deleted);
  if (!kept.length) {
    throw new RangeError('Keep at least one page before saving.');
  }
  if (kept.length > MAX_TOTAL_PAGES) {
    throw new RangeError(`This tool handles up to ${MAX_TOTAL_PAGES} pages at once.`);
  }

  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  for (const page of kept) {
    if (!Number.isInteger(page.source) || page.source < 0 || page.source >= pageCount) {
      throw new RangeError('One of these pages is outside the source PDF.');
    }
  }

  const { PDFDocument, degrees } = await loadPdfLib();
  const output = await PDFDocument.create();
  const copied = await output.copyPages(
    source,
    kept.map((page) => page.source),
  );

  copied.forEach((page, index) => {
    const delta = normalizeRotation(kept[index]?.rotation ?? 0);
    if (delta !== 0) {
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + delta) % 360));
    }
    output.addPage(page);
  });

  return sealPdf(output, `${safeBaseName(input.name)} — organized`);
}
