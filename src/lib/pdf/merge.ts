import type { PDFDict, PDFDocument, PDFRef } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { MAX_FILES, MAX_TOTAL_PAGES, PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type MergeOptions = {
  /** Write a flat PDF outline with one bookmark per file, titled by file name. */
  bookmarksFromFilenames?: boolean;
};

/** Runtime pdf-lib classes the outline helper needs, passed in by callers. */
type MergeLib = Pick<
  Awaited<ReturnType<typeof loadPdfLib>>,
  'PDFArray' | 'PDFDict' | 'PDFName' | 'PDFNumber' | 'PDFString'
>;

/** File name without directory or extension; falls back to "Part N" when emptyish. */
function bookmarkTitle(name: string, index: number): string {
  const base = name.split(/[\\/]/).at(-1) ?? name;
  let title = base.trim();
  const dot = title.lastIndexOf('.');
  if (dot >= 0) title = title.slice(0, dot);
  title = title.trim();
  if (!title || /^[.\s]+$/.test(title)) return `Part ${index + 1}`;
  return title;
}

/**
 * Writes a flat top-level outline: one item per entry, each pointing at that
 * file's first page in the merged document, linked via Prev/Next/Parent.
 */
function addFilenameBookmarks(
  output: PDFDocument,
  entries: Array<{ title: string; ref: PDFRef }>,
  pdfLib: MergeLib,
): void {
  if (!entries.length) return;
  const { PDFArray, PDFDict, PDFName, PDFNumber, PDFString } = pdfLib;
  const context = output.context;
  const outlines = context.register(PDFDict.withContext(context));
  const items = entries.map((entry) => {
    const item = PDFDict.withContext(context);
    const ref = context.register(item);
    const dest = PDFArray.withContext(context);
    dest.push(entry.ref);
    dest.push(PDFName.of('Fit'));
    item.set(PDFName.of('Title'), PDFString.of(entry.title));
    item.set(PDFName.of('Parent'), outlines);
    item.set(PDFName.of('Dest'), dest);
    return { item, ref };
  });
  items.forEach(({ item }, index) => {
    const previous = items[index - 1];
    if (previous) item.set(PDFName.of('Prev'), previous.ref);
    const next = items[index + 1];
    if (next) item.set(PDFName.of('Next'), next.ref);
  });
  const outlinesDict = context.lookup(outlines) as PDFDict;
  outlinesDict.set(PDFName.of('Type'), PDFName.of('Outlines'));
  outlinesDict.set(PDFName.of('First'), items[0]!.ref);
  outlinesDict.set(PDFName.of('Last'), items.at(-1)!.ref);
  outlinesDict.set(PDFName.of('Count'), PDFNumber.of(entries.length));
  output.catalog.set(PDFName.of('Outlines'), outlines);
}

/**
 * Copies every page from the inputs into one new PDF, preserving order.
 * Pages are copied rather than re-rendered, so quality is unchanged.
 */
export async function mergePdfs(inputs: PdfInput[], opts?: MergeOptions): Promise<Uint8Array> {
  if (inputs.length < 2) {
    throw new RangeError('Add at least two PDFs to merge.');
  }
  if (inputs.length > MAX_FILES) {
    throw new RangeError(`Merge up to ${MAX_FILES} files at a time.`);
  }

  const pdfLib = await loadPdfLib();
  const { PDFDocument } = pdfLib;
  const output = await PDFDocument.create();
  let totalPages = 0;
  const bookmarkEntries: Array<{ title: string; ref: PDFRef }> = [];

  for (const [inputIndex, input] of inputs.entries()) {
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
    if (opts?.bookmarksFromFilenames && copied.length) {
      bookmarkEntries.push({
        title: bookmarkTitle(input.name, inputIndex),
        ref: copied[0]!.ref,
      });
    }
    totalPages += copied.length;
  }

  if (!totalPages) {
    throw new PdfError('There are no pages to merge.', 'empty');
  }

  if (opts?.bookmarksFromFilenames) {
    addFilenameBookmarks(output, bookmarkEntries, pdfLib);
  }

  return sealPdf(output, 'Merged document');
}
