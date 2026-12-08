import { PDFDocument } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

function toPageIndices(pages: number[], pageCount: number, emptyMessage: string): number[] {
  if (!pages.length) {
    throw new RangeError(emptyMessage);
  }

  const indices: number[] = [];
  const seen = new Set<number>();

  for (const page of pages) {
    if (!Number.isInteger(page)) {
      throw new RangeError('Page numbers must be whole numbers.');
    }
    if (page < 1 || page > pageCount) {
      throw new RangeError(`Page ${page} is outside this ${pageCount}-page PDF.`);
    }
    const index = page - 1;
    if (!seen.has(index)) {
      seen.add(index);
      indices.push(index);
    }
  }

  return indices;
}

/**
 * Copies the requested pages into a new PDF in the caller's order. Repeated
 * page numbers are included once. Pages are copied, not re-rendered.
 */
export async function extractPages(input: PdfInput, pages: number[]): Promise<Uint8Array> {
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  const indices = toPageIndices(pages, pageCount, 'Choose at least one page to extract.');
  if (!indices.length) throw new PdfError('No pages were selected to extract.', 'empty');

  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, indices);
  for (const page of copied) {
    output.addPage(page);
  }

  return sealPdf(output, `${safeBaseName(input.name)} — extracted pages`);
}

/**
 * Removes the requested pages and keeps the remaining pages in their original
 * order. At least one page must remain.
 */
export async function deletePages(input: PdfInput, pages: number[]): Promise<Uint8Array> {
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  const removed = new Set(
    toPageIndices(pages, pageCount, 'Choose at least one page to delete.'),
  );
  const keep = source.getPageIndices().filter((index) => !removed.has(index));

  if (!keep.length) {
    throw new RangeError('Keep at least one page. You cannot delete every page.');
  }

  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, keep);
  for (const page of copied) {
    output.addPage(page);
  }

  return sealPdf(output, `${safeBaseName(input.name)} — pages removed`);
}
