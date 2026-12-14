import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { loadPdf, sanitizeWinAnsiText, sealPdf } from './io';
import { parseHexColor } from './color';

export type NumberPosition =
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'top-left'
  | 'top-center'
  | 'top-right';

export type NumberFormat = 'n' | 'n-of-total' | 'page-n' | 'page-n-of-total' | 'bates';

export type PageNumberOptions = {
  position: NumberPosition;
  format: NumberFormat;
  startAt: number;
  fontSize: number;
  margin: number;
  color: string;
  skipFirst: boolean;
  /** Bates numbering (legal discovery stamps): prefix + zero-padded counter. */
  batesPrefix?: string;
  /** Zero-pad width for Bates counters (default 6, clamped 1–12). */
  batesPad?: number;
};

export function formatPageNumber(
  format: NumberFormat,
  number: number,
  total: number,
  bates?: { prefix?: string; pad?: number },
): string {
  switch (format) {
    case 'bates': {
      const pad = Math.min(12, Math.max(1, Math.round(bates?.pad ?? 6)));
      return `${bates?.prefix ?? ''}${String(number).padStart(pad, '0')}`;
    }
    case 'n':
      return String(number);
    case 'n-of-total':
      return `${number} of ${total}`;
    case 'page-n':
      return `Page ${number}`;
    case 'page-n-of-total':
      return `Page ${number} of ${total}`;
    default:
      return String(number);
  }
}

/**
 * Draws page numbers on top of the existing pages. The original content is
 * untouched, so text stays selectable and searchable.
 */
export async function addPageNumbers(input: PdfInput, options: PageNumberOptions): Promise<Uint8Array> {
  const fontSize = Math.min(72, Math.max(6, Math.round(options.fontSize)));
  const margin = Math.min(200, Math.max(0, Math.round(options.margin)));
  const startAt = Math.min(9999, Math.max(1, Math.round(options.startAt)));

  const { StandardFonts } = await loadPdfLib();
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new RangeError('This PDF has no pages.');

  const font = await document.embedFont(StandardFonts.Helvetica);
  const color = parseHexColor(options.color);

  pages.forEach((page, index) => {
    if (options.skipFirst && index === 0) return;

    const { width, height } = page.getSize();
    const label = sanitizeWinAnsiText(
      formatPageNumber(options.format, startAt + index, pages.length, {
        prefix: options.batesPrefix ?? '',
        pad: options.batesPad ?? 6,
      }),
      'Page label',
    );
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const textHeight = font.heightAtSize(fontSize, { descender: false });

    let x: number;
    if (options.position.endsWith('left')) {
      x = margin;
    } else if (options.position.endsWith('right')) {
      x = width - margin - textWidth;
    } else {
      x = (width - textWidth) / 2;
    }

    const y = options.position.startsWith('top') ? height - margin - textHeight : margin;

    page.drawText(label, {
      x: Math.max(0, x),
      y: Math.max(0, y),
      size: fontSize,
      font,
      color,
    });
  });

  return sealPdf(document, `${safeBaseName(input.name)} — page numbers`);
}
