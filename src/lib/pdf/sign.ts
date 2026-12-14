import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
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

export type SignaturePlacement =
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'top-left'
  | 'top-center'
  | 'top-right';

export type SignaturePages = 'first' | 'last' | 'all';

export type SignOptions = {
  /** Transparent PNG data URL drawn by the user. */
  imageDataUrl: string;
  pages: SignaturePages;
  placement: SignaturePlacement;
  /** Width as a fraction of the displayed page width (0.1–0.6). */
  widthRatio: number;
  margin: number;
};

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const match = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  if (!match) throw new RangeError('Draw a signature before signing.');
  const binary = atob(match[1]!);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Places a transparent signature image on one or more pages. */
export async function signPdf(input: PdfInput, options: SignOptions): Promise<Uint8Array> {
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');

  const png = await document.embedPng(dataUrlToBytes(options.imageDataUrl));
  const { degrees } = await loadPdfLib();
  const margin = Math.min(160, Math.max(8, Math.round(options.margin)));
  const widthRatio = Math.min(0.6, Math.max(0.08, options.widthRatio));

  let targets = pages;
  if (options.pages === 'first') targets = pages.slice(0, 1);
  if (options.pages === 'last') targets = pages.slice(-1);

  for (const page of targets) {
    // Size and place the signature in displayed space, then convert the
    // rect to user space and rotate the image by the page rotation so it
    // appears upright (sign.ts does its own placement; it does not use
    // stamp.ts).
    const box = visiblePageBox(page);
    const display = displaySize(box);
    const drawWidth = Math.min(display.width * widthRatio, 320);
    const drawHeight = (png.height / png.width) * drawWidth;
    const maxHeight = display.height * 0.3;
    const finalWidth = drawHeight > maxHeight ? (maxHeight * png.width) / png.height : drawWidth;
    const finalHeight = (png.height / png.width) * finalWidth;

    let xDisplay = margin;
    if (options.placement.endsWith('center')) xDisplay = (display.width - finalWidth) / 2;
    if (options.placement.endsWith('right')) xDisplay = display.width - margin - finalWidth;
    xDisplay = clamp(xDisplay, 0, Math.max(0, display.width - finalWidth));

    const yBottomDisplay = clamp(
      options.placement.startsWith('top') ? display.height - margin - finalHeight : margin,
      0,
      Math.max(0, display.height - finalHeight),
    );
    const yTopDisplay = display.height - yBottomDisplay - finalHeight;

    const rect = displayRectToLocal(xDisplay, yTopDisplay, finalWidth, finalHeight, box);
    const anchor = rotatedImageAnchor(rect, box.rotation);

    page.drawImage(png, {
      x: anchor.x,
      y: anchor.y,
      width: finalWidth,
      height: finalHeight,
      rotate: degrees(box.rotation),
    });
  }

  return sealPdf(document, `${safeBaseName(input.name)} — signed`);
}
