import { PDFDocument } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { MAX_PDF_BYTES, PdfError } from './errors';

/**
 * Read a PDF from a File without sending it anywhere. Validates size and the
 * PDF signature before handing bytes to pdf-lib.
 */
export async function readPdfFile(file: File): Promise<PdfInput> {
  if (file.size === 0) {
    throw new PdfError('That file is empty. Choose a PDF with at least one page.', 'empty');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new PdfError('This file is larger than the 200 MB limit. Split or compress it first.', 'too-large');
  }
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    throw new PdfError('Please choose a PDF file.', 'unsupported');
  }

  const data = new Uint8Array(await file.arrayBuffer());
  assertPdfBytes(data, file.name);
  return { name: file.name, data };
}

export function assertPdfBytes(data: Uint8Array, name = 'This file'): void {
  if (data.length < 8) {
    throw new PdfError(`${name} is too small to be a valid PDF.`, 'invalid');
  }
  // The PDF spec allows a small amount of leading junk before the header.
  const header = new TextDecoder('latin1').decode(data.slice(0, Math.min(1024, data.length)));
  if (!header.includes('%PDF-')) {
    throw new PdfError(`${name} does not look like a PDF. It may be damaged or renamed.`, 'invalid');
  }
}

export async function loadPdf(data: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(data, { updateMetadata: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/encrypted/i.test(message)) {
      throw new PdfError(
        'This PDF is password-protected. Remove the password with the app that created it, then try again.',
        'encrypted',
      );
    }
    if (/no pdf header|invalid pdf|failed to parse|cannot parse/i.test(message)) {
      throw new PdfError('This PDF could not be read. It may be damaged.', 'invalid');
    }
    throw new PdfError('This PDF could not be opened. It may be damaged or use an unsupported feature.', 'invalid');
  }
}

export async function getPageCount(
  data: Uint8Array,
  options: { ignoreEncryption?: boolean } = {},
): Promise<number> {
  // The unlock tool needs a page count before it has a password. Try the
  // tolerant loader first; AES-256 files can keep the page tree inside
  // encrypted object streams, which it cannot read without decrypting.
  if (options.ignoreEncryption) {
    try {
      const document = await PDFDocument.load(data, {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      const count = document.getPageCount();
      if (count) return count;
    } catch {
      // Fall through to the password-aware loader below.
    }

    try {
      const { PDFDocument: PasswordPdfDocument } = await import('@cantoo/pdf-lib');
      const document = await PasswordPdfDocument.load(data, {
        password: '',
        updateMetadata: false,
      });
      const count = document.getPageCount();
      if (count) return count;
      throw new PdfError('This PDF has no pages.', 'empty');
    } catch (error) {
      if (error instanceof PdfError) throw error;
      const message = error instanceof Error ? error.message : '';
      // A non-empty open password is expected here. Accept the file without a
      // page count and let the unlock action verify the password; a file that
      // is merely damaged still fails with a clear error below.
      if (/password|encrypt|decrypt/i.test(message)) return 0;
      throw new PdfError(
        'This PDF could not be opened. It may be damaged or use an unsupported encryption method.',
        'invalid',
      );
    }
  }

  const document = await loadPdf(data);
  const count = document.getPageCount();
  if (!count) throw new PdfError('This PDF has no pages.', 'empty');
  return count;
}

/**
 * Sets consistent metadata on generated documents and serializes them.
 */
export async function sealPdf(document: PDFDocument, title: string): Promise<Uint8Array> {
  const now = new Date();
  document.setTitle(title);
  document.setAuthor('PDFNest');
  document.setCreator('PDFNest — private PDF tools');
  document.setProducer('PDFNest (pdf-lib)');
  document.setCreationDate(now);
  document.setModificationDate(now);
  return document.save({ useObjectStreams: true });
}
