import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { openPdfDocument } from '@/lib/pdf/render';
import { extractText, type ExtractedPage } from './text-extract';
import { EMPTY_TEXT_MESSAGE } from './pdf-to-text';
import { xmlEscape } from './xlsx-writer';

/**
 * Text-first PDF-to-EPUB conversion.
 *
 * The selectable text layer (see `extractText` in `./text-extract`, capped at
 * 500 pages) becomes an EPUB 3 package: each PDF page — or each group of
 * `pagesPerChapter` pages — becomes one XHTML chapter, listed in a nav
 * document and the package manifest/spine. Paragraph breaks are inferred
 * from the vertical gap between extracted lines (the same signal the
 * Markdown converter uses), and soft line breaks are rejoined.
 *
 * This is a reflowed text edition, not a facsimile: fixed PDF layout, column
 * structure, tables, fonts, and images are not reproduced, and text changes
 * size to suit the reading device. Scanned PDFs have no text layer, so they
 * fail with the shared "no selectable text" message — run Make PDF
 * searchable (OCR) first for those.
 *
 * `buildEpub` is the pure, DOM-free builder (pages in, EPUB bytes out) so the
 * package can be exercised in Node tests; `pdfToEpub` adds PDF extraction
 * and metadata on top of it. The book identifier is a deterministic UUID
 * derived from the `pdf-to-epub` slug, title, author, and page count — no
 * randomness — and every zip entry carries a fixed timestamp.
 */

export type EpubPage = {
  /** Chapter/section heading for this page, when known. */
  title?: string;
  text: string;
  /** One-based source page number. Defaults to the page's position. */
  pageNumber?: number;
};

export type EpubMeta = {
  title?: string;
  author?: string;
  /** BCP 47 language tag for `dc:language`. Defaults to `en`. */
  language?: string;
  /** Full `dc:identifier` value. Defaults to a deterministic `urn:uuid:…`. */
  identifier?: string;
  /** `dcterms:modified` timestamp. Defaults to a fixed deterministic date. */
  modified?: string;
  /** PDF pages per EPUB chapter. Defaults to 1 (one chapter per page). */
  pagesPerChapter?: number;
};

export type PdfToEpubOptions = EpubMeta & {
  /** One-based pages to convert. Omit for every page (capped at 500). */
  pages?: number[];
};

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';
const XHTML_NS = 'http://www.w3.org/1999/xhtml';
/** EPUB requires UTC `YYYY-MM-DDThh:mm:ssZ`; a fixed value keeps builds reproducible. */
const DEFAULT_MODIFIED = '2024-01-01T00:00:00Z';
const ZIP_DATE = new Date(Date.UTC(2024, 0, 1, 0, 0, 0));
const LANGUAGE_PATTERN = /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]+)*$/;

function cleanInline(value: string | undefined, maxLength = 200): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function normalizePagesPerChapter(value: number | undefined): number {
  if (value === undefined) return 1;
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError('Pages per chapter must be a positive whole number.');
  }
  return value;
}

function normalizeLanguage(value: string | undefined): string {
  const cleaned = cleanInline(value, 35);
  return LANGUAGE_PATTERN.test(cleaned) ? cleaned : 'en';
}

/** FNV-1a 32-bit hash as 8 lowercase hex digits; `salt` decorrelates segments. */
function hashHex(seed: string, initial: number): string {
  let hash = initial >>> 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  // Final avalanche so similar seeds (title differing by one character) differ widely.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 2246822507) >>> 0;
  hash ^= hash >>> 13;
  // `^=` yields a signed 32-bit value; normalize so toString(16) never emits '-'.
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Deterministic UUID derived from `seed` (here: the `pdf-to-epub` slug plus
 * book metadata). Same input always yields the same identifier — no random
 * or time-based component.
 */
export function deterministicUuid(seed: string): string {
  const hex =
    hashHex(seed, 2166136261) +
    hashHex(`${seed}#2`, 2166136261) +
    hashHex(`${seed}#3`, 2166136261) +
    hashHex(`${seed}#4`, 2166136261);
  const versioned = `${hex.slice(0, 12)}4${hex.slice(13)}`;
  const variant = ((Number.parseInt(hex.slice(16, 17), 16) & 0x3) | 0x8).toString(16);
  const withVariant = `${versioned.slice(0, 16)}${variant}${versioned.slice(17)}`;
  return (
    `${withVariant.slice(0, 8)}-${withVariant.slice(8, 12)}-${withVariant.slice(12, 16)}-` +
    `${withVariant.slice(16, 20)}-${withVariant.slice(20, 32)}`
  );
}

type Chapter = {
  id: string;
  fileName: string;
  title: string;
  pages: Array<{ title?: string; text: string; pageNumber: number }>;
};

function chapterFileName(index: number): string {
  return `chapter-${String(index + 1).padStart(3, '0')}.xhtml`;
}

function groupChapters(pages: readonly EpubPage[], pagesPerChapter: number): Chapter[] {
  const resolved = pages.map((page, index) => ({
    title: cleanInline(page.title) || undefined,
    text: typeof page.text === 'string' ? page.text : '',
    pageNumber:
      page.pageNumber !== undefined && Number.isInteger(page.pageNumber) && page.pageNumber > 0
        ? page.pageNumber
        : index + 1,
  }));

  const chapters: Chapter[] = [];
  for (let start = 0; start < resolved.length; start += pagesPerChapter) {
    const chunk = resolved.slice(start, start + pagesPerChapter);
    const first = chunk[0] as (typeof resolved)[number];
    const last = chunk[chunk.length - 1] as (typeof resolved)[number];
    const title =
      first.title ??
      (chunk.length === 1 ? `Page ${first.pageNumber}` : `Pages ${first.pageNumber}-${last.pageNumber}`);
    const index = chapters.length;
    chapters.push({
      id: `chapter-${String(index + 1).padStart(3, '0')}`,
      fileName: chapterFileName(index),
      title,
      pages: chunk,
    });
  }
  return chapters;
}

/** Blank-line-separated blocks become paragraphs; soft line breaks are rejoined. */
function paragraphsXml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n+/)
    .map((block) => block.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${xmlEscape(paragraph)}</p>\n`)
    .join('');
}

function chapterXhtml(chapter: Chapter, language: string): string {
  const sections = chapter.pages
    .map((page, pageIndex) => {
      // A page title inside a multi-page chapter becomes a subheading; the
      // first page's title (when present) is already the chapter heading.
      const heading =
        chapter.pages.length > 1 && pageIndex > 0 && page.title
          ? `<h2>${xmlEscape(page.title)}</h2>\n`
          : '';
      return `${heading}${paragraphsXml(page.text)}`;
    })
    .join('');

  return (
    `${XML_HEADER}\n` +
    `<html xmlns="${XHTML_NS}" xml:lang="${xmlEscape(language)}">\n` +
    `<head><title>${xmlEscape(chapter.title)}</title></head>\n` +
    `<body>\n<h1>${xmlEscape(chapter.title)}</h1>\n` +
    sections +
    `</body>\n</html>\n`
  );
}

function navXhtml(title: string, chapters: readonly Chapter[], language: string): string {
  const items = chapters
    .map(
      (chapter) =>
        `<li><a href="${chapter.fileName}">${xmlEscape(chapter.title)}</a></li>`,
    )
    .join('\n');

  return (
    `${XML_HEADER}\n` +
    `<html xmlns="${XHTML_NS}" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${xmlEscape(language)}">\n` +
    `<head><title>${xmlEscape(title)}</title></head>\n` +
    `<body>\n<nav epub:type="toc">\n<h1>${xmlEscape(title)}</h1>\n<ol>\n` +
    items +
    `\n</ol>\n</nav>\n</body>\n</html>\n`
  );
}

function contentOpf(
  meta: { title: string; author?: string; language: string; identifier: string; modified: string },
  chapters: readonly Chapter[],
): string {
  const creator = meta.author ? `\n  <dc:creator>${xmlEscape(meta.author)}</dc:creator>` : '';
  const manifestItems =
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>` +
    chapters
      .map(
        (chapter) =>
          `\n    <item id="${chapter.id}" href="${chapter.fileName}" media-type="application/xhtml+xml"/>`,
      )
      .join('');
  const spineItems = chapters.map((chapter) => `\n    <itemref idref="${chapter.id}"/>`).join('');

  return (
    `${XML_HEADER}\n` +
    '<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="book-id" version="3.0">\n' +
    '  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n' +
    `    <dc:identifier id="book-id">${xmlEscape(meta.identifier)}</dc:identifier>\n` +
    `    <dc:title>${xmlEscape(meta.title)}</dc:title>${creator}\n` +
    `    <dc:language>${xmlEscape(meta.language)}</dc:language>\n` +
    `    <meta property="dcterms:modified">${xmlEscape(meta.modified)}</meta>\n` +
    '  </metadata>\n' +
    '  <manifest>\n' +
    `    ${manifestItems}\n` +
    '  </manifest>\n' +
    '  <spine>' +
    spineItems +
    '\n  </spine>\n' +
    '</package>\n'
  );
}

const CONTAINER_XML =
  `${XML_HEADER}\n` +
  '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">\n' +
  '  <rootfiles>\n' +
  '    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>\n' +
  '  </rootfiles>\n' +
  '</container>\n';

/**
 * Builds an EPUB 3 package from page texts. The `mimetype` entry is stored
 * uncompressed and first, as the EPUB specification requires; the remaining
 * entries are deflated. All timestamps are fixed, so identical input
 * produces identical bytes.
 */
export async function buildEpub(
  pages: readonly EpubPage[],
  meta: EpubMeta = {},
): Promise<Uint8Array> {
  if (!pages?.length) throw new RangeError('Add at least one page to build an EPUB.');

  const pagesPerChapter = normalizePagesPerChapter(meta.pagesPerChapter);
  const title = cleanInline(meta.title) || 'Untitled';
  const author = cleanInline(meta.author) || undefined;
  const language = normalizeLanguage(meta.language);
  const identifier =
    cleanInline(meta.identifier, 200) ||
    `urn:uuid:${deterministicUuid(`pdf-to-epub|${title}|${author ?? ''}|${pages.length}`)}`;
  const modified = cleanInline(meta.modified, 40) || DEFAULT_MODIFIED;

  const chapters = groupChapters(pages, pagesPerChapter);

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();

  // The mimetype must be the first entry and stored without compression.
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE', date: ZIP_DATE });
  zip.file('META-INF/container.xml', CONTAINER_XML, { date: ZIP_DATE });
  zip.file(
    'OEBPS/content.opf',
    contentOpf({ title, author, language, identifier, modified }, chapters),
    { date: ZIP_DATE },
  );
  zip.file('OEBPS/nav.xhtml', navXhtml(title, chapters, language), { date: ZIP_DATE });
  for (const chapter of chapters) {
    zip.file(`OEBPS/${chapter.fileName}`, chapterXhtml(chapter, language), { date: ZIP_DATE });
  }

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

/**
 * Joins a page's extracted lines, inserting a paragraph break where the
 * vertical gap to the previous line is larger than ~1.8 line heights.
 */
function pageTextWithParagraphBreaks(page: ExtractedPage): string {
  let text = '';
  page.lines.forEach((line, index) => {
    if (index === 0) {
      text = line.text;
      return;
    }
    const previous = page.lines[index - 1] as ExtractedPage['lines'][number];
    const gap = previous.y - line.y;
    const threshold = Math.max(previous.height, previous.fontSize, 1) * 1.8;
    text += gap > threshold ? `\n\n${line.text}` : `\n${line.text}`;
  });
  return text;
}

/** Best-effort PDF document info (title/author); any failure yields no metadata. */
async function readPdfInfo(input: PdfInput): Promise<{ title?: string; author?: string }> {
  let document;
  try {
    document = await openPdfDocument(input.data);
  } catch {
    return {};
  }

  try {
    const metadata = await document.getMetadata();
    const info = (metadata.info ?? {}) as Record<string, unknown>;
    return {
      title: cleanInline(typeof info.Title === 'string' ? info.Title : undefined) || undefined,
      author: cleanInline(typeof info.Author === 'string' ? info.Author : undefined) || undefined,
    };
  } catch {
    return {};
  } finally {
    await document.loadingTask.destroy();
  }
}

function titleFromFileName(name: string): string | undefined {
  const base = name
    .split(/[\\/]/)
    .pop()
    ?.replace(/\.pdf$/i, '');
  return cleanInline(base) || undefined;
}

/**
 * Extracts a PDF's text layer (at most 500 pages) and builds an EPUB 3
 * e-book from it. Title and author come from the PDF's document info when
 * readable, falling back to the file name. Throws the shared "no selectable
 * text" error for scanned/image-only PDFs instead of emitting an empty book.
 */
export async function pdfToEpub(
  input: PdfInput,
  options: PdfToEpubOptions = {},
): Promise<Uint8Array> {
  const document = await extractText(
    input,
    options.pages?.length ? { pages: options.pages } : undefined,
  );
  if (!document.text.trim()) {
    throw new PdfError(EMPTY_TEXT_MESSAGE, 'unsupported');
  }

  const info = await readPdfInfo(input);
  const title =
    cleanInline(options.title) || info.title || titleFromFileName(input.name) || 'Untitled';
  const author = cleanInline(options.author) || info.author;

  const pages: EpubPage[] = document.pages.map((page) => ({
    pageNumber: page.pageNumber,
    text: pageTextWithParagraphBreaks(page),
  }));

  return buildEpub(pages, {
    title,
    author,
    language: options.language,
    identifier: options.identifier,
    modified: options.modified,
    pagesPerChapter: options.pagesPerChapter,
  });
}
