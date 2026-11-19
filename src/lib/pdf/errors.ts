export type PdfErrorCode = 'encrypted' | 'invalid' | 'too-large' | 'unsupported' | 'empty' | 'internal';

export class PdfError extends Error {
  readonly code: PdfErrorCode;

  constructor(message: string, code: PdfErrorCode = 'internal') {
    super(message);
    this.name = 'PdfError';
    this.code = code;
  }
}

export const MAX_PDF_BYTES = 200 * 1024 * 1024;
export const MAX_FILES = 30;
export const MAX_TOTAL_PAGES = 5000;

/** Turn library errors into copy a human can act on. */
export function friendlyError(error: unknown): string {
  if (error instanceof PdfError) return error.message;
  if (error instanceof RangeError) return error.message;

  if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'NotReadableError')) {
    return 'Your browser ran out of memory while processing this file. Try a smaller file or close some tabs and try again.';
  }

  const message = error instanceof Error ? error.message : String(error ?? '');

  if (/encrypted|password/i.test(message)) {
    return 'This PDF is password-protected. Remove the password with the app that created it, then try again.';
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

  return 'Something went wrong while processing this file. It may be damaged, or your browser may be low on memory. Your file was not uploaded anywhere.';
}
