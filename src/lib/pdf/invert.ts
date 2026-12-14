import type { PdfInput, ProgressCallback } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { yieldToBrowser } from './progress';
import {
  canvasToJpegBytes,
  createCanvas,
  openPdfDocument,
  renderPdfPage,
} from './render';

/**
 * Caps mirrored from `grayscalePdf` in `./render` (which shares the
 * compression caps): invert at most 250 pages, never render wider/taller
 * than 4200 px or more than 24 megapixels per page, and clamp the render
 * scale to 150 DPI.
 */
export const INVERT_MAX_PAGES = 250;
export const INVERT_MAX_DIMENSION_PX = 4200;
export const INVERT_MAX_PIXELS = 24_000_000;
export const INVERT_DPI = 150;
export const INVERT_JPEG_QUALITY = 0.8;

/**
 * Inverts RGBA pixels in place (`255 - channel`), preserving alpha.
 *
 * This is the per-pixel fallback loop used when the canvas `invert(1)`
 * filter path is unavailable. It mutates and returns the same buffer so
 * callers can pass `ImageData.data` straight through. Lengths that are not
 * a whole number of RGBA pixels stop at the last complete pixel.
 */
export function invertPixels(data: Uint8ClampedArray): Uint8ClampedArray {
  for (let index = 0; index + 2 < data.length; index += 4) {
    data[index] = 255 - data[index]!;
    data[index + 1] = 255 - data[index + 1]!;
    data[index + 2] = 255 - data[index + 2]!;
    // Alpha (index + 3) is deliberately left untouched.
  }
  return data;
}

/**
 * Tries the accelerated `ctx.filter = 'invert(1)'` compositing path:
 * draws `source` onto a fresh canvas with the filter set. Support is
 * feature-detected by setting the filter and reading it back — browsers
 * without canvas-filter support ignore the assignment. Returns the new
 * canvas (caller owns it and should clear it when done), or `null` when the
 * filter path is unavailable/failed so the caller can use the per-pixel loop.
 * The source canvas is left untouched either way.
 */
function invertViaCanvasFilter(source: HTMLCanvasElement): HTMLCanvasElement | null {
  let filtered: ReturnType<typeof createCanvas>;
  try {
    filtered = createCanvas(source.width, source.height);
  } catch {
    return null;
  }
  try {
    filtered.context.filter = 'invert(1)';
    if (filtered.context.filter !== 'invert(1)') {
      filtered.canvas.width = 0;
      filtered.canvas.height = 0;
      return null;
    }
    filtered.context.drawImage(source, 0, 0);
    filtered.context.filter = 'none';
    return filtered.canvas;
  } catch {
    filtered.canvas.width = 0;
    filtered.canvas.height = 0;
    return null;
  }
}

/**
 * Rebuilds each page with its colours inverted (dark-mode / negative
 * effect): white becomes black, black becomes white, and every other
 * colour flips to its complement. Like grayscale and compression, this
 * rasterises the page, so selectable text and vector sharpness are lost
 * by design.
 *
 * Browser-only: rendering needs pdf.js, a canvas, and the DOM. The pure
 * {@link invertPixels} helper above is separable so it can be unit-tested
 * outside a browser.
 */
export async function invertPdf(
  input: PdfInput,
  onProgress?: ProgressCallback,
): Promise<Uint8Array> {
  // Throw before touching pdf.js/canvas so empty inputs fail cleanly (and
  // are testable in Node, where the render path is unavailable).
  if (!input.data || input.data.byteLength === 0) {
    throw new PdfError('This PDF is empty.', 'empty');
  }

  const document = await openPdfDocument(input.data);
  const total = document.numPages;
  if (!total) {
    await document.loadingTask.destroy();
    throw new PdfError('This PDF has no pages.', 'empty');
  }
  if (total > INVERT_MAX_PAGES) {
    await document.loadingTask.destroy();
    throw new RangeError('Invert 250 pages or fewer at a time. Split the PDF first.');
  }

  const { PDFDocument } = await loadPdfLib();
  const output = await PDFDocument.create();
  try {
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const maxScale = Math.min(
        INVERT_MAX_DIMENSION_PX / Math.max(baseViewport.width, baseViewport.height),
        Math.sqrt(INVERT_MAX_PIXELS / (baseViewport.width * baseViewport.height)),
      );
      const scale = Math.min(INVERT_DPI / 72, Math.max(0.1, maxScale));
      const { canvas } = await renderPdfPage(page, scale);

      // Prefer the accelerated canvas-filter path; fall back to the
      // per-pixel invert loop where `ctx.filter` is unsupported.
      const filteredCanvas = invertViaCanvasFilter(canvas);
      let outputCanvas = canvas;
      if (filteredCanvas) {
        outputCanvas = filteredCanvas;
        canvas.width = 0;
        canvas.height = 0;
      } else {
        const context = canvas.getContext('2d');
        if (!context) throw new PdfError('Your browser could not read the rendered page.', 'internal');
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        invertPixels(image.data);
        context.putImageData(image, 0, 0);
      }

      const jpeg = await canvasToJpegBytes(outputCanvas, INVERT_JPEG_QUALITY);
      outputCanvas.width = 0;
      outputCanvas.height = 0;
      page.cleanup();

      const embedded = await output.embedJpg(jpeg);
      const outputPage = output.addPage([baseViewport.width, baseViewport.height]);
      outputPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
      onProgress?.(pageNumber, total);
      await yieldToBrowser();
    }
  } finally {
    await document.loadingTask.destroy();
  }

  output.setTitle(`${safeBaseName(input.name)} — inverted`);
  output.setAuthor('PDFNest');
  output.setCreator('PDFNest — private PDF tools');
  output.setProducer('PDFNest (pdf.js + pdf-lib)');
  output.setModificationDate(new Date());
  return output.save({ useObjectStreams: true });
}
