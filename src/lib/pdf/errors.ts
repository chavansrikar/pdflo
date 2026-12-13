export type PdfErrorCode =
  | 'encrypted'
  | 'invalid'
  | 'too-large'
  | 'unsupported'
  | 'empty'
  | 'internal'
  | 'unknown';

export class PdfError extends Error {
  readonly code: PdfErrorCode;

  constructor(message: string, code: PdfErrorCode = 'internal') {
    super(message);
    this.name = 'PdfError';
    this.code = code;
  }
}

/**
 * A bounded, privacy-safe category for an error. Never include error messages,
 * file names, or document text in analytics — only this code and the tool slug.
 */
export function errorCode(error: unknown): PdfErrorCode {
  if (error instanceof PdfError) return error.code;
  if (error instanceof RangeError) return 'too-large';
  if (error instanceof DOMException) return 'internal';
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/encrypt|password/i.test(message)) return 'encrypted';
  if (/no pdf header|invalid pdf|failed to parse|cannot parse|unexpected token/i.test(message)) {
    return 'invalid';
  }
  if (/memory|allocation|array buffer|out of memory|quota/i.test(message)) return 'too-large';
  if (/unsupported|not supported/i.test(message)) return 'unsupported';
  return 'unknown';
}

export const MAX_PDF_BYTES = 200 * 1024 * 1024;
export const MAX_FILES = 30;
export const MAX_TOTAL_PAGES = 5000;

const GENERIC_ERROR =
  'Something went wrong while processing this file. It may be damaged, or your browser may be low on memory. Your file was not uploaded anywhere.';

/**
 * Our own validation throws RangeErrors with finished, user-facing sentences
 * (they end with a full stop). RangeErrors raised by the JS engine or pdf-lib
 * internals ("Maximum call stack size exceeded", "Invalid array length", …)
 * have no trailing full stop and must not leak verbatim into the UI.
 */
function isCuratedRangeError(error: RangeError): boolean {
  const message = error.message.trim();
  if (!message || message.length > 200 || !message.endsWith('.')) return false;
  if (/maximum call stack|invalid array length|invalid string length|array buffer allocation|out of memory/i.test(message)) {
    return false;
  }
  return true;
}

/** Turn library errors into copy a human can act on. */
export function friendlyError(error: unknown): string {
  if (error instanceof PdfError) return error.message;
  if (error instanceof RangeError) {
    return isCuratedRangeError(error) ? error.message : GENERIC_ERROR;
  }

  if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'NotReadableError')) {
    return 'Your browser ran out of memory while processing this file. Try a smaller file or close some tabs and try again.';
  }

  const message = error instanceof Error ? error.message : String(error ?? '');

  if (/encrypted|password/i.test(message)) {
    return 'This PDF is password-protected. Use the Unlock PDF tool to remove the password if you know it, then try again.';
  }
  if (/no pdf header|invalid pdf|failed to parse|cannot parse|unexpected token/i.test(message)) {
    return 'That file does not look like a valid PDF. It may be damaged or renamed from another format.';
  }
  if (/memory|allocation|array buffer|out of memory/i.test(message)) {
    return 'Your browser ran out of memory while processing this file. Try a smaller file or close some tabs and try again.';
  }
  if (/unsupported|not supported/i.test(message)) {
    return 'This file uses a format the browser cannot read. Try converting it to PDF, JPG, or PNG first.';
  }

  return GENERIC_ERROR;
}
