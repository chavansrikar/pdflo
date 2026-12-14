import type { PdfInput, ProgressCallback } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { PdfError } from '@/lib/pdf/errors';
import { renderPdfToImages } from '@/lib/pdf/render';

/**
 * Raster PDF-to-SVG conversion.
 *
 * Honest scope: this is NOT vectorisation. Each page is rendered to a PNG
 * with the existing browser renderer (`renderPdfToImages`, capped at 300
 * pages like every other export through it), then that PNG is embedded
 * base64-encoded inside a page-sized `<svg>` with a white background rect.
 * The SVG therefore looks exactly like the PDF page at the chosen DPI, but
 * its text is pixels inside an `<image>` — not selectable, editable, or
 * infinitely scalable vector text. For editable/searchable text, use PDF to
 * HTML (or PDF to text/Word) instead; for a plain picture, PDF to JPG/PNG.
 *
 * `buildSvg` is the pure, DOM-free builder (base64 PNG + pixel size in, SVG
 * string out) so it can be exercised in Node tests; `pdfToSvg` adds the
 * pdf.js/canvas rendering on top of it.
 */

export type PdfToSvgOptions = {
  /**
   * Resolution of the PNG embedded in each SVG. Defaults to 150 DPI and is
   * clamped to 48–400 DPI (the renderer's own bounds). Higher DPI is
   * sharper but produces much larger SVGs, because the PNG is embedded
   * verbatim as base64.
   */
  dpi?: number;
};

export type PdfToSvgFile = {
  name: string;
  bytes: Uint8Array;
};

export type PdfToSvgResult = {
  /** One `.svg` per rendered page, in page order. */
  files: PdfToSvgFile[];
  pageCount: number;
};

const DEFAULT_DPI = 150;
const MIN_DPI = 48;
const MAX_DPI = 400;

/** Escapes text for XML and removes control characters XML 1.0 forbids. */
export function escapeXml(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex -- stripping controls is the point
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Encodes bytes as base64 (chunked, so multi-MB PNGs cannot overflow the stack). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

/**
 * Reads pixel dimensions from a PNG's IHDR chunk (bytes 16–24, big-endian).
 * Canvas-encoded PNGs from `renderPdfToImages` always carry a valid IHDR;
 * anything else is rejected rather than guessed at with fallback sizes,
 * which would put a wrong-sized `<image>` inside the SVG.
 */
export function pngDimensions(bytes: Uint8Array): { width: number; height: number } {
  const isPng =
    bytes.length >= 24 &&
    PNG_SIGNATURE.every((byte, index) => bytes[index] === byte) &&
    // First chunk type, immediately after the 8-byte signature + 4-byte length.
    bytes[12] === 0x49 && // I
    bytes[13] === 0x48 && // H
    bytes[14] === 0x44 && // D
    bytes[15] === 0x52; // R
  if (!isPng) {
    throw new PdfError('The rendered page could not be read as a PNG image.', 'internal');
  }
  const readUint32Be = (offset: number) =>
    ((bytes[offset]! << 24) |
      (bytes[offset + 1]! << 16) |
      (bytes[offset + 2]! << 8) |
      bytes[offset + 3]!) >>>
    0;
  const width = readUint32Be(16);
  const height = readUint32Be(20);
  if (!width || !height) {
    throw new PdfError('The rendered page could not be read as a PNG image.', 'internal');
  }
  return { width, height };
}

/** Pixel dimensions for SVG attributes: a positive whole number, or 1 as the floor. */
function positiveDimension(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.max(1, Math.round(value)) : 1;
}

/** Cleans a title candidate: strips controls, collapses whitespace, caps length. */
function sanitizeSvgTitle(title: unknown): string {
  if (typeof title !== 'string') return '';
  return title
    // eslint-disable-next-line no-control-regex -- stripping controls is the point
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
    .trim();
}

/**
 * Normalises raw base64 input: accepts a bare payload or a full
 * `data:image/png;base64,…` URL, drops whitespace, and discards any
 * character outside the base64 alphabet so the payload can never break
 * out of the `href` attribute.
 */
function cleanBase64(value: string): string {
  if (typeof value !== 'string') {
    throw new RangeError('An embedded PNG image is required to build an SVG.');
  }
  const payload = value.trim().replace(/^data:image\/png;base64,/i, '');
  const cleaned = payload.replace(/[^A-Za-z0-9+/=]/g, '');
  if (!cleaned) {
    throw new RangeError('An embedded PNG image is required to build an SVG.');
  }
  return cleaned;
}

/**
 * Pure builder: wraps one base64-encoded PNG in a page-sized SVG document
 * with a white background rect. `width`/`height` are the PNG's pixel size
 * (the SVG opens at exactly that many CSS pixels, 1:1 with the image).
 * The optional title becomes an escaped `<title>` element; it is omitted
 * when absent or blank.
 */
export function buildSvg(pngBase64: string, width: number, height: number, title?: string): string {
  const cleanWidth = positiveDimension(width);
  const cleanHeight = positiveDimension(height);
  const data = cleanBase64(pngBase64);
  const cleanTitle = sanitizeSvgTitle(title);

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cleanWidth}" height="${cleanHeight}" viewBox="0 0 ${cleanWidth} ${cleanHeight}">`,
  ];
  if (cleanTitle) {
    lines.push(`  <title>${escapeXml(cleanTitle)}</title>`);
  }
  lines.push(
    `  <rect width="${cleanWidth}" height="${cleanHeight}" fill="#ffffff"/>`,
    `  <image href="data:image/png;base64,${data}" width="${cleanWidth}" height="${cleanHeight}"/>`,
    '</svg>',
    '',
  );
  return lines.join('\n');
}

function normalizeDpi(dpi: number | undefined): number {
  if (dpi === undefined || !Number.isFinite(dpi)) return DEFAULT_DPI;
  return Math.min(MAX_DPI, Math.max(MIN_DPI, Math.round(dpi)));
}

/**
 * Renders every page of a PDF to PNG (via `renderPdfToImages`, which caps
 * the export at 300 pages and rejects empty/invalid documents) and wraps
 * each PNG in its own SVG. Returns one file per page; packaging them (a
 * single `.svg` download, or a ZIP of SVGs for multi-page PDFs) is left to
 * the caller.
 */
export async function pdfToSvg(
  input: PdfInput,
  options: PdfToSvgOptions = {},
  onProgress?: ProgressCallback,
): Promise<PdfToSvgResult> {
  const rendered = await renderPdfToImages(
    input,
    { dpi: normalizeDpi(options.dpi), format: 'png' },
    onProgress,
  );
  if (!rendered.length) {
    // Unreachable through the current renderer (it rejects empty documents
    // and enforces the page cap itself); kept so a future renderer change
    // cannot silently produce an empty result here.
    throw new PdfError('This PDF has no pages.', 'empty');
  }

  const base = safeBaseName(input.name);
  const files = rendered.map((page, index) => {
    const { width, height } = pngDimensions(page.data);
    const svg = buildSvg(bytesToBase64(page.data), width, height, `${base} — page ${index + 1}`);
    return {
      name: page.name.replace(/\.png$/i, '.svg'),
      bytes: new TextEncoder().encode(svg),
    };
  });

  return { files, pageCount: files.length };
}
