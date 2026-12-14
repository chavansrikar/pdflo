import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { MAX_TOTAL_PAGES, PdfError } from './errors';
import { loadPdf } from './io';
import { copyPdfMetadata } from './metadata';
import { placePageInBox, type PlacementBox } from './placement';

export const PAGE_SIZE_PRESETS = ['a4', 'letter', 'legal', 'a3', 'a5'] as const;
export type PageSizePreset = (typeof PAGE_SIZE_PRESETS)[number] | 'source';
export type PageOrientation = 'portrait' | 'landscape' | 'match';
export type PageScaleMode = 'fit' | 'stretch';

export type PageSizeOptions = {
  size: PageSizePreset;
  orientation: PageOrientation;
  /** Margin in PDF points on every side of the target page. */
  margin: number;
  scale: PageScaleMode;
};

const SIZES: Record<(typeof PAGE_SIZE_PRESETS)[number], { width: number; height: number }> = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
  legal: { width: 612, height: 1008 },
  a3: { width: 841.89, height: 1190.55 },
  a5: { width: 419.53, height: 595.28 },
};

/**
 * Resolves the target page dimensions. Presets use their natural portrait
 * size; `match` follows the first source page's orientation. For the `source`
 * preset, the dimensions are the first page's CropBox, optionally rotated.
 */
export function resolvePageSize(
  options: Pick<PageSizeOptions, 'size' | 'orientation'>,
  sourceWidth: number,
  sourceHeight: number,
): { width: number; height: number } {
  const base =
    options.size === 'source'
      ? { width: sourceWidth, height: sourceHeight }
      : SIZES[options.size];
  const long = Math.max(base.width, base.height);
  const short = Math.min(base.width, base.height);
  const landscape =
    options.orientation === 'landscape' ||
    (options.orientation === 'match' && sourceWidth > sourceHeight);
  return landscape ? { width: long, height: short } : { width: short, height: long };
}

/** The drawable area after margins, clamped so at least 1 pt remains. */
export function contentBox(width: number, height: number, margin: number): PlacementBox {
  const limit = Math.min(width, height) / 2 - 1;
  const safe = Math.max(0, Math.min(margin, limit));
  return {
    x: safe,
    y: safe,
    width: Math.max(1, width - safe * 2),
    height: Math.max(1, height - safe * 2),
  };
}

/**
 * Rebuilds every page at a consistent target size. Page content is embedded
 * as vector PDF content, not rasterized, so text stays sharp. Source metadata
 * is preserved because changing a page size is a layout operation, not an
 * export from a new app.
 */
export async function resizePdf(input: PdfInput, options: PageSizeOptions): Promise<Uint8Array> {
  const { PDFDocument, degrees } = await loadPdfLib();
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');
  if (pageCount > MAX_TOTAL_PAGES) {
    throw new RangeError(`This tool handles up to ${MAX_TOTAL_PAGES} pages at once.`);
  }

  const firstCrop = source.getPage(0).getCropBox();
  const target = resolvePageSize(options, firstCrop.width, firstCrop.height);
  const box = contentBox(target.width, target.height, options.margin);

  const output = await PDFDocument.create();

  for (let index = 0; index < pageCount; index += 1) {
    const sourcePage = source.getPage(index);
    const outputPage = output.addPage([target.width, target.height]);
    // A blank page has no content stream to embed. Keep the page in the output
    // rather than failing the whole document.
    if (!sourcePage.node.Contents()) continue;

    const crop = sourcePage.getCropBox();
    const embedded = await output.embedPage(sourcePage, {
      left: crop.x,
      bottom: crop.y,
      right: crop.x + crop.width,
      top: crop.y + crop.height,
    });
    const placement = placePageInBox({
      box,
      sourceWidth: crop.width,
      sourceHeight: crop.height,
      rotation: sourcePage.getRotation().angle,
      mode: options.scale,
    });
    outputPage.drawPage(embedded, {
      x: placement.x,
      y: placement.y,
      width: placement.width,
      height: placement.height,
      rotate: degrees(placement.rotation),
    });
  }

  copyPdfMetadata(source, output);
  return output.save({ useObjectStreams: true });
}
