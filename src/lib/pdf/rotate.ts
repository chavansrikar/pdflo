import { degrees } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type RotateOptions = { angle: 90 | 180 | 270; pages?: number[] }; // 1-based; omit = all

function resolvePageIndices(pages: number[] | undefined, pageCount: number): number[] {
  if (pages === undefined) {
    return Array.from({ length: pageCount }, (_, index) => index);
  }
  if (!pages.length) {
    throw new RangeError('Choose at least one page to rotate.');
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
 * Adds a clockwise rotation to the selected pages, on top of any rotation they
 * already carry. Page content is copied by the existing document, not
 * re-rendered, so text and images keep their quality.
 */
export async function rotatePdf(input: PdfInput, options: RotateOptions): Promise<Uint8Array> {
  if (options.angle !== 90 && options.angle !== 180 && options.angle !== 270) {
    throw new RangeError('Choose a rotation of 90, 180, or 270 degrees.');
  }

  const document = await loadPdf(input.data);
  const pageCount = document.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  const indices = resolvePageIndices(options.pages, pageCount);
  const pages = document.getPages();

  for (const index of indices) {
    const page = pages[index]!;
    const current = page.getRotation().angle;
    const next = (((current + options.angle) % 360) + 360) % 360;
    page.setRotation(degrees(next));
  }

  return sealPdf(document, `${safeBaseName(input.name)} — rotated`);
}
