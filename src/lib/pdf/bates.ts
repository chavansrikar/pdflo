import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sanitizeWinAnsiText, sealPdf } from './io';
import { parseHexColor } from './color';
import type { NumberPosition } from './page-numbers';

/** Corner/edge placement for a Bates stamp (same vocabulary as page numbers). */
export type BatesPosition = NumberPosition;

export type BatesOptions = {
  /** First number stamped on page 1 (default 1, clamped to ≥ 0). */
  start?: number;
  /** Zero-pad width for the counter (default 6, clamped 1–12). */
  padTo?: number;
  /** Where the stamp sits (default 'bottom-right'). */
  position?: BatesPosition;
  /** Stamp text size in points (default 10, clamped 6–72). */
  fontSize?: number;
  /** Text prepended to every counter, e.g. 'CASE-' (default ''). */
  prefix?: string;
  /** Distance from the nearest page edge in points (default 24, clamped 0–200). */
  margin?: number;
  /** Stamp colour as #RRGGBB (default near-black ink). */
  color?: string;
};

function clampPadTo(padTo: number | undefined): number {
  if (!Number.isFinite(padTo)) return 6;
  return Math.min(12, Math.max(1, Math.round(padTo as number)));
}

function clampStart(start: number | undefined): number {
  if (!Number.isFinite(start)) return 1;
  return Math.min(999_999_999, Math.max(0, Math.round(start as number)));
}

/**
 * Formats one Bates label: `prefix` + the zero-padded value `start + n`,
 * where `n` is the zero-based page offset (0 for the first page). Pure, so
 * the UI can preview the first/last label before stamping.
 *
 * Examples: `batesLabel(0, { start: 1, padTo: 6, prefix: 'CASE-' })` →
 * `'CASE-000001'`; `batesLabel(2, …)` → `'CASE-000003'`. When the counter
 * outgrows `padTo` digits it simply widens (999999 → 1000000 at pad 6)
 * rather than truncating, matching legal-production practice.
 */
export function batesLabel(
  n: number,
  options?: { start?: number; padTo?: number; prefix?: string },
): string {
  const offset = Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  const value = clampStart(options?.start) + offset;
  return `${options?.prefix ?? ''}${String(value).padStart(clampPadTo(options?.padTo), '0')}`;
}

/**
 * Stamps sequential Bates numbers (`prefix` + zero-padded counter, starting
 * at `start`) on every page in order, drawn on top with the built-in
 * Helvetica font like `addPageNumbers`. The original page content is
 * untouched, so text stays selectable and searchable.
 */
export async function stampBates(input: PdfInput, options?: BatesOptions): Promise<Uint8Array> {
  if (!input.data || input.data.byteLength === 0) {
    throw new PdfError('This PDF is empty.', 'empty');
  }

  const fontSize = Math.min(72, Math.max(6, Math.round(options?.fontSize ?? 10)));
  const margin = Math.min(200, Math.max(0, Math.round(options?.margin ?? 24)));
  const position: BatesPosition = options?.position ?? 'bottom-right';
  const start = clampStart(options?.start);
  const padTo = clampPadTo(options?.padTo);
  const prefix = options?.prefix ?? '';

  const { StandardFonts } = await loadPdfLib();
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new RangeError('This PDF has no pages.');

  const font = await document.embedFont(StandardFonts.Helvetica);
  const color = parseHexColor(options?.color ?? '#1A1A1A');

  pages.forEach((page, index) => {
    const { width, height } = page.getSize();
    const label = sanitizeWinAnsiText(
      batesLabel(index, { start, padTo, prefix }),
      'Bates label',
    );
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const textHeight = font.heightAtSize(fontSize, { descender: false });

    let x: number;
    if (position.endsWith('left')) {
      x = margin;
    } else if (position.endsWith('right')) {
      x = width - margin - textWidth;
    } else {
      x = (width - textWidth) / 2;
    }

    const y = position.startsWith('top') ? height - margin - textHeight : margin;

    page.drawText(label, {
      x: Math.max(0, x),
      y: Math.max(0, y),
      size: fontSize,
      font,
      color,
    });
  });

  return sealPdf(document, `${safeBaseName(input.name)} — Bates numbered`);
}
