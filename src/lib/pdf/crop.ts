import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type CropMargins = { top: number; right: number; bottom: number; left: number }; // points
export type CropOptions = { margins: CropMargins; pages?: number[] };

/** A cropped page must keep at least this many points on each side (25.4 mm). */
const MIN_PAGE_SIDE = 72;

function validateMargins(margins: CropMargins): void {
  for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
    const value = margins[edge];
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError('Crop margins must be zero or more.');
    }
  }
}

function resolvePageIndices(pages: number[] | undefined, pageCount: number): number[] {
  if (pages === undefined) {
    return Array.from({ length: pageCount }, (_, index) => index);
  }
  if (!pages.length) {
    throw new RangeError('Choose at least one page to crop.');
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
 * Shrinks the selected pages by the given margins, in points. The new
 * rectangle becomes the page's media, crop, bleed, and trim box. Content
 * outside the new box is clipped by readers; it is not deleted from the file.
 *
 * PDF boxes use a bottom-left origin, so the left margin moves the origin
 * right and the bottom margin moves it up. Top and right margins reduce the
 * width and height instead.
 */
export async function cropPdf(input: PdfInput, options: CropOptions): Promise<Uint8Array> {
  validateMargins(options.margins);

  const document = await loadPdf(input.data);
  const pageCount = document.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  const indices = resolvePageIndices(options.pages, pageCount);
  const pages = document.getPages();
  const { top, right, bottom, left } = options.margins;

  for (const index of indices) {
    const page = pages[index]!;
    const media = page.getMediaBox();

    if (
      !Number.isFinite(media.width) ||
      !Number.isFinite(media.height) ||
      media.width <= 0 ||
      media.height <= 0
    ) {
      throw new PdfError(`Page ${index + 1} has an invalid page size, so it cannot be cropped.`, 'invalid');
    }

    const width = media.width - left - right;
    const height = media.height - top - bottom;

    if (width < MIN_PAGE_SIDE || height < MIN_PAGE_SIDE) {
      throw new RangeError(
        `Page ${index + 1} is too small for these margins. Keep at least 72 × 72 points (25.4 × 25.4 mm) of page on every cropped page.`,
      );
    }

    const x = media.x + left;
    const y = media.y + bottom;

    page.setMediaBox(x, y, width, height);
    page.setCropBox(x, y, width, height);
    page.setBleedBox(x, y, width, height);
    page.setTrimBox(x, y, width, height);
  }

  return sealPdf(document, `${safeBaseName(input.name)} — cropped`);
}
