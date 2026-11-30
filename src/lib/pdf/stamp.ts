import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import type { DecodedImage } from './image-client';
import { loadPdf, sealPdf } from './io';
import { PdfError } from './errors';

export type StampPlacement =
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'custom';

export type StampOptions = {
  /** Decoded PNG/JPEG bytes. WebP is converted to JPEG before this call. */
  image: DecodedImage;
  /** Zero-based page indices. Empty means every page. */
  pages: number[];
  placement: StampPlacement;
  /** Width as a fraction of the page width, 0.05–0.9. */
  widthRatio: number;
  /** 0.05–1. */
  opacity: number;
  /** Distance from the page edge in points, used for corner presets. */
  margin: number;
  /** Points from the bottom-left corner, used only for the custom placement. */
  x?: number;
  y?: number;
};

/**
 * Draws a user-supplied image on top of selected PDF pages. This is a visual
 * stamp, not a certified or cryptographic signature.
 */
export async function addImageToPdf(input: PdfInput, options: StampOptions): Promise<Uint8Array> {
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');

  const { image } = options;
  let embedded;
  try {
    embedded =
      image.mime === 'image/png'
        ? await document.embedPng(image.data)
        : await document.embedJpg(image.data);
  } catch {
    throw new PdfError('The image could not be embedded. Try a JPG or PNG copy.', 'invalid');
  }
  if (!embedded.width || !embedded.height) {
    throw new PdfError('The image has no pixels to stamp.', 'invalid');
  }

  const widthRatio = Math.min(0.9, Math.max(0.05, options.widthRatio));
  const opacity = Math.min(1, Math.max(0.05, options.opacity));
  const margin = Math.min(200, Math.max(0, options.margin));

  const selected = options.pages.length
    ? pages.filter((_, index) => options.pages.includes(index))
    : pages;
  if (!selected.length) throw new RangeError('Choose at least one page to stamp.');
  if (embedded.width * embedded.height > 100_000_000) {
    throw new PdfError('This image has too many pixels to embed safely. Resize it first.', 'too-large');
  }

  for (const page of selected) {
    const { width, height } = page.getSize();
    let drawWidth = Math.min(width * widthRatio, 800);
    let drawHeight = (embedded.height / embedded.width) * drawWidth;
    const maxHeight = height * 0.8;
    if (drawHeight > maxHeight) {
      drawHeight = maxHeight;
      drawWidth = (embedded.width / embedded.height) * drawHeight;
    }

    let x = margin;
    let y = margin;
    if (options.placement === 'custom') {
      x = Math.max(0, Math.min(width - drawWidth, Number(options.x) || 0));
      y = Math.max(0, Math.min(height - drawHeight, Number(options.y) || 0));
    } else {
      if (options.placement.endsWith('center')) x = (width - drawWidth) / 2;
      if (options.placement.endsWith('right')) x = width - margin - drawWidth;
      y = options.placement.startsWith('top') ? height - margin - drawHeight : margin;
      x = Math.max(0, Math.min(width - drawWidth, x));
      y = Math.max(0, Math.min(height - drawHeight, y));
    }

    page.drawImage(embedded, { x, y, width: drawWidth, height: drawHeight, opacity });
  }

  return sealPdf(document, `${safeBaseName(input.name)} — stamped`);
}
