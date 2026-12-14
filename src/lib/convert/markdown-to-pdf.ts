import { PdfError } from '@/lib/pdf/errors';
import { htmlToPdf } from './html-layout';

const MAX_MARKDOWN_BYTES = 2 * 1024 * 1024;

/**
 * Converts Markdown to PDF through marked and the shared HTML layout engine.
 * GFM tables, lists, quotes, and code blocks are supported; raw HTML is laid
 * out with the same simplified engine and scripts are ignored; a bounded subset of styles is honoured.
 */
export async function markdownToPdf(markdown: string): Promise<Uint8Array> {
  if (typeof markdown !== 'string' || !markdown.trim()) {
    throw new PdfError('There is no Markdown to convert.', 'empty');
  }

  const byteLength = new TextEncoder().encode(markdown).byteLength;
  if (byteLength > MAX_MARKDOWN_BYTES) {
    throw new PdfError(
      'This Markdown is larger than the 2 MB limit. Split it into smaller files and try again.',
      'too-large',
    );
  }

  let html: string;
  try {
    const { marked } = await import('marked');
    html = await marked.parse(markdown, { async: false, gfm: true });
  } catch {
    throw new PdfError('This Markdown could not be read. Check the file and try again.', 'invalid');
  }

  return htmlToPdf(`<article>${html}</article>`, { title: 'Markdown document' });
}
