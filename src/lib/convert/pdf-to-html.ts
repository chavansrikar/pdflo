import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { safeBaseName } from '@/lib/format';
import { extractText, type ExtractedPage } from './text-extract';
import { EMPTY_TEXT_MESSAGE } from './pdf-to-text';

/**
 * PDF-to-HTML conversion: a layout transcription of the text layer, not a
 * reconstruction of the original document.
 *
 * Honest scope: each extracted line (`text`, `x`, `y`, `width`, `height`,
 * `fontSize` from `./text-extract`) becomes one absolutely positioned
 * `<span>` inside a page-sized `<section class="page">`, so text keeps
 * roughly where the PDF put it and at roughly what size. The output does
 * NOT carry over the original CSS, fonts, colours, images, graphics,
 * links, or semantic structure — there is a single fixed stylesheet, one
 * generic font stack, and no image extraction. PDF coordinates have their
 * origin at the bottom-left with `y` on the text baseline (pdf.js), so CSS
 * `top` is derived as `pageHeight - y - fontSize` (from the top, baseline
 * minus roughly one em for the ascender) and `left` is `x` directly, all
 * in points. Wide column gaps inside a line are already joined into the
 * line text by the extractor, so multi-column tables collapse to spaced
 * text on one line. Scanned/image-only PDFs have no text layer:
 * `pdfToHtml` fails with the shared "no selectable text" message instead
 * of emitting an empty file — run Make PDF searchable (OCR) first.
 */

/** Structural subset of `TextLine` the HTML builder actually reads. */
export type HtmlLineLike = {
  text?: string;
  x?: number;
  /** Baseline distance from the page bottom, in points (pdf.js convention). */
  y?: number;
  width?: number;
  height?: number;
  fontSize?: number;
};

/** Structural subset of `ExtractedPage` the HTML builder actually reads. */
export type HtmlPageLike = {
  pageNumber?: number;
  width?: number;
  height?: number;
  lines: readonly HtmlLineLike[];
};

export type PdfToHtmlOptions = {
  /** One-based pages to convert. Omit for every page (passed to extractText). */
  pages?: number[];
  /**
   * Document `<title>`. Sanitised (whitespace collapsed, escaped at render).
   * Defaults to the input file's base name.
   */
  title?: string;
};

export type PdfToHtmlMeta = {
  pageCount: number;
  lineCount: number;
};

export type PdfToHtmlResult = {
  bytes: Uint8Array;
  html: string;
  meta: PdfToHtmlMeta;
  pageCount: number;
  lineCount: number;
};

const DEFAULT_FONT_SIZE = 10;
const DEFAULT_PAGE_WIDTH = 612;
const DEFAULT_PAGE_HEIGHT = 792;
const DEFAULT_TITLE = 'PDF document';

function finite(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function positive(value: unknown, fallback: number): number {
  const number = finite(value, fallback);
  return number > 0 ? number : fallback;
}

/** Formats a point value for CSS: rounded to 2dp, trailing zeros dropped. */
function formatPt(value: number): string {
  const rounded = Math.round(finite(value, 0) * 100) / 100;
  return `${Object.is(rounded, -0) ? 0 : rounded}pt`;
}

/**
 * Escapes the HTML-special characters `& < > " '` so literal PDF text can
 * never become markup in the output.
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Cleans a title candidate: strips control characters, collapses whitespace,
 * trims, and caps the length. Escaping happens at render time.
 */
export function sanitizeHtmlTitle(title: unknown, fallback = DEFAULT_TITLE): string {
  if (typeof title !== 'string') return fallback;
  const cleaned = title
    // eslint-disable-next-line no-control-regex -- stripping controls is the point
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
    .trim();
  return cleaned || fallback;
}

type NormalizedLine = {
  text: string;
  left: number;
  top: number;
  fontSize: number;
};

function normalizeLine(
  line: HtmlLineLike,
  pageHeight: number,
  defaultBaseline: number,
): NormalizedLine {
  const fontSize = positive(line.fontSize, DEFAULT_FONT_SIZE);
  const text =
    typeof line.text === 'string' ? line.text.replace(/\s+/g, ' ').trim() : '';
  const baseline = finite(line.y, defaultBaseline);
  // Baseline-from-bottom to CSS top: distance from the top of the page to
  // the baseline, minus ~one em so the glyphs start near that baseline.
  const top = Math.max(0, pageHeight - baseline - fontSize);
  const left = Math.max(0, finite(line.x, 0));
  return { text, left, top, fontSize };
}

const PAGE_CSS = [
  'body{margin:0;padding:16px 0;background:#e6e6e6;font-family:Arial,Helvetica,sans-serif;color:#000}',
  '.page{position:relative;margin:0 auto 16px;background:#fff;overflow:hidden;page-break-after:always;break-after:page}',
  '.page:last-child{page-break-after:auto;break-after:auto}',
  '.line{position:absolute;white-space:nowrap;line-height:1}',
  '@media print{body{background:#fff;padding:0}.page{margin:0}}',
].join('\n');

/**
 * Pure conversion from extracted pages to a standalone HTML document.
 * Accepts `ExtractedPage[]` from `extractText` directly; missing geometry
 * falls back to Letter size / 10pt so hand-built page data (tests, other
 * callers) does not need a full `TextLine`. Lines with no text are skipped;
 * a page with no lines still emits an (empty) `.page` section.
 */
export function buildHtml(
  pages: readonly HtmlPageLike[] | readonly ExtractedPage[],
  options?: { title?: string },
): string {
  const title = sanitizeHtmlTitle(options?.title);

  const sections: string[] = [];
  for (const page of pages as readonly HtmlPageLike[]) {
    const width = positive(page.width, DEFAULT_PAGE_WIDTH);
    const height = positive(page.height, DEFAULT_PAGE_HEIGHT);
    // Fallback baseline for lines without `y`: first line near the top
    // margin, subsequent lines stepped down (mirrors pdf-to-markdown).
    let defaultBaseline = height - 72;
    const spans: string[] = [];
    for (const line of page.lines ?? []) {
      const normalized = normalizeLine(line, height, defaultBaseline);
      const fontSize = normalized.fontSize;
      defaultBaseline = finite(line.y, defaultBaseline) - Math.max(12, fontSize * 1.4);
      if (!normalized.text) continue;
      const style =
        `left:${formatPt(normalized.left)};top:${formatPt(normalized.top)};` +
        `font-size:${formatPt(fontSize)}`;
      spans.push(`    <span class="line" style="${style}">${escapeHtml(normalized.text)}</span>`);
    }
    const sectionStyle = `width:${formatPt(width)};height:${formatPt(height)}`;
    sections.push(
      `  <section class="page" style="${sectionStyle}">\n${spans.join('\n')}${spans.length ? '\n' : ''}  </section>`,
    );
  }

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    `  <title>${escapeHtml(title)}</title>`,
    '  <style>',
    PAGE_CSS,
    '  </style>',
    '</head>',
    '<body>',
    ...sections,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * Extracts a PDF's text layer with pdf.js and renders it as a standalone
 * HTML layout transcription (see the module doc for what is not carried
 * over). Returns the UTF-8 bytes plus page/line counts for result labels.
 * Throws the shared "no selectable text" error for scanned/image-only PDFs.
 */
export async function pdfToHtmlDetailed(
  input: PdfInput,
  options?: PdfToHtmlOptions,
): Promise<PdfToHtmlResult> {
  const document = await extractText(
    input,
    options?.pages ? { pages: options.pages } : undefined,
  );
  if (!document.text.trim()) {
    throw new PdfError(EMPTY_TEXT_MESSAGE, 'unsupported');
  }

  // extractText does not expose document-info metadata, so the title comes
  // from an explicit option or the (sanitised) file name.
  const title = sanitizeHtmlTitle(options?.title, '') || sanitizeHtmlTitle(safeBaseName(input.name));
  const html = buildHtml(document.pages, { title });
  const lineCount = document.pages.reduce(
    (sum, page) => sum + page.lines.filter((line) => line.text.trim().length > 0).length,
    0,
  );
  const meta: PdfToHtmlMeta = { pageCount: document.pages.length, lineCount };

  return {
    bytes: new TextEncoder().encode(html),
    html,
    meta,
    pageCount: meta.pageCount,
    lineCount: meta.lineCount,
  };
}

/** PDF bytes in, standalone HTML bytes out. See {@link pdfToHtmlDetailed}. */
export async function pdfToHtml(
  input: PdfInput,
  options?: PdfToHtmlOptions,
): Promise<Uint8Array> {
  return (await pdfToHtmlDetailed(input, options)).bytes;
}
