import type { PDFEmbeddedPage, PDFPage } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type HalvesOrientation = 'top-bottom' | 'left-right';

export type HalvesResult = {
  bytes: Uint8Array;
  outputPages: number;
};

/**
 * Halves every page (double-page scans: A3 spreads → two A4 pages).
 * 'top-bottom' cuts each landscape page into stacked halves;
 * 'left-right' cuts each portrait page into side-by-side halves.
 * Halves become consecutive pages in one output PDF. Pages are embedded
 * as form XObjects and clipped by the half-size page box, never rendered.
 */
export async function splitPdfHalves(input: PdfInput, orientation: HalvesOrientation): Promise<HalvesResult> {
  if (orientation !== 'top-bottom' && orientation !== 'left-right') {
    throw new RangeError('Choose how to halve the pages.');
  }
  const { PDFDocument, PDFName } = await loadPdfLib();
  const source = await loadPdf(input.data);
  const pages = source.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');
  if (pages.length > 1000) throw new RangeError('Halving supports 1,000 pages or fewer. Split the PDF first.');

  const contentIndices = pages.flatMap((page, i) => (page.node.get(PDFName.of('Contents')) ? [i] : []));
  if (!contentIndices.length) throw new PdfError('This PDF has no pages.', 'empty');

  const output = await PDFDocument.create();
  const embeddedList = await output.embedPdf(source, contentIndices);
  const embeddedByIndex = new Map(contentIndices.map((pageIndex, i) => [pageIndex, embeddedList[i]]));

  function drawHalf(page: PDFPage, embedded: PDFEmbeddedPage, x: number, y: number) {
    page.drawPage(embedded, { x, y });
  }

  pages.forEach((sourcePage, index) => {
    const { width, height } = sourcePage.getSize();
    const embedded = embeddedByIndex.get(index);
    if (orientation === 'top-bottom') {
      const halfHeight = height / 2;
      const bottom = output.addPage([width, halfHeight]);
      const top = output.addPage([width, halfHeight]);
      if (embedded) {
        drawHalf(bottom, embedded, 0, 0);
        drawHalf(top, embedded, 0, -halfHeight);
      }
    } else {
      const halfWidth = width / 2;
      const left = output.addPage([halfWidth, height]);
      const right = output.addPage([halfWidth, height]);
      if (embedded) {
        drawHalf(left, embedded, 0, 0);
        drawHalf(right, embedded, -halfWidth, 0);
      }
    }
  });

  const bytes = await sealPdf(output, `${safeBaseName(input.name)} — halved pages`);
  return { bytes, outputPages: output.getPageCount() };
}
