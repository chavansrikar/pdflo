import type { PdfInput } from '@/types/pdf';
import { PdfError } from './errors';

/**
 * Removes password protection from a PDF when the supplied password can open
 * it. The password is used only in memory and is never logged or stored.
 *
 * A PDF that was not encrypted loads normally and is returned as a clean
 * re-saved copy, so the caller does not need to detect encryption first.
 */
export async function unlockPdf(input: PdfInput, password: string): Promise<Uint8Array> {
  const { PDFDocument } = await import('@cantoo/pdf-lib');

  let document;
  try {
    document = await PDFDocument.load(input.data, { password, updateMetadata: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/password|encrypt/i.test(message)) {
      throw new PdfError('That password did not open this PDF. Check it and try again.', 'encrypted');
    }
    throw new PdfError(
      'This PDF could not be opened. It may be damaged or use an unsupported encryption method.',
      'invalid',
    );
  }

  try {
    // Loading with a password drops the encryption; saving writes a plain copy.
    return await document.save({ useObjectStreams: true });
  } catch {
    throw new PdfError(
      'The PDF was opened but could not be saved without encryption. Try a smaller file or a different browser.',
      'internal',
    );
  }
}
