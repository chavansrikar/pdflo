import type { PdfInput } from '@/types/pdf';
import { PdfError } from './errors';
import { loadPdf, pruneUnreachableObjects } from './io';

/**
 * Losslessly re-saves a PDF: pages are copied into a fresh document (never
 * rasterized), so text, vector graphics, links, annotations, and form fields
 * survive untouched. Savings come from object streams and from dropping
 * objects that are not reachable from any copied page. Returns the original
 * bytes when the re-save is not smaller, so the result is never larger.
 */
export async function compressPdfLossless(input: PdfInput): Promise<Uint8Array> {
  // loadPdf throws a PdfError for encrypted or damaged input.
  const source = await loadPdf(input.data);
  const indices = source.getPageIndices();
  if (!indices.length) {
    throw new PdfError('This PDF has no pages.', 'empty');
  }

  const { PDFDocument } = await import('pdf-lib');
  const output = await PDFDocument.create();

  const copied = await output.copyPages(source, indices);
  for (const page of copied) {
    output.addPage(page);
  }

  // Minimal metadata copy: keep the source title when it can be read.
  try {
    const title = source.getTitle()?.trim();
    if (title) output.setTitle(title);
  } catch {
    // Metadata is best-effort; a title that cannot be read is not fatal.
  }

  // Optional: fresh copyPages already drops orphans, but prune any leftovers.
  try {
    await pruneUnreachableObjects(output);
  } catch {
    // Pruning is an optimization only; the copied document remains valid.
  }

  const saved = await output.save({ useObjectStreams: true });
  return saved.byteLength < input.data.byteLength ? saved : input.data;
}
