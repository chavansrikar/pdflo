import type { PDFArray, PDFDict, PDFDocument, PDFRef, PDFStream } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { MAX_PDF_BYTES, PdfError } from './errors';
import { loadPdfLib } from './pdf-lib-lazy';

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
  const { PDFDocument } = await loadPdfLib();
  try {
    return await PDFDocument.load(data, { updateMetadata: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/encrypted/i.test(message)) {
      throw new PdfError(
        'This PDF is password-protected. Use the Unlock PDF tool to remove the password if you know it, then try again.',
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
      const { PDFDocument } = await loadPdfLib();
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

/* -------------------------------------------------------------------------- */
/* WinAnsi (built-in Helvetica) text                                           */
/* -------------------------------------------------------------------------- */

/**
 * Characters outside Latin-1 that WinAnsiEncoding still supports (the
 * 0x80–0x9F slots plus a few common punctuation marks). Everything else —
 * CJK, Cyrillic, Greek, emoji, … — cannot be drawn with a standard font.
 */
const WINANSI_SPECIALS = new Set([
  '\u20AC', // €
  '\u201A', // ‚
  '\u0192', // ƒ
  '\u201E', // „
  '\u2026', // …
  '\u2020', // †
  '\u2021', // ‡
  '\u02C6', // ˆ
  '\u2030', // ‰
  '\u0160', // Š
  '\u2039', // ‹
  '\u0152', // Œ
  '\u017D', // Ž
  '\u2018', // ‘
  '\u2019', // ’
  '\u201C', // “
  '\u201D', // ”
  '\u2022', // •
  '\u2013', // –
  '\u2014', // —
  '\u02DC', // ˜
  '\u2122', // ™
  '\u0161', // š
  '\u203A', // ›
  '\u0153', // œ
  '\u017E', // ž
  '\u0178', // Ÿ
]);

export function isWinAnsiChar(char: string): boolean {
  if (WINANSI_SPECIALS.has(char)) return true;
  const code = char.codePointAt(0) ?? 0;
  // Printable ASCII, plus Latin-1 supplement (accents such as é, ñ, ü).
  return (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff);
}

/**
 * Makes user text safe to draw with a built-in (WinAnsi) font. Unsupported
 * characters are replaced with `?`; whitespace controls become spaces.
 * Throws a specific PdfError when nothing renderable remains (for example
 * text that is entirely CJK), because drawing a run of `?` would be useless
 * and misleading. The returned string is what callers must draw.
 */
export function sanitizeWinAnsiText(text: string, label = 'This text'): string {
  let supported = 0;
  let result = '';
  for (const char of text) {
    if (char === '\t' || char === '\n' || char === '\r') {
      result += ' ';
    } else if (isWinAnsiChar(char)) {
      result += char;
      if (char.trim()) supported += 1;
    } else {
      result += '?';
    }
  }
  if (text.trim() && supported === 0) {
    throw new PdfError(
      `${label} uses characters the built-in PDF font cannot draw (for example Chinese, Japanese, Korean, Cyrillic, or emoji). Use Latin letters and accents instead.`,
      'unsupported',
    );
  }
  return result;
}

/**
 * Strict variant for values that cannot be altered (for example a selected
 * dropdown option defined by the PDF itself): throws a specific PdfError if
 * any character is outside WinAnsi instead of silently changing the value.
 */
export function assertWinAnsiText(text: string, label = 'This text'): string {
  for (const char of text) {
    if (char === '\t' || char === '\n' || char === '\r') continue;
    if (!isWinAnsiChar(char)) {
      throw new PdfError(
        `${label} contains characters the built-in PDF font cannot draw (for example Chinese, Japanese, Korean, Cyrillic, or emoji). Choose a Latin-alphabet option instead.`,
        'unsupported',
      );
    }
  }
  return text;
}

/**
 * Deletes indirect objects that are no longer reachable from the document
 * catalog (or the trailer entries that are kept).
 *
 * pdf-lib's writer serializes every registered indirect object, even ones a
 * caller has just unlinked by deleting a dictionary entry. Without this
 * prune, "removed" data — old Info strings, XMP streams, embedded files,
 * annotations, JavaScript actions — survives in the output file and stays
 * recoverable with a text search, which defeats tools like the sanitizer.
 *
 * Traversal follows refs through dicts, arrays, and stream dicts with a
 * visited set (pages form cycles via `/Parent`), then deletes everything
 * that was not reached via `context.delete(ref)`.
 */
export async function pruneUnreachableObjects(document: PDFDocument): Promise<void> {
  const { PDFArray, PDFDict, PDFRef, PDFStream } = await loadPdfLib();
  const context = document.context;
  const live = new Set<PDFRef>();
  const visited = new Set<object>();
  const stack: object[] = [];

  const push = (value: unknown) => {
    if (value && typeof value === 'object') stack.push(value);
  };

  // Roots: the catalog (and its own ref, if indirect), every trailer entry
  // that is kept, and pdf-lib's lazy q/Q content streams, which page leaves
  // may reference without a dictionary entry pointing at them.
  push(document.catalog);
  push(context.getObjectRef(document.catalog));
  push(context.trailerInfo.Root);
  push(context.trailerInfo.Info);
  push(context.trailerInfo.Encrypt);
  push(context.trailerInfo.ID);
  push(context.getPushGraphicsStateContentStream());
  push(context.getPopGraphicsStateContentStream());

  while (stack.length) {
    const current = stack.pop()!;
    if (current instanceof PDFRef) {
      if (live.has(current)) continue;
      live.add(current);
      push(context.lookup(current));
      continue;
    }
    if (visited.has(current)) continue;
    visited.add(current);
    if (current instanceof PDFDict) {
      for (const value of current.values()) push(value);
    } else if (current instanceof PDFArray) {
      for (const value of current.asArray()) push(value);
    } else if (current instanceof PDFStream) {
      push(current.dict);
    }
  }

  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!live.has(ref)) context.delete(ref);
  }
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
