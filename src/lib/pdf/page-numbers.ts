import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { loadPdf, sanitizeWinAnsiText, sealPdf } from './io';
import { parseHexColor } from './color';
import { visiblePageBox, type PagePlacementBox } from './annotate';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Width/height as displayed (copied pattern from annotate.ts). */
function displaySize(box: PagePlacementBox): { width: number; height: number } {
  return box.rotation % 180 === 0
    ? { width: box.width, height: box.height }
    : { width: box.height, height: box.width };
}

/**
 * Maps a top-left display point into page user space relative to the crop
 * box, undoing `/Rotate` and the CropBox offset (annotate.ts pattern).
 */
function displayPointToLocal(
  xDisplay: number,
  yDisplay: number,
  box: PagePlacementBox,
): { x: number; y: number } {
  const display = displaySize(box);
  const left = clamp(xDisplay, 0, display.width);
  const bottom = clamp(display.height - yDisplay, 0, display.height);
  switch (box.rotation) {
    case 90:
      return { x: box.width - bottom, y: left };
    case 180:
      return { x: box.width - left, y: box.height - bottom };
    case 270:
      return { x: bottom, y: box.height - left };
    default:
      return { x: left, y: bottom };
  }
}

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

  const { StandardFonts, degrees } = await loadPdfLib();
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new RangeError('This PDF has no pages.');

  const font = await document.embedFont(StandardFonts.Helvetica);
  const color = parseHexColor(options.color);

  pages.forEach((page, index) => {
    if (options.skipFirst && index === 0) return;

    // Position in displayed (post-rotation, crop-box) space, then map the
    // baseline point back into page user space and rotate the text so it
    // reads horizontally as displayed.
    const box = visiblePageBox(page);
    const display = displaySize(box);
    const label = sanitizeWinAnsiText(
      formatPageNumber(options.format, startAt + index, pages.length, {
        prefix: options.batesPrefix ?? '',
        pad: options.batesPad ?? 6,
      }),
      'Page label',
    );
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const textHeight = font.heightAtSize(fontSize, { descender: false });

    let xDisplay: number;
    if (options.position.endsWith('left')) {
      xDisplay = margin;
    } else if (options.position.endsWith('right')) {
      xDisplay = display.width - margin - textWidth;
    } else {
      xDisplay = (display.width - textWidth) / 2;
    }
    xDisplay = clamp(xDisplay, 0, Math.max(0, display.width - textWidth));

    // Display y is measured from the top: a bottom baseline sits `margin`
    // above the displayed bottom edge, a top baseline sits `margin` plus
    // the text height below the displayed top edge.
    const yDisplay = options.position.startsWith('top')
      ? margin + textHeight
      : display.height - margin;
    const local = displayPointToLocal(xDisplay, clamp(yDisplay, 0, display.height), box);

    page.drawText(label, {
      x: box.x + local.x,
      y: box.y + local.y,
      size: fontSize,
      font,
      color,
      rotate: degrees(box.rotation),
    });
  });

  return sealPdf(document, `${safeBaseName(input.name)} — page numbers`);
}
