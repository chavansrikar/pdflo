import type * as PdfLib from 'pdf-lib';

// pdf-lib is ~165KB gzipped. Loading it lazily keeps it off the initial
// route JS for pages that have not run a PDF tool yet; the first tool action
// dynamic-imports it and every later call reuses the cached module.
let cache: Promise<typeof PdfLib> | null = null;

export function loadPdfLib(): Promise<typeof PdfLib> {
  cache ??= import('pdf-lib');
  return cache;
}
