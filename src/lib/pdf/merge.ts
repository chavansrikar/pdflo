import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { MAX_FILES, MAX_TOTAL_PAGES, PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

/**
 * Copies every page from the inputs into one new PDF, preserving order.
 * Pages are copied rather than re-rendered, so quality is unchanged.
 */
export async function mergePdfs(inputs: PdfInput[]): Promise<Uint8Array> {
  if (inputs.length < 2) {
    throw new RangeError('Add at least two PDFs to merge.');
  }
  if (inputs.length > MAX_FILES) {
    throw new RangeError(`Merge up to ${MAX_FILES} files at a time.`);
  }

  const { PDFDocument } = await loadPdfLib();
  const output = await PDFDocument.create();
  let totalPages = 0;

  for (const input of inputs) {
    const source = await loadPdf(input.data);
    const indices = source.getPageIndices();
    if (!indices.length) {
      throw new PdfError(`“${input.name}” has no pages.`, 'empty');
    }
    if (totalPages + indices.length > MAX_TOTAL_PAGES) {
      throw new RangeError(`Merging these files would exceed ${MAX_TOTAL_PAGES} pages. Merge fewer files at once.`);
    }

    const copied = await output.copyPages(source, indices);
    for (const page of copied) {
      output.addPage(page);
    }
    totalPages += copied.length;
  }

  if (!totalPages) {
    throw new PdfError('There are no pages to merge.', 'empty');
  }

  return sealPdf(output, 'Merged document');
}
