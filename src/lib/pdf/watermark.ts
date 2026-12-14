import type { Degrees, PDFFont, PDFPage } from 'pdf-lib';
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

function displayPointToAbsolute(
  xDisplay: number,
  yDisplay: number,
  box: PagePlacementBox,
): { x: number; y: number } {
  const local = displayPointToLocal(xDisplay, yDisplay, box);
  return { x: box.x + local.x, y: box.y + local.y };
}

export type WatermarkLayout = 'diagonal' | 'tile';

export type WatermarkOptions = {
  text: string;
  layout: WatermarkLayout;
  fontSize: number;
  /** 0–1 */
  opacity: number;
  color: string;
  pages: 'all' | 'first';
};

function drawCentered(
  page: PDFPage,
  text: string,
  degrees: (angle: number) => Degrees,
  settings: {
    font: PDFFont;
    size: number;
    color: ReturnType<typeof parseHexColor>;
    opacity: number;
    angle: number;
    centerX: number;
    centerY: number;
  },
): void {
  const { font, size, color, opacity, angle, centerX, centerY } = settings;
  const textWidth = font.widthOfTextAtSize(text, size);
  const textHeight = font.heightAtSize(size, { descender: false });
  const radians = (angle * Math.PI) / 180;

  // Rotate around the anchor, then offset so the text box's center lands on
  // the requested center point.
  const x = centerX - (textWidth / 2) * Math.cos(radians) + (textHeight / 2) * Math.sin(radians);
  const y = centerY - (textWidth / 2) * Math.sin(radians) - (textHeight / 2) * Math.cos(radians);

  page.drawText(text, {
    x,
    y,
    size,
    font,
    color,
    opacity,
    rotate: degrees(angle),
  });
}

/**
 * Adds a visible text watermark. This is a deterrent, not DRM: it is drawn
 * into the page content and can still be removed with a PDF editor.
 */
export async function addWatermark(input: PdfInput, options: WatermarkOptions): Promise<Uint8Array> {
  const rawText = options.text.replace(/\s+/g, ' ').trim();
  if (!rawText) throw new RangeError('Enter the text you want to watermark.');
  if (rawText.length > 120) throw new RangeError('Keep the watermark text under 120 characters.');
  // Built-in Helvetica is WinAnsi: replace unsupported characters, and fail
  // with a specific message when nothing renderable remains (e.g. all-CJK).
  const text = sanitizeWinAnsiText(rawText, 'Watermark text');
  if (!Number.isFinite(options.fontSize)) throw new RangeError('Choose a valid text size.');

  const fontSize = Math.min(160, Math.max(8, Math.round(options.fontSize)));
  const opacity = Math.min(1, Math.max(0.02, options.opacity));
  const color = parseHexColor(options.color, '#6B7280');

  const { StandardFonts, degrees } = await loadPdfLib();
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new RangeError('This PDF has no pages.');
  if (pages.length > 1000) throw new RangeError('Watermark documents with 1000 pages or fewer at a time.');

  const font = await document.embedFont(StandardFonts.HelveticaBold);
  const targets = options.pages === 'first' ? pages.slice(0, 1) : pages;

  for (const page of targets) {
    // Lay the watermark out in displayed (post-rotation, crop-box) space,
    // then map each tile centre back into page user space. The drawing
    // angle also gains the page rotation so the text reads at the intended
    // display angle instead of sideways on a rotated page.
    const box = visiblePageBox(page);
    const display = displaySize(box);
    const { width, height } = display;

    if (options.layout === 'tile') {
      const columns = 2;
      const rows = 4;
      const cellWidth = width / columns;
      const cellHeight = height / rows;

      const unitWidth = font.widthOfTextAtSize(text, 1);
      const maxByWidth = (cellWidth * 0.9) / Math.max(unitWidth, 0.0001);
      const maxByHeight = cellHeight * 0.45;
      const tileSize = Math.max(8, Math.min(fontSize * 0.5, maxByWidth, maxByHeight));

      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const center = displayPointToAbsolute(
            cellWidth * (column + 0.5),
            cellHeight * (row + 0.5),
            box,
          );
          drawCentered(page, text, degrees, {
            font,
            size: tileSize,
            color,
            opacity: Math.min(1, opacity * 0.8),
            angle: (30 + box.rotation) % 360,
            centerX: center.x,
            centerY: center.y,
          });
        }
      }
    } else {
      const maxWidth = Math.hypot(width, height) * 0.72;
      const naturalWidth = font.widthOfTextAtSize(text, fontSize);
      const size = naturalWidth > maxWidth ? fontSize * (maxWidth / naturalWidth) : fontSize;
      const center = displayPointToAbsolute(width / 2, height / 2, box);

      drawCentered(page, text, degrees, {
        font,
        size,
        color,
        opacity,
        angle: (45 + box.rotation) % 360,
        centerX: center.x,
        centerY: center.y,
      });
    }
  }

  return sealPdf(document, `${safeBaseName(input.name)} — watermarked`);
}
