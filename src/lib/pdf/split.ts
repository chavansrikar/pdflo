import type { NamedBytes, PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import type { SplitGroup } from './ranges';
import { MAX_TOTAL_PAGES, PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

/**
 * Creates one PDF per group. Every group carries zero-based page indices into
 * the source document. Page content is copied, never re-rendered.
 */
export async function splitPdf(input: PdfInput, groups: SplitGroup[]): Promise<NamedBytes[]> {
  if (!groups.length) {
    throw new RangeError('Choose how you want to split this PDF.');
  }
  if (groups.length > 200) {
    throw new RangeError('Split into 200 files or fewer at a time.');
  }

  const { PDFDocument } = await loadPdfLib();
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  const base = safeBaseName(input.name);
  const usedNames = new Set<string>();
  const outputs: NamedBytes[] = [];
  let totalPages = 0;

  for (const group of groups) {
    if (!group.pages.length) continue;
    totalPages += group.pages.length;
    if (totalPages > MAX_TOTAL_PAGES) {
      throw new RangeError(`Splitting these ranges would produce more than ${MAX_TOTAL_PAGES} pages.`);
    }

    for (const index of group.pages) {
      if (!Number.isInteger(index) || index < 0 || index >= pageCount) {
        throw new RangeError('One of the page ranges points outside this PDF.');
      }
    }

    const output = await PDFDocument.create();
    const pages = await output.copyPages(source, group.pages);
    for (const page of pages) {
      output.addPage(page);
    }

    let fileName = `${base}-${group.label}.pdf`;
    let counter = 2;
    while (usedNames.has(fileName)) {
      fileName = `${base}-${group.label}-${counter}.pdf`;
      counter += 1;
    }
    usedNames.add(fileName);

    outputs.push({
      name: fileName,
      data: await sealPdf(output, `${base} — ${group.label}`),
    });
  }

  if (!outputs.length) {
    throw new PdfError('No pages were selected to split.', 'empty');
  }

  return outputs;
}
