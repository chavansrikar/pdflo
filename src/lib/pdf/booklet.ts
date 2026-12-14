import type { PDFDocument, PDFPage } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type BookletResult = {
  bytes: Uint8Array;
  sheets: number;
  /** Pages padded with blanks to reach a multiple of four. */
  paddedPages: number;
};

/**
 * Saddle-stitch booklet imposition: pads to a multiple of four pages and
 * lays pairs side by side on double-width sheets, ordered so the folded
 * stack reads sequentially (front: last|first, back: second|second-last…).
 * Source pages are embedded as form XObjects and scaled to fit their half
 * sheet, preserving aspect ratio; text remains text.
 */
export async function bookletPdf(input: PdfInput): Promise<BookletResult> {
  const { PDFDocument, PDFName } = await loadPdfLib();
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');
  if (pageCount > 1000) {
    throw new RangeError('Booklet imposition supports 1,000 pages or fewer. Split the PDF first.');
  }

  const padded = Math.ceil(pageCount / 4) * 4;
  const sheets = padded / 4;
  const output = await PDFDocument.create();
  // Embed each source page once (embedPdf with all pages returns in order);
  // the same embedded page can be drawn on multiple sheets if ever needed.
  // Pages without a Contents stream (truly blank) fail embedPdf, so embed
  // only pages with content and treat the rest as blank halves.
  const nonBlankIndices = source.getPages().flatMap((page, i) => (page.node.get(PDFName.of('Contents')) ? [i] : []));
  if (!nonBlankIndices.length) throw new PdfError('This PDF has no pages.', 'empty');
  let embeddedList: Awaited<ReturnType<PDFDocument['embedPdf']>> = [];
  if (nonBlankIndices.length) {
    try {
      embeddedList = await output.embedPdf(source, nonBlankIndices);
    } catch {
      throw new PdfError('This PDF has no pages that can be imposed. Try opening it in another reader first.', 'empty');
    }
  }
  const embeddedByIndex = new Map(nonBlankIndices.map((pageIndex, i) => [pageIndex, embeddedList[i]]));
  const firstSize = source.getPage(0).getSize();
  const sheetWidth = firstSize.width * 2;
  const sheetHeight = firstSize.height;

  const pageAt = (index: number) => (index < pageCount ? embeddedByIndex.get(index) : undefined);

  function drawInto(page: PDFPage, embedded: Awaited<ReturnType<PDFDocument['embedPdf']>>[number] | undefined, box: { x: number; y: number; width: number; height: number }) {
    if (!embedded) return;
    const scale = Math.min(box.width / embedded.width, box.height / embedded.height);
    const width = embedded.width * scale;
    const height = embedded.height * scale;
    page.drawPage(embedded, {
      x: box.x + (box.width - width) / 2,
      y: box.y + (box.height - height) / 2,
      xScale: scale,
      yScale: scale,
    });
  }

  for (let k = 0; k < sheets; k += 1) {
    // Front of sheet k: last remaining page on the left, next first page right.
    const front = output.addPage([sheetWidth, sheetHeight]);
    drawInto(front, pageAt(padded - 1 - 2 * k), { x: 0, y: 0, width: firstSize.width, height: sheetHeight });
    drawInto(front, pageAt(2 * k), { x: firstSize.width, y: 0, width: firstSize.width, height: sheetHeight });

    // Back of sheet k: second page on the left, second-last on the right.
    const back = output.addPage([sheetWidth, sheetHeight]);
    drawInto(back, pageAt(2 * k + 1), { x: 0, y: 0, width: firstSize.width, height: sheetHeight });
    drawInto(back, pageAt(padded - 2 - 2 * k), { x: firstSize.width, y: 0, width: firstSize.width, height: sheetHeight });
  }

  const bytes = await sealPdf(output, `${safeBaseName(input.name)} — booklet`);
  return { bytes, sheets, paddedPages: padded - pageCount };
}
