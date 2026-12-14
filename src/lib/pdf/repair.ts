import type { PDFDocument } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { assertPdfBytes } from './io';

export type RepairReport = { bytes: Uint8Array; pages: number; note: string };

/**
 * Best-effort structural repair. The tolerant parser can recover a broken
 * cross-reference table or minor object damage, then re-saving writes a clean
 * file. It cannot invent page content that is missing from the source.
 */
export async function repairPdf(input: PdfInput): Promise<RepairReport> {
  assertPdfBytes(input.data, `“${input.name}”`);

  const { PDFDocument } = await loadPdfLib();
  let document: PDFDocument;
  try {
    document = await PDFDocument.load(input.data, {
      ignoreEncryption: true,
      throwOnInvalidObject: false,
      updateMetadata: false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/encrypted|password/i.test(message)) {
      throw new PdfError(
        'This PDF is password-protected. Unlock it first, then repair the unlocked copy.',
        'encrypted',
      );
    }
    throw new PdfError(
      'This PDF is too damaged to repair. The page data could not be read, so there is nothing safe to rebuild.',
      'invalid',
    );
  }

  if (document.isEncrypted) {
    throw new PdfError(
      'This PDF is password-protected. Unlock it first, then repair the unlocked copy.',
      'encrypted',
    );
  }

  const pages = document.getPageCount();
  if (!pages) {
    throw new PdfError('This PDF has no pages to repair.', 'empty');
  }

  const now = new Date();
  document.setTitle(`${safeBaseName(input.name)} — repaired`);
  document.setAuthor('PDFNest');
  document.setCreator('PDFNest — private PDF tools');
  document.setProducer('PDFNest (pdf-lib)');
  document.setCreationDate(now);
  document.setModificationDate(now);

  let bytes: Uint8Array;
  try {
    bytes = await document.save({ useObjectStreams: true });
  } catch {
    throw new PdfError(
      'This PDF could not be rebuilt. It may be too damaged to save safely.',
      'invalid',
    );
  }

  return {
    bytes,
    pages,
    note: 'Rebuilt the cross-reference table and file structure. Pages that were present are preserved, but missing or corrupt page content cannot be recovered.',
  };
}
