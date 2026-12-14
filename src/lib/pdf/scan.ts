import type { Degrees, PDFImage, PDFPage } from 'pdf-lib';
import { safeBaseName } from '@/lib/format';
import { loadPdfLib } from './pdf-lib-lazy';
import { PdfError } from './errors';
import { sealPdf } from './io';
import { createCanvas } from './render';

export type ScanImage = {
  name: string;
  data: Uint8Array;
  mime: 'image/jpeg' | 'image/png';
  rotation?: 0 | 90 | 180 | 270;
};

export type ScanOptions = { pageSize?: 'fit' | 'a4' | 'letter'; margin?: number };

const A4: readonly [number, number] = [595.28, 841.89];
const LETTER: readonly [number, number] = [612, 792];
const MAX_IMAGES = 30;
const MAX_PAGE_POINTS = 14_400;

function assertSignature(image: ScanImage): void {
  const data = image.data;
  const jpeg = data[0] === 0xff && data[1] === 0xd8;
  const png =
    data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47;
  if ((image.mime === 'image/jpeg' && !jpeg) || (image.mime === 'image/png' && !png)) {
    throw new PdfError(
      `“${image.name}” is not a valid ${image.mime === 'image/png' ? 'PNG' : 'JPEG'} image. Try re-exporting it from Photos.`,
      'invalid',
    );
  }
}

function rotationOf(image: ScanImage): 0 | 90 | 180 | 270 {
  const rotation = image.rotation ?? 0;
  if (rotation !== 0 && rotation !== 90 && rotation !== 180 && rotation !== 270) {
    throw new RangeError('Image rotation must be 0, 90, 180, or 270 degrees.');
  }
  return rotation;
}

/** Offsets for a rotated image so its bounding box is centered on cx, cy. */
export function rotatedAnchor(
  rotation: 0 | 90 | 180 | 270,
  width: number,
  height: number,
  cx: number,
  cy: number,
): { x: number; y: number; angle: number } {
  const angle = -rotation;
  const radians = (angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const xs = [0, width * cos, -height * sin, width * cos - height * sin];
  const ys = [0, width * sin, height * cos, width * sin + height * cos];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    x: cx - (minX + maxX) / 2,
    y: cy - (minY + maxY) / 2,
    angle,
  };
}

function drawImage(page: PDFPage, image: PDFImage, degrees: (angle: number) => Degrees, rotation: 0 | 90 | 180 | 270, cx: number, cy: number, width: number, height: number): void {
  const anchor = rotatedAnchor(rotation, width, height, cx, cy);
  page.drawImage(image, {
    x: anchor.x,
    y: anchor.y,
    width,
    height,
    rotate: degrees(anchor.angle),
  });
}

/**
 * Builds a scan-style PDF from photos. Rotations are applied to the displayed
 * image, and each page can match the photo or a standard paper size.
 */
export async function buildScanPdf(images: ScanImage[], options: ScanOptions = {}): Promise<Uint8Array> {
  if (!Array.isArray(images) || images.length === 0) {
    throw new PdfError('Add at least one photo or capture to build a scan.', 'empty');
  }
  if (images.length > MAX_IMAGES) {
    throw new RangeError(`Build one PDF from ${MAX_IMAGES} images or fewer.`);
  }

  const pageSize = options.pageSize ?? 'fit';
  const margin = Math.min(72, Math.max(0, Math.round(options.margin ?? 24)));
  const { PDFDocument, degrees } = await loadPdfLib();
  const document = await PDFDocument.create();

  for (const image of images) {
    assertSignature(image);
    const rotation = rotationOf(image);
    let embedded: PDFImage;
    try {
      embedded = image.mime === 'image/png' ? await document.embedPng(image.data) : await document.embedJpg(image.data);
    } catch {
      throw new PdfError(`“${image.name}” could not be embedded. It may be damaged.`, 'invalid');
    }

    const turned = rotation === 90 || rotation === 270;
    const displayWidth = turned ? embedded.height : embedded.width;
    const displayHeight = turned ? embedded.width : embedded.height;

    if (pageSize === 'fit') {
      const pageWidth = Math.min(MAX_PAGE_POINTS, displayWidth * 0.75 + margin * 2);
      const pageHeight = Math.min(MAX_PAGE_POINTS, displayHeight * 0.75 + margin * 2);
      const page = document.addPage([pageWidth, pageHeight]);
      const availableWidth = Math.max(1, pageWidth - margin * 2);
      const availableHeight = Math.max(1, pageHeight - margin * 2);
      const scale = Math.min(
        availableWidth / displayWidth,
        availableHeight / displayHeight,
      );
      drawImage(
        page,
        embedded,
        degrees,
        rotation,
        pageWidth / 2,
        pageHeight / 2,
        embedded.width * scale,
        embedded.height * scale,
      );
      continue;
    }

    const [portraitWidth, portraitHeight] = pageSize === 'a4' ? A4 : LETTER;
    const landscape = displayWidth > displayHeight;
    const pageWidth = landscape ? portraitHeight : portraitWidth;
    const pageHeight = landscape ? portraitWidth : portraitHeight;
    const page = document.addPage([pageWidth, pageHeight]);
    const availableWidth = Math.max(1, pageWidth - margin * 2);
    const availableHeight = Math.max(1, pageHeight - margin * 2);
    const scale = Math.min(availableWidth / displayWidth, availableHeight / displayHeight);
    drawImage(
      page,
      embedded,
      degrees,
      rotation,
      pageWidth / 2,
      pageHeight / 2,
      embedded.width * scale,
      embedded.height * scale,
    );
  }

  return sealPdf(document, `${safeBaseName(images[0]!.name)} — scanned`);
}

const ENHANCE_FILTER = 'grayscale(1) contrast(1.25) brightness(1.05)';

/**
 * Feature-detects `ctx.filter` support by setting the filter and reading it
 * back (browsers without support ignore the assignment). Always resets the
 * filter to `'none'` before returning, whichever way the probe went.
 */
function canvasFilterSupported(context: CanvasRenderingContext2D, filter: string): boolean {
  try {
    context.filter = filter;
    const supported = context.filter.replace(/\s+/g, ' ') === filter;
    context.filter = 'none';
    return supported;
  } catch {
    try {
      context.filter = 'none';
    } catch {
      // Nothing else to reset if even clearing the filter fails.
    }
    return false;
  }
}

/**
 * Cleans a phone photo for reading: white background, greyscale, and a mild
 * contrast boost, encoded as JPEG. Browser-only because it needs a canvas.
 */
export async function enhanceImage(
  data: Uint8Array,
  mime: 'image/jpeg' | 'image/png',
): Promise<Uint8Array> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new PdfError('Image cleanup is only available in the browser.', 'unsupported');
  }

  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const url = URL.createObjectURL(new Blob([copy], { type: mime }));

  try {
    const image = new Image();
    image.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new PdfError('This image could not be read. Try a JPG or PNG exported from your photos app.', 'invalid'));
      image.src = url;
    });

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new PdfError('This image has no visible pixels.', 'invalid');
    }

    // Cap the working canvas: a 48 MP phone photo would otherwise allocate a
    // ~192 MB pixel buffer and can exceed mobile canvas limits.
    const maxEdge = 3200;
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    const scale = longest > maxEdge ? maxEdge / longest : 1;
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));

    const { canvas, context } = createCanvas(width, height);

    // Prefer the accelerated canvas-filter path; fall back to the per-pixel
    // loop (greyscale + 1.25 contrast around mid-grey) where unsupported.
    if (canvasFilterSupported(context, ENHANCE_FILTER)) {
      context.filter = ENHANCE_FILTER;
      context.drawImage(image, 0, 0, width, height);
      context.filter = 'none';
    } else {
      context.drawImage(image, 0, 0, width, height);
      const frame = context.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = frame.data;

      for (let index = 0; index < pixels.length; index += 4) {
        const grey = 0.299 * pixels[index]! + 0.587 * pixels[index + 1]! + 0.114 * pixels[index + 2]!;
        const boosted = Math.min(255, Math.max(0, ((grey / 255 - 0.5) * 1.25 + 0.5) * 255));
        pixels[index] = boosted;
        pixels[index + 1] = boosted;
        pixels[index + 2] = boosted;
        pixels[index + 3] = 255;
      }
      context.putImageData(frame, 0, 0);
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) throw new PdfError('The cleaned image could not be encoded.', 'internal');
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}
