import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { extractText } from './text-extract';

export const EMPTY_TEXT_MESSAGE =
  'This PDF has no selectable text. It may be a scan — use OCR PDF instead.';

/**
 * Returns the PDF's text layer, with page breaks represented by form feeds.
 * Scans and image-only PDFs have nothing to return, so they fail with a
 * message that points at OCR rather than producing an empty file.
 */
export async function pdfToText(input: PdfInput): Promise<string> {
  const document = await extractText(input);
  if (!document.text.trim()) {
    throw new PdfError(EMPTY_TEXT_MESSAGE, 'unsupported');
  }
  return document.text;
}
