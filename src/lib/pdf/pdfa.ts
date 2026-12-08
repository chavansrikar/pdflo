import type { PdfInput } from '@/types/pdf';
import { PdfError } from './errors';

export type PdfAResult = { bytes: Uint8Array; note: string };

const PDFA_NOTE =
  'Archival metadata, an sRGB output intent, and a document identifier were added. Fonts and page content are not rebuilt, so a strict validator may still reject non-embedded fonts, transparency, scripts, or external references. Keep the original for archival records.';

/**
 * Adds the structural PDF/A pieces the library can apply: an output intent,
 * XMP identification, and a document identifier. It does not rewrite page
 * content, embed fonts, or guarantee that a strict validator will pass.
 */
export async function pdfToPdfA(
  input: PdfInput,
  conformance: '2B' | '3B' = '2B',
): Promise<PdfAResult> {
  const level = conformance ?? '2B';
  if (level !== '2B' && level !== '3B') {
    throw new PdfError('Choose PDF/A-2B or PDF/A-3B.', 'invalid');
  }

  const { PDFDocument } = await import('@cantoo/pdf-lib');

  let document;
  try {
    document = await PDFDocument.load(input.data, { updateMetadata: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/encrypt|password/i.test(message)) {
      throw new PdfError(
        'This PDF is password-protected. Unlock it first, then convert the clean copy.',
        'encrypted',
      );
    }
    throw new PdfError('This PDF could not be read. It may be damaged.', 'invalid');
  }

  try {
    document.convertToPDFA({ conformance: level });
    const bytes = await document.save({ useObjectStreams: true });
    return { bytes, note: PDFA_NOTE };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/memory|allocation|array buffer/i.test(message)) {
      throw new PdfError(
        'Your browser ran out of memory while converting this PDF. Try a smaller file or close some tabs.',
        'internal',
      );
    }
    throw new PdfError(
      'This PDF could not be converted to PDF/A. It may use features the converter cannot handle. Try the other conformance level or a different file.',
      'unsupported',
    );
  }
}
