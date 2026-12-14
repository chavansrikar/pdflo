import type { PdfInput, ProgressCallback } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';
import { canvasToJpegBytes, createCanvas, openPdfDocument, renderPdfPage } from './render';

export type RedactionBox = {
  /** One-based page number. */
  page: number;
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
};

export type PixelBox = { x: number; y: number; width: number; height: number };

/** Validates boxes and groups them by one-based page number. */
export function groupRedactionBoxes(
  boxes: RedactionBox[],
  pageCount: number,
): Map<number, RedactionBox[]> {
  if (!Array.isArray(boxes) || boxes.length === 0) {
    throw new PdfError('Draw at least one box to redact.', 'empty');
  }

  const grouped = new Map<number, RedactionBox[]>();
  for (const box of boxes) {
    if (!Number.isInteger(box.page) || box.page < 1 || box.page > pageCount) {
      throw new RangeError(`Redaction page ${box.page} is outside this ${pageCount}-page PDF.`);
    }
    if (
      ![box.xPct, box.yPct, box.widthPct, box.heightPct].every(Number.isFinite) ||
      box.xPct < 0 ||
      box.yPct < 0 ||
      box.widthPct <= 0 ||
      box.heightPct <= 0 ||
      box.xPct + box.widthPct > 1.000001 ||
      box.yPct + box.heightPct > 1.000001
    ) {
      throw new RangeError('Every redaction box must sit inside the page and have a positive size.');
    }
    const list = grouped.get(box.page) ?? [];
    list.push(box);
    grouped.set(box.page, list);
  }
  return grouped;
}

/** Converts percentage boxes to integer pixels on a rendered page. */
export function boxToPixels(box: RedactionBox, width: number, height: number): PixelBox {
  const x = Math.max(0, Math.min(width, Math.round(box.xPct * width)));
  const y = Math.max(0, Math.min(height, Math.round(box.yPct * height)));
  return {
    x,
    y,
    width: Math.max(1, Math.min(width - x, Math.round(box.widthPct * width))),
    height: Math.max(1, Math.min(height - y, Math.round(box.heightPct * height))),
  };
}

/**
 * Permanently removes the marked content. Pages with boxes are rasterized
 * without the marked area, so no hidden text layer remains under the boxes.
 * Pages without boxes are copied as-is and keep their selectable text.
 * Browser-only: pdf.js needs a canvas.
 */
export async function redactPdf(
  input: PdfInput,
  boxes: RedactionBox[],
  options: { dpi?: number } = {},
  onProgress?: ProgressCallback,
): Promise<Uint8Array> {
  const { PDFDocument } = await loadPdfLib();
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  const grouped = groupRedactionBoxes(boxes, pageCount);
  const dpi = Math.min(250, Math.max(110, Math.round(options.dpi ?? 150)));
  const output = await PDFDocument.create();
  const rendered = await openPdfDocument(input.data);

  try {
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const pageBoxes = grouped.get(pageNumber);

      if (!pageBoxes?.length) {
        const [copied] = await output.copyPages(source, [pageNumber - 1]);
        if (copied) output.addPage(copied);
      } else {
        const page = await rendered.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        // Mirror compressPdf's canvas cap so large-format pages stay within
        // mobile canvas limits instead of failing mid-redaction.
        const maxScale = Math.min(
          4200 / Math.max(base.width, base.height),
          Math.sqrt(24_000_000 / (base.width * base.height)),
        );
        const scale = Math.min(dpi / 72, Math.max(0.1, maxScale));
        const { canvas } = await renderPdfPage(page, scale);
        const context = canvas.getContext('2d');
        if (!context) throw new PdfError('Your browser could not create a canvas for redaction.', 'internal');

        context.fillStyle = '#000000';
        for (const box of pageBoxes) {
          const pixels = boxToPixels(box, canvas.width, canvas.height);
          context.fillRect(pixels.x, pixels.y, pixels.width, pixels.height);
        }

        const jpeg = await canvasToJpegBytes(canvas, 0.92);
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();

        const embedded = await output.embedJpg(jpeg);
        const outputPage = output.addPage([base.width, base.height]);
        outputPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: base.width,
          height: base.height,
        });
      }

      onProgress?.(pageNumber, pageCount);
    }
  } finally {
    await rendered.loadingTask.destroy();
  }

  return sealPdf(output, `${safeBaseName(input.name)} — redacted`);
}
