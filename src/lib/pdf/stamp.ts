import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import type { DecodedImage } from './image-client';
import { loadPdf, sealPdf } from './io';
import { loadPdfLib } from './pdf-lib-lazy';
import { PdfError } from './errors';
import { visiblePageBox, type PagePlacementBox } from './annotate';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Width/height as displayed (copied pattern from annotate.ts). */
function displaySize(box: PagePlacementBox): { width: number; height: number } {
  return box.rotation % 180 === 0
    ? { width: box.width, height: box.height }
    : { width: box.height, height: box.width };
}

/**
 * Maps a top-left display point into page user space relative to the crop
 * box, undoing `/Rotate` and the CropBox offset (annotate.ts pattern).
 */
function displayPointToLocal(
  xDisplay: number,
  yDisplay: number,
  box: PagePlacementBox,
): { x: number; y: number } {
  const display = displaySize(box);
  const left = clamp(xDisplay, 0, display.width);
  const bottom = clamp(display.height - yDisplay, 0, display.height);
  switch (box.rotation) {
    case 90:
      return { x: box.width - bottom, y: left };
    case 180:
      return { x: box.width - left, y: box.height - bottom };
    case 270:
      return { x: bottom, y: box.height - left };
    default:
      return { x: left, y: bottom };
  }
}

/** Display rect (top-left origin) converted to an absolute user-space rect. */
function displayRectToLocal(
  xDisplay: number,
  yDisplay: number,
  widthDisplay: number,
  heightDisplay: number,
  box: PagePlacementBox,
): { x: number; y: number; width: number; height: number } {
  const first = displayPointToLocal(xDisplay, yDisplay, box);
  const second = displayPointToLocal(xDisplay + widthDisplay, yDisplay + heightDisplay, box);
  return {
    x: box.x + Math.min(first.x, second.x),
    y: box.y + Math.min(first.y, second.y),
    width: Math.abs(second.x - first.x),
    height: Math.abs(second.y - first.y),
  };
}

/**
 * Anchor pdf-lib needs for a rotated image (translate → rotate → scale,
 * as in placement.ts): the anchor is the corner the rotated image grows
 * from, so it shifts to a different corner of the user-space rect at
 * 90/180/270 degrees.
 */
function rotatedImageAnchor(
  rect: { x: number; y: number; width: number; height: number },
  rotation: PagePlacementBox['rotation'],
): { x: number; y: number } {
  switch (rotation) {
    case 90:
      return { x: rect.x + rect.width, y: rect.y };
    case 180:
      return { x: rect.x + rect.width, y: rect.y + rect.height };
    case 270:
      return { x: rect.x, y: rect.y + rect.height };
    default:
      return { x: rect.x, y: rect.y };
  }
}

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
  /** Width as a fraction of the displayed page width, 0.05–0.9. */
  widthRatio: number;
  /** 0.05–1. */
  opacity: number;
  /** Distance from the displayed page edge in points, used for corner presets. */
  margin: number;
  /** Points from the displayed bottom-left corner, used only for custom placement. */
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

  const { degrees } = await loadPdfLib();

  for (const page of selected) {
    // Size and place the stamp in displayed space (custom x/y are from the
    // displayed bottom-left corner, as labelled in the UI), then convert
    // the rect to user space and rotate the image by the page rotation so
    // it appears upright on rotated pages.
    const box = visiblePageBox(page);
    const display = displaySize(box);
    let drawWidth = Math.min(display.width * widthRatio, 800);
    let drawHeight = (embedded.height / embedded.width) * drawWidth;
    const maxHeight = display.height * 0.8;
    if (drawHeight > maxHeight) {
      drawHeight = maxHeight;
      drawWidth = (embedded.width / embedded.height) * drawHeight;
    }

    let xDisplay = margin;
    let yBottomDisplay = margin;
    if (options.placement === 'custom') {
      xDisplay = clamp(Number(options.x) || 0, 0, Math.max(0, display.width - drawWidth));
      yBottomDisplay = clamp(Number(options.y) || 0, 0, Math.max(0, display.height - drawHeight));
    } else {
      if (options.placement.endsWith('center')) xDisplay = (display.width - drawWidth) / 2;
      if (options.placement.endsWith('right')) xDisplay = display.width - margin - drawWidth;
      yBottomDisplay = options.placement.startsWith('top')
        ? display.height - margin - drawHeight
        : margin;
      xDisplay = clamp(xDisplay, 0, Math.max(0, display.width - drawWidth));
      yBottomDisplay = clamp(yBottomDisplay, 0, Math.max(0, display.height - drawHeight));
    }
    const yTopDisplay = display.height - yBottomDisplay - drawHeight;

    const rect = displayRectToLocal(xDisplay, yTopDisplay, drawWidth, drawHeight, box);
    const anchor = rotatedImageAnchor(rect, box.rotation);

    page.drawImage(embedded, {
      x: anchor.x,
      y: anchor.y,
      width: drawWidth,
      height: drawHeight,
      opacity,
      rotate: degrees(box.rotation),
    });
  }

  return sealPdf(document, `${safeBaseName(input.name)} — stamped`);
}
