import { PDFDocument, type PDFFont } from 'pdf-lib';
import { safeBaseName } from '@/lib/format';
import { PdfError } from '@/lib/pdf/errors';
import { sealPdf } from '@/lib/pdf/io';
import { parseHexColor } from '@/lib/pdf/color';
import {
  readPptx,
  type PptxDeck,
  type PptxSlide,
  type PptxTableCell,
  type PptxTextRun,
} from './pptx-reader';

export type PptxPdfResult = { bytes: Uint8Array; warnings: string[] };

export type PptxPdfOptions = {
  /** Tests can inject the bundled Noto Sans files instead of fetching them. */
  fontBytes?: {
    regular: Uint8Array;
    bold?: Uint8Array;
    italic?: Uint8Array;
    boldItalic?: Uint8Array;
  };
};

type FontSet = { regular: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont };
type FontBytes = { regular: Uint8Array; bold: Uint8Array; italic: Uint8Array; boldItalic: Uint8Array };

const FONT_FILES = {
  regular: 'NotoSans-Regular.ttf',
  bold: 'NotoSans-Bold.ttf',
  italic: 'NotoSans-Italic.ttf',
  boldItalic: 'NotoSans-BoldItalic.ttf',
} as const;

const EMU_PER_POINT = 12_700;
const MARGIN = 12;
const fontCache = new Map<keyof typeof FONT_FILES, Promise<Uint8Array>>();

function readNodeFont(name: keyof typeof FONT_FILES): Uint8Array | null {
  try {
    const getBuiltin = (
      globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }
    ).process?.getBuiltinModule;
    if (!getBuiltin) return null;
    const fs = getBuiltin('node:fs') as { readFileSync: (path: URL) => Uint8Array };
    return new Uint8Array(fs.readFileSync(new URL(`../../../public/fonts/${FONT_FILES[name]}`, import.meta.url)));
  } catch {
    return null;
  }
}

function loadFontFile(name: keyof typeof FONT_FILES): Promise<Uint8Array> {
  const cached = fontCache.get(name);
  if (cached) return cached;
  const pending = (async () => {
    if (typeof window === 'undefined') {
      const bytes = readNodeFont(name);
      if (bytes) return bytes;
    }
    const response = await fetch(`/fonts/${FONT_FILES[name]}`);
    if (!response.ok) throw new PdfError('The PDF font could not be loaded. Check your connection and try again.', 'internal');
    return new Uint8Array(await response.arrayBuffer());
  })();
  pending.catch(() => fontCache.delete(name));
  fontCache.set(name, pending);
  return pending;
}

async function loadFontBytes(provided?: PptxPdfOptions['fontBytes']): Promise<FontBytes> {
  if (provided) {
    return {
      regular: provided.regular,
      bold: provided.bold ?? provided.regular,
      italic: provided.italic ?? provided.regular,
      boldItalic: provided.boldItalic ?? provided.bold ?? provided.regular,
    };
  }
  const [regular, bold, italic, boldItalic] = await Promise.all([
    loadFontFile('regular'),
    loadFontFile('bold'),
    loadFontFile('italic'),
    loadFontFile('boldItalic'),
  ]);
  return { regular, bold, italic, boldItalic };
}

function pt(emu: number): number {
  return emu / EMU_PER_POINT;
}

function fontFor(fonts: FontSet, run: PptxTextRun): PDFFont {
  if (run.bold && run.italic) return fonts.boldItalic;
  if (run.bold) return fonts.bold;
  if (run.italic) return fonts.italic;
  return fonts.regular;
}

type Segment = { text: string; font: PDFFont; size: number; color: ReturnType<typeof parseHexColor>; width: number };
type TextLine = { segments: Segment[]; width: number; size: number };

function layoutRuns(runs: PptxTextRun[], fonts: FontSet, maxWidth: number): TextLine[] {
  const lines: TextLine[] = [];
  let segments: Segment[] = [];
  let width = 0;
  let lineSize = 0;

  const flush = () => {
    if (segments.length || lines.length === 0) {
      lines.push({ segments, width, size: lineSize || 18 });
    }
    segments = [];
    width = 0;
    lineSize = 0;
  };

  const addSegment = (text: string, run: PptxTextRun) => {
    if (!text) return;
    const font = fontFor(fonts, run);
    const size = Math.min(120, Math.max(8, run.fontSize ?? 18));
    const color = parseHexColor(run.color ?? '#1f2937');
    let chunk = '';
    for (const char of text) {
      const next = chunk + char;
      if (chunk && width + font.widthOfTextAtSize(next, size) > maxWidth) {
        if (chunk) {
          const part = { text: chunk, font, size, color, width: font.widthOfTextAtSize(chunk, size) };
          segments.push(part);
          width += part.width;
        }
        flush();
        chunk = char === ' ' ? '' : char;
      } else {
        chunk = next;
      }
    }
    if (chunk) {
      const part = { text: chunk, font, size, color, width: font.widthOfTextAtSize(chunk, size) };
      segments.push(part);
      width += part.width;
      lineSize = Math.max(lineSize, size);
    }
  };

  for (const run of runs) {
    const parts = run.text.split(/\r?\n/);
    parts.forEach((part, index) => {
      if (index > 0) flush();
      // Wrap on spaces while keeping the spaces in the output.
      for (const word of part.split(/(\s+)/)) {
        if (!word) continue;
        addSegment(word, run);
      }
    });
  }
  if (segments.length) flush();
  return lines;
}

function drawTextLines(
  page: ReturnType<PDFDocument['addPage']>,
  fonts: FontSet,
  runs: PptxTextRun[],
  x: number,
  /** PDF y-coordinate of the top edge of the box. */
  topY: number,
  width: number,
  height: number,
  align?: 'left' | 'center' | 'right',
): void {
  const lines = layoutRuns(runs, fonts, width);
  let cursor = topY;

  for (const line of lines) {
    const lineHeight = Math.max(...line.segments.map((segment) => segment.size), line.size) * 1.25;
    if (cursor - lineHeight < topY - height - 0.5) break;
    let drawX = x;
    if (align === 'center') drawX = x + (width - line.width) / 2;
    else if (align === 'right') drawX = x + width - line.width;

    for (const segment of line.segments) {
      page.drawText(segment.text, {
        x: drawX,
        y: cursor - lineHeight + 2,
        size: segment.size,
        font: segment.font,
        color: segment.color,
      });
      drawX += segment.width;
    }
    cursor -= lineHeight;
  }
}

function renderTextShape(
  page: ReturnType<PDFDocument['addPage']>,
  fonts: FontSet,
  shape: Extract<PptxSlide['shapes'][number], { kind: 'text' }>,
): void {
  const x = pt(shape.x);
  const y = page.getHeight() - pt(shape.y) - pt(shape.height);
  const width = Math.max(12, pt(shape.width));
  const height = Math.max(10, pt(shape.height));
  drawTextLines(page, fonts, shape.runs, x, y + height, width, height, shape.align);
}

function prefixOffsets(values: number[]): number[] {
  const offsets = [0];
  for (const value of values) offsets.push(offsets[offsets.length - 1]! + value);
  return offsets;
}

function spannedSize(values: number[], offsets: number[], start: number, span: number): number {
  const end = Math.min(start + span, values.length);
  if (end <= start) return values[start] ?? 0;
  return (offsets[end] ?? 0) - (offsets[start] ?? 0);
}

function renderTableCellText(
  page: ReturnType<PDFDocument['addPage']>,
  fonts: FontSet,
  cell: PptxTableCell,
  x: number,
  topY: number,
  width: number,
  height: number,
): void {
  if (cell.runs.length === 0 || width <= 0 || height <= 0) return;
  drawTextLines(
    page,
    fonts,
    cell.runs,
    x + 4,
    topY - 3,
    Math.max(12, width - 8),
    Math.max(10, height - 6),
    cell.align,
  );
}

/**
 * Table grid: one filled/bordered rectangle per (non-covered) cell plus its
 * text lines. gridSpan/rowSpan widen/heighten the cell box; cells covered by
 * a merge (hMerge/vMerge) are skipped, as are their borders.
 */
function renderTableShape(
  page: ReturnType<PDFDocument['addPage']>,
  fonts: FontSet,
  shape: Extract<PptxSlide['shapes'][number], { kind: 'table' }>,
): void {
  const tableX = pt(shape.x);
  const tableTop = page.getHeight() - pt(shape.y);
  const colWidthsPt = shape.colWidths.map((width) => pt(width));
  const rowHeightsPt = shape.rows.map((row) => pt(row.height));
  const colOffsets = prefixOffsets(colWidthsPt);
  const rowOffsets = prefixOffsets(rowHeightsPt);
  const borderColor = parseHexColor('#9CA3AF', '#9CA3AF');

  shape.rows.forEach((row, rowIndex) => {
    let colIndex = 0;
    for (const cell of row.cells) {
      const gridSpan = Math.max(1, cell.gridSpan);
      const rowSpan = Math.max(1, cell.rowSpan);
      const cellWidth = spannedSize(colWidthsPt, colOffsets, colIndex, gridSpan);
      const cellHeight = spannedSize(rowHeightsPt, rowOffsets, rowIndex, rowSpan);
      const cellX = tableX + (colOffsets[colIndex] ?? colOffsets[colOffsets.length - 1] ?? 0);
      const cellTop = tableTop - (rowOffsets[rowIndex] ?? 0);

      if (!cell.hMerge && !cell.vMerge && cellWidth > 0 && cellHeight > 0) {
        page.drawRectangle({
          x: cellX,
          y: cellTop - cellHeight,
          width: cellWidth,
          height: cellHeight,
          ...(cell.fill ? { color: parseHexColor(cell.fill, '#FFFFFF') } : {}),
          borderColor,
          borderWidth: 0.75,
        });
        renderTableCellText(page, fonts, cell, cellX, cellTop, cellWidth, cellHeight);
      }
      colIndex += gridSpan;
    }
  });
}

/**
 * Best-effort PowerPoint conversion: slide-sized pages, theme-colored
 * backgrounds, pictures, text frames and table grids, drawn in the reader's
 * document (z-)order. Charts, SmartArt, effects and animations that the
 * reader does not expand are omitted (and reported via warnings) rather
 * than guessed.
 */
export async function pptxToPdfDetailed(
  file: File,
  options: PptxPdfOptions = {},
): Promise<PptxPdfResult> {
  if (!/\.(pptx|pptm)$/i.test(file.name)) {
    if (/\.ppt$/i.test(file.name)) {
      throw new PdfError(
        'Only .pptx and .pptm files are supported. Open the deck in PowerPoint, save it as .pptx, then try again.',
        'unsupported',
      );
    }
    throw new PdfError('Choose a PowerPoint .pptx file.', 'unsupported');
  }

  const deck: PptxDeck = await readPptx(file);
  if (deck.slides.length === 0) {
    throw new PdfError('This presentation has no readable slides.', 'empty');
  }

  const bytes = await loadFontBytes(options.fontBytes);
  const document = await PDFDocument.create();
  const fontkitModule = await import('@pdf-lib/fontkit');
  const fontkit =
    (fontkitModule as unknown as { default?: unknown }).default ?? fontkitModule;
  document.registerFontkit(
    fontkit as unknown as Parameters<typeof document.registerFontkit>[0],
  );
  const fonts: FontSet = {
    regular: await document.embedFont(bytes.regular, { subset: true }),
    bold: await document.embedFont(bytes.bold, { subset: true }),
    italic: await document.embedFont(bytes.italic, { subset: true }),
    boldItalic: await document.embedFont(bytes.boldItalic, { subset: true }),
  };

  let failedEmbeds = 0;

  for (const slide of deck.slides) {
    const width = Math.max(72, pt(slide.width));
    const height = Math.max(72, pt(slide.height));
    const page = document.addPage([width, height]);
    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: parseHexColor(slide.background ?? '#ffffff', '#ffffff'),
    });

    // Shapes are drawn in array order, which the reader preserved from
    // document order, so later shapes paint over earlier ones (z-order).
    for (const shape of slide.shapes) {
      if (shape.kind === 'image') {
        let image;
        try {
          image = shape.mime === 'image/png' ? await document.embedPng(shape.data) : await document.embedJpg(shape.data);
        } catch {
          failedEmbeds += 1;
          continue;
        }
        const targetWidth = Math.max(1, pt(shape.width));
        const targetHeight = Math.max(1, pt(shape.height));
        const scale = Math.min(targetWidth / image.width, targetHeight / image.height);
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        page.drawImage(image, {
          x: pt(shape.x) + (targetWidth - drawWidth) / 2,
          y: height - pt(shape.y) - targetHeight + (targetHeight - drawHeight) / 2,
          width: drawWidth,
          height: drawHeight,
        });
        continue;
      }

      if (shape.kind === 'table') {
        renderTableShape(page, fonts, shape);
        continue;
      }

      if (shape.kind === 'text') {
        renderTextShape(page, fonts, shape);
      }
    }
  }

  const warnings = [...(deck.warnings ?? [])];
  if (failedEmbeds > 0) {
    warnings.push(
      `${failedEmbeds} ${failedEmbeds === 1 ? 'image could' : 'images could'} not be embedded in the PDF and ${failedEmbeds === 1 ? 'was' : 'were'} omitted.`,
    );
  }

  return {
    bytes: await sealPdf(document, `${safeBaseName(file.name.replace(/\.(pptx|pptm)$/i, ''))} — slides`),
    warnings,
  };
}

export async function pptxToPdf(file: File, options: PptxPdfOptions = {}): Promise<Uint8Array> {
  return (await pptxToPdfDetailed(file, options)).bytes;
}
