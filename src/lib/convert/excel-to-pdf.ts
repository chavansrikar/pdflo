import { PdfError } from '@/lib/pdf/errors';
import { sealPdf } from '@/lib/pdf/io';
import { clamp } from '@/lib/format';
import type { PDFFont, PDFPage, RGB } from 'pdf-lib';
import { readXlsx, type XlsxCell, type XlsxSheet } from './xlsx-reader';

export type ExcelPdfOptions = {
  pageSize?: 'a4' | 'letter';
  orientation?: 'auto' | 'portrait' | 'landscape';
  gridlines?: boolean;
  /** Tests can inject the bundled Noto Sans files instead of fetching them. */
  fontBytes?: { regular: Uint8Array; bold?: Uint8Array };
};

const PAGE_SIZES = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
} as const;

const MARGIN = 36;
const FOOTER_SPACE = 20;
const MAX_PAGES = 500;
const DEFAULT_COLUMN_CHARS = 8.43;
const EMPTY_CELL: XlsxCell = { value: '', type: 'empty' };

type FontBytes = { regular: Uint8Array; bold: Uint8Array };
type EmbeddedFonts = { regular: PDFFont; bold: PDFFont };
type PdfColor = RGB;

type NormalizedMerge = { top: number; left: number; bottom: number; right: number };
type NormalizedSheet = { rows: XlsxCell[][]; firstColumn: number; merges: NormalizedMerge[] };
type ColumnSegment = { indexes: number[]; widths: number[] };
type CellLayout = {
  lines: string[];
  align: 'left' | 'right';
  /** Covered by a merge anchored elsewhere: skip text and interior borders. */
  covered?: boolean;
  /** Columns spanned within the current column segment (clipped at splits). */
  spanCols?: number;
  /** Total rows spanned by the anchor merge (1 for ordinary cells). */
  spanRows?: number;
  /** Last normalized row of the anchor merge, for page-clipped height. */
  mergeBottom?: number;
};
type RowLayout = { cells: CellLayout[]; height: number; header: boolean; sourceRow: number };
type PagePlan = { segment: ColumnSegment; rows: RowLayout[] };
type SheetPlan = {
  name: string;
  width: number;
  height: number;
  fontSize: number;
  pages: PagePlan[];
  empty: boolean;
};

const FONT_FILES = {
  regular: 'NotoSans-Regular.ttf',
  bold: 'NotoSans-Bold.ttf',
} as const;

const fontCache = new Map<keyof typeof FONT_FILES, Promise<Uint8Array>>();

function readNodeFont(name: keyof typeof FONT_FILES): Uint8Array | null {
  try {
    const getBuiltin = (
      globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }
    ).process?.getBuiltinModule;
    if (!getBuiltin) return null;
    const fs = getBuiltin('node:fs') as { readFileSync: (path: URL) => Uint8Array };
    const url = new URL(`../../../public/fonts/${FONT_FILES[name]}`, import.meta.url);
    return new Uint8Array(fs.readFileSync(url));
  } catch {
    return null;
  }
}

function loadFontFile(name: keyof typeof FONT_FILES): Promise<Uint8Array> {
  const cached = fontCache.get(name);
  if (cached) return cached;

  const pending = (async () => {
    if (typeof window === 'undefined') {
      const fromDisk = readNodeFont(name);
      if (fromDisk) return fromDisk;
    }
    if (typeof fetch !== 'function') {
      throw new PdfError('The PDF font could not be loaded in this browser.', 'internal');
    }
    let response: Response;
    try {
      response = await fetch(`/fonts/${FONT_FILES[name]}`);
    } catch {
      throw new PdfError('The PDF font could not be loaded. Reload the page and try again.', 'internal');
    }
    if (!response.ok) {
      throw new PdfError('The PDF font could not be loaded. Reload the page and try again.', 'internal');
    }
    return new Uint8Array(await response.arrayBuffer());
  })();

  pending.catch(() => fontCache.delete(name));
  fontCache.set(name, pending);
  return pending;
}

async function loadFontBytes(injected?: ExcelPdfOptions['fontBytes']): Promise<FontBytes> {
  if (injected?.regular) {
    return { regular: injected.regular, bold: injected.bold ?? injected.regular };
  }
  const [regular, bold] = await Promise.all([loadFontFile('regular'), loadFontFile('bold')]);
  return { regular, bold };
}

/* -------------------------------------------------------------------------- */
/* Layout                                                                     */
/* -------------------------------------------------------------------------- */

function parseCellReference(ref: string): { column: number; row: number } | null {
  const match = /^([A-Za-z]+)(\d+)$/.exec(ref.trim());
  if (!match) return null;
  let column = 0;
  for (const letter of (match[1] ?? '').toUpperCase()) {
    column = column * 26 + (letter.charCodeAt(0) - 64);
  }
  const row = Number(match[2]);
  if (!Number.isFinite(row) || row < 1) return null;
  return { column: column - 1, row: row - 1 };
}

function parseMergeReference(ref: string): NormalizedMerge | null {
  const parts = ref.split(':').map((part) => part.trim()).filter(Boolean);
  if (parts.length < 1 || parts.length > 2) return null;
  const first = parseCellReference(parts[0] ?? '');
  if (!first) return null;
  const second = parts.length === 2 ? parseCellReference(parts[1] ?? '') : first;
  if (!second) return null;
  return {
    top: Math.min(first.row, second.row),
    left: Math.min(first.column, second.column),
    bottom: Math.max(first.row, second.row),
    right: Math.max(first.column, second.column),
  };
}

function isContentCell(cell: XlsxCell | undefined): boolean {
  return Boolean(cell && cell.type !== 'empty' && cell.value.trim() !== '');
}

function normalizeRows(sheet: XlsxSheet): NormalizedSheet {
  const maxOriginalColumn = sheet.rows.reduce(
    (max, row) => Math.max(max, row.length - 1),
    -1,
  );

  // Clip merges to the sheet bounds first so a hostile ref such as
  // A1:XFD1048576 cannot make the rectangle scans below unbounded.
  const clippedMerges: NormalizedMerge[] = [];
  for (const ref of sheet.merges ?? []) {
    const parsed = parseMergeReference(ref);
    if (!parsed) continue;
    const merge: NormalizedMerge = {
      top: Math.max(0, parsed.top),
      left: Math.max(0, parsed.left),
      bottom: Math.min(parsed.bottom, sheet.rows.length - 1),
      right: Math.min(parsed.right, maxOriginalColumn),
    };
    if (merge.top > merge.bottom || merge.left > merge.right) continue;
    if (merge.top === merge.bottom && merge.left === merge.right) continue;
    clippedMerges.push(merge);
  }

  // A merge only widens/heightens the table when some cell inside it has
  // content; an entirely empty merge adds no ink and is ignored.
  const relevantMerges = clippedMerges.filter((merge) => {
    for (let rowIndex = merge.top; rowIndex <= merge.bottom; rowIndex += 1) {
      const row = sheet.rows[rowIndex];
      if (!row) continue;
      for (let columnIndex = merge.left; columnIndex <= merge.right; columnIndex += 1) {
        if (isContentCell(row[columnIndex])) return true;
      }
    }
    return false;
  });

  const keptRowIndexes = new Set<number>();
  let firstColumn = Number.POSITIVE_INFINITY;
  let lastColumn = -1;
  const noteColumn = (column: number): void => {
    firstColumn = Math.min(firstColumn, column);
    lastColumn = Math.max(lastColumn, column);
  };

  sheet.rows.forEach((row, rowIndex) => {
    let hasContent = false;
    for (let index = 0; index < row.length; index += 1) {
      if (isContentCell(row[index])) {
        hasContent = true;
        noteColumn(index);
      }
    }
    if (hasContent) keptRowIndexes.add(rowIndex);
  });

  for (const merge of relevantMerges) {
    noteColumn(merge.left);
    noteColumn(merge.right);
    for (let rowIndex = merge.top; rowIndex <= merge.bottom; rowIndex += 1) {
      keptRowIndexes.add(rowIndex);
    }
  }

  if (keptRowIndexes.size === 0 || lastColumn < 0 || !Number.isFinite(firstColumn)) {
    return { rows: [], firstColumn: 0, merges: [] };
  }

  const keptRows = [...keptRowIndexes].sort((a, b) => a - b);
  const normalizedRowByOriginal = new Map(keptRows.map((rowIndex, index) => [rowIndex, index]));
  const columnCount = lastColumn - firstColumn + 1;
  const rows = keptRows.map((rowIndex) => {
    const row = sheet.rows[rowIndex] ?? [];
    const output: XlsxCell[] = [];
    for (let index = firstColumn; index <= lastColumn; index += 1) {
      output.push(row[index] ?? EMPTY_CELL);
    }
    return output;
  });

  // Remap merges into normalized coordinates. Overlapping ranges (which
  // Excel forbids, but hand-made files may contain) keep only the first.
  const merges: NormalizedMerge[] = [];
  const claimed = new Set<string>();
  for (const merge of relevantMerges) {
    const top = normalizedRowByOriginal.get(merge.top);
    const bottom = normalizedRowByOriginal.get(merge.bottom);
    if (top === undefined || bottom === undefined) continue;
    const mapped: NormalizedMerge = {
      top,
      bottom,
      left: Math.max(0, merge.left - firstColumn),
      right: Math.min(columnCount - 1, merge.right - firstColumn),
    };
    if (mapped.left > mapped.right || mapped.top > mapped.bottom) continue;
    let overlaps = false;
    for (let r = mapped.top; r <= mapped.bottom && !overlaps; r += 1) {
      for (let c = mapped.left; c <= mapped.right; c += 1) {
        if (claimed.has(`${r},${c}`)) {
          overlaps = true;
          break;
        }
      }
    }
    if (overlaps) continue;
    for (let r = mapped.top; r <= mapped.bottom; r += 1) {
      for (let c = mapped.left; c <= mapped.right; c += 1) claimed.add(`${r},${c}`);
    }
    merges.push(mapped);
  }

  return { rows, firstColumn, merges };
}

function naturalColumnWidths(
  sheet: XlsxSheet,
  firstColumn: number,
  columnCount: number,
  fontSize: number,
): number[] {
  const widths: number[] = [];
  for (let index = 0; index < columnCount; index += 1) {
    const raw = sheet.columnWidths?.[firstColumn + index] ?? DEFAULT_COLUMN_CHARS;
    const characters = raw > 0 ? raw : DEFAULT_COLUMN_CHARS;
    widths.push(clamp(characters * fontSize * 0.62, 30, 260));
  }
  return widths;
}

function buildSegments(widths: number[], availableWidth: number): ColumnSegment[] {
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (total <= availableWidth) {
    return [{ indexes: widths.map((_width, index) => index), widths }];
  }

  const segments: ColumnSegment[] = [];
  let indexes = [0];
  let currentWidth = widths[0];

  for (let index = 1; index < widths.length; index += 1) {
    if (currentWidth + widths[index] <= availableWidth || indexes.length === 1) {
      indexes.push(index);
      currentWidth += widths[index];
    } else {
      segments.push({ indexes, widths: indexes.map((column) => widths[column]) });
      indexes = [0, index];
      currentWidth = widths[0] + widths[index];
    }
  }
  segments.push({ indexes, widths: indexes.map((column) => widths[column]) });
  return segments;
}

function fitWidths(widths: number[], availableWidth: number): number[] {
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (total <= availableWidth) return widths;

  const scale = availableWidth / total;
  const minimum = Math.min(18, availableWidth / Math.max(1, widths.length));
  let fitted = widths.map((width) => Math.max(minimum, width * scale));
  const fittedTotal = fitted.reduce((sum, width) => sum + width, 0);
  if (fittedTotal > availableWidth) {
    fitted = fitted.map((width) => (width * availableWidth) / fittedTotal);
  }
  return fitted;
}

function truncateToWidth(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let value = text;
  while (value.length > 1 && font.widthOfTextAtSize(value, size) > maxWidth) {
    value = value.slice(0, -1);
  }
  return value;
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines: number,
): string[] {
  const paragraphs = text.replace(/\r\n?/g, '\n').split('\n');
  const lines: string[] = [];
  let truncated = false;

  for (const paragraph of paragraphs) {
    if (lines.length >= maxLines) {
      truncated = true;
      break;
    }
    const clean = paragraph.replace(/\s+/g, ' ').trim();
    if (!clean) {
      lines.push('');
      continue;
    }

    let line = '';
    for (const word of clean.split(' ')) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) {
        lines.push(line);
        line = '';
        if (lines.length >= maxLines) {
          truncated = true;
          break;
        }
      }
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let chunk = '';
        for (const character of word) {
          const next = chunk + character;
          if (chunk && font.widthOfTextAtSize(next, size) > maxWidth) {
            lines.push(chunk);
            chunk = character;
            if (lines.length >= maxLines) {
              truncated = true;
              break;
            }
          } else {
            chunk = next;
          }
        }
        if (truncated) break;
        line = chunk;
      } else {
        line = word;
      }
    }
    if (truncated) break;
    if (line || lines.length === 0) lines.push(line);
  }

  if (lines.length === 0) lines.push('');
  if (truncated) {
    lines.length = Math.min(lines.length, maxLines);
    const last = lines.length - 1;
    lines[last] = truncateToWidth(`${lines[last]}…`, font, size, maxWidth);
  }
  return lines;
}

function buildRowLayouts(
  rows: XlsxCell[][],
  indexes: number[],
  widths: number[],
  fontSize: number,
  fonts: EmbeddedFonts,
  merges: NormalizedMerge[],
  segmentIndex = 0,
): RowLayout[] {
  const anchorByKey = new Map<string, NormalizedMerge>();
  const coveredByKey = new Map<string, NormalizedMerge>();
  for (const merge of merges) {
    anchorByKey.set(`${merge.top},${merge.left}`, merge);
    for (let r = merge.top; r <= merge.bottom; r += 1) {
      for (let c = merge.left; c <= merge.right; c += 1) {
        if (r === merge.top && c === merge.left) continue;
        coveredByKey.set(`${r},${c}`, merge);
      }
    }
  }

  return rows.map((row, rowIndex) => {
    const header = rowIndex === 0;
    const cells = indexes.map((columnIndex, position) => {
      const coveredMerge = coveredByKey.get(`${rowIndex},${columnIndex}`);
      if (coveredMerge) {
        return {
          lines: [] as string[],
          align: 'left' as const,
          covered: true,
          spanCols: 0,
          spanRows: coveredMerge.bottom - coveredMerge.top + 1,
          mergeBottom: coveredMerge.bottom,
        };
      }

      // Anchor (or ordinary) cell: span only as far as this column segment
      // stays contiguous inside the merge, so a merge crossing a page-column
      // split is clipped rather than overflowing the segment.
      const merge = anchorByKey.get(`${rowIndex},${columnIndex}`);
      // Continuation segments repeat column 0 for orientation. A horizontal
      // merge anchored there was already drawn on the first segment, so
      // suppress its clipped re-render instead of repeating a truncated title.
      if (
        merge &&
        segmentIndex > 0 &&
        position === 0 &&
        columnIndex === 0 &&
        merge.right > merge.left
      ) {
        return {
          lines: [] as string[],
          align: 'left' as const,
          covered: true,
          spanCols: 0,
          spanRows: merge.bottom - merge.top + 1,
          mergeBottom: merge.bottom,
        };
      }
      let spanCols = 1;
      if (merge) {
        while (position + spanCols < indexes.length) {
          const nextColumn = indexes[position + spanCols];
          const previousColumn = indexes[position + spanCols - 1];
          if (nextColumn === undefined || previousColumn === undefined) break;
          if (nextColumn !== previousColumn + 1) break;
          if (nextColumn < merge.left || nextColumn > merge.right) break;
          spanCols += 1;
        }
      }
      const spanWidth = widths
        .slice(position, position + spanCols)
        .reduce((sum, width) => sum + width, 0);

      const cell = row[columnIndex] ?? EMPTY_CELL;
      const text = cell.type === 'empty' ? '' : cell.value;
      const lines = text
        ? wrapText(
            text,
            header ? fonts.bold : fonts.regular,
            fontSize,
            Math.max(8, spanWidth - 6),
            merge ? 12 : header ? 3 : 12,
          )
        : [];
      const align: 'left' | 'right' =
        !header && (cell.type === 'number' || cell.type === 'date') ? 'right' : 'left';
      return {
        lines,
        align,
        spanCols,
        spanRows: merge ? merge.bottom - merge.top + 1 : 1,
        ...(merge ? { mergeBottom: merge.bottom } : {}),
      };
    });

    const lineCount = Math.max(1, ...cells.map((cell) => cell.lines.length));
    const height = Math.min(
      160,
      Math.max(header ? 18 : 14, lineCount * fontSize * 1.25 + 5),
    );
    return { cells, height, header, sourceRow: rowIndex };
  });
}

function planSheet(
  sheet: XlsxSheet,
  pageSize: { width: number; height: number },
  orientation: 'auto' | 'portrait' | 'landscape',
  fonts: EmbeddedFonts,
): SheetPlan {
  const normalized = normalizeRows(sheet);
  if (normalized.rows.length === 0) {
    return {
      name: sheet.name,
      width: pageSize.width,
      height: pageSize.height,
      fontSize: 9,
      pages: [],
      empty: true,
    };
  }

  const columnCount = normalized.rows[0].length;
  const fontSize = clamp(10 - Math.max(0, columnCount - 4) * 0.4, 7, 10);
  const natural = naturalColumnWidths(sheet, normalized.firstColumn, columnCount, fontSize);
  const portraitAvailable = pageSize.width - MARGIN * 2;
  const naturalTotal = natural.reduce((sum, width) => sum + width, 0);
  const landscape =
    orientation === 'landscape' ||
    (orientation === 'auto' && (columnCount > 6 || naturalTotal > portraitAvailable));

  const width = landscape ? pageSize.height : pageSize.width;
  const height = landscape ? pageSize.width : pageSize.height;
  const availableWidth = width - MARGIN * 2;
  const availableHeight = height - MARGIN * 2 - FOOTER_SPACE;

  const segments = buildSegments(natural, availableWidth);
  const pages: PagePlan[] = [];

  for (const [segmentIndex, rawSegment] of segments.entries()) {
    const segment: ColumnSegment = {
      indexes: rawSegment.indexes,
      widths: fitWidths(rawSegment.widths, availableWidth),
    };
    const rowLayouts = buildRowLayouts(
      normalized.rows,
      segment.indexes,
      segment.widths,
      fontSize,
      fonts,
      normalized.merges,
      segmentIndex,
    );
    const header = rowLayouts[0];
    const dataRows = rowLayouts.slice(1);

    // Row-spanning merges should not be split across pages when the whole
    // block fits on one page; an oversized block falls back to clipping.
    const verticalMerges = normalized.merges.filter((merge) => merge.bottom > merge.top);
    const blockFitsOnPage = (merge: NormalizedMerge): boolean => {
      let blockHeight = 0;
      for (let r = merge.top; r <= merge.bottom; r += 1) {
        blockHeight += rowLayouts[r]?.height ?? 0;
      }
      return blockHeight <= availableHeight - (merge.top === 0 ? 0 : header.height);
    };

    let currentRows: RowLayout[] = [header];
    let usedHeight = header.height;

    for (const row of dataRows) {
      const keepsMergeTogether = verticalMerges.some(
        (merge) =>
          row.sourceRow > merge.top &&
          row.sourceRow <= merge.bottom &&
          blockFitsOnPage(merge) &&
          currentRows.some((current) => current.sourceRow === merge.top),
      );
      if (
        currentRows.length > 1 &&
        usedHeight + row.height > availableHeight &&
        !keepsMergeTogether
      ) {
        pages.push({ segment, rows: currentRows });
        currentRows = [header];
        usedHeight = header.height;
      }
      currentRows.push(row);
      usedHeight += row.height;
    }
    pages.push({ segment, rows: currentRows });
  }

  return { name: sheet.name, width, height, fontSize, pages, empty: false };
}

/* -------------------------------------------------------------------------- */
/* Drawing                                                                    */
/* -------------------------------------------------------------------------- */

function drawFooter(
  page: PDFPage,
  plan: SheetPlan,
  pageNumber: number,
  total: number,
  fonts: EmbeddedFonts,
  gray: PdfColor,
): void {
  const size = 7.5;
  const maxNameWidth = plan.width - MARGIN * 2 - 90;
  let name = plan.name;
  while (name.length > 1 && fonts.regular.widthOfTextAtSize(name, size) > maxNameWidth) {
    name = name.slice(0, -1);
  }
  if (name !== plan.name) name = `${name}…`;

  page.drawText(name, { x: MARGIN, y: 18, size, font: fonts.regular, color: gray });
  const label = `Page ${pageNumber} of ${total}`;
  const labelWidth = fonts.regular.widthOfTextAtSize(label, size);
  page.drawText(label, {
    x: plan.width - MARGIN - labelWidth,
    y: 18,
    size,
    font: fonts.regular,
    color: gray,
  });
}

function drawSheetPage(
  page: PDFPage,
  plan: SheetPlan,
  pagePlan: PagePlan | null,
  pageNumber: number,
  total: number,
  fonts: EmbeddedFonts,
  gridlines: boolean,
  colors: { ink: PdfColor; grid: PdfColor; header: PdfColor; muted: PdfColor },
): void {
  if (!pagePlan) {
    page.drawText('This sheet is empty.', {
      x: MARGIN,
      y: plan.height - MARGIN - 12,
      size: 11,
      font: fonts.regular,
      color: colors.muted,
    });
    drawFooter(page, plan, pageNumber, total, fonts, colors.muted);
    return;
  }

  let top = plan.height - MARGIN;
  for (const row of pagePlan.rows) {
    const bottom = top - row.height;
    let x = MARGIN;

    for (let index = 0; index < pagePlan.segment.widths.length; index += 1) {
      const columnWidth = pagePlan.segment.widths[index] ?? 0;
      const cell = row.cells[index];

      // Covered merge cells contribute no text and no interior borders;
      // the anchor draws one rectangle over the whole merged area.
      if (cell?.covered) {
        x += columnWidth;
        continue;
      }

      const spanCols = Math.max(
        1,
        Math.min(cell?.spanCols ?? 1, pagePlan.segment.widths.length - index),
      );
      const spanWidth = pagePlan.segment.widths
        .slice(index, index + spanCols)
        .reduce((sum, width) => sum + width, 0);

      // Height clipped to the continuation rows actually on this page, so a
      // merge split by pagination cannot draw past the page's table area.
      let mergedHeight = row.height;
      if ((cell?.spanRows ?? 1) > 1 && cell?.mergeBottom !== undefined) {
        for (const later of pagePlan.rows) {
          if (later.sourceRow > row.sourceRow && later.sourceRow <= cell.mergeBottom) {
            mergedHeight += later.height;
          }
        }
      }
      const mergedBottom = top - mergedHeight;

      if (row.header || gridlines) {
        page.drawRectangle({
          x,
          y: mergedBottom,
          width: spanWidth,
          height: mergedHeight,
          ...(row.header ? { color: colors.header } : {}),
          ...(gridlines ? { borderColor: colors.grid, borderWidth: 0.5 } : {}),
        });
      }

      if (cell && cell.lines.length > 0) {
        const font = row.header ? fonts.bold : fonts.regular;
        const lineHeight = plan.fontSize * 1.25;
        for (let lineIndex = 0; lineIndex < cell.lines.length; lineIndex += 1) {
          const baseline = top - 3 - lineIndex * lineHeight - plan.fontSize * 0.82;
          if (baseline < mergedBottom + 1) break;
          const text = cell.lines[lineIndex];
          if (!text) continue;
          const textWidth = font.widthOfTextAtSize(text, plan.fontSize);
          const textX =
            cell.align === 'right' ? x + spanWidth - 3 - textWidth : x + 3;
          page.drawText(text, {
            x: Math.max(x + 2, textX),
            y: baseline,
            size: plan.fontSize,
            font,
            color: colors.ink,
          });
        }
      }
      x += columnWidth;
    }
    top = bottom;
  }

  drawFooter(page, plan, pageNumber, total, fonts, colors.muted);
}

/* -------------------------------------------------------------------------- */
/* Entry point                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Lays out each worksheet as a paginated table. Wide tables are split into
 * column groups with the first column repeated, and the header row is repeated
 * on every page.
 */
export type ExcelPdfResult = { bytes: Uint8Array; warnings: string[] };

/**
 * Converts a workbook to PDF and also returns the reader's warnings
 * (truncation at caps, plus formula cells with no cached value) so callers
 * can show them in the result note instead of silently losing data.
 */
export async function excelToPdfDetailed(
  file: File,
  options: ExcelPdfOptions = {},
): Promise<ExcelPdfResult> {
  const workbook = await readXlsx(file);
  if (workbook.sheets.length === 0) {
    throw new PdfError('This workbook has no sheets to convert.', 'empty');
  }

  const fontBytes = await loadFontBytes(options.fontBytes);
  const [pdfLib, fontkitModule] = await Promise.all([
    import('pdf-lib'),
    import('@pdf-lib/fontkit'),
  ]);
  const { PDFDocument, rgb } = pdfLib;
  const fontkit =
    (fontkitModule as unknown as { default?: unknown }).default ?? fontkitModule;

  const document = await PDFDocument.create();
  document.registerFontkit(
    fontkit as unknown as Parameters<typeof document.registerFontkit>[0],
  );
  const regular = await document.embedFont(fontBytes.regular, { subset: true });
  const bold = await document.embedFont(fontBytes.bold, { subset: true });
  const fonts: EmbeddedFonts = { regular, bold };

  const pageSize = PAGE_SIZES[options.pageSize ?? 'a4'];
  const orientation = options.orientation ?? 'auto';
  const gridlines = options.gridlines ?? true;
  const plans = workbook.sheets.map((sheet) => planSheet(sheet, pageSize, orientation, fonts));

  const totalPages = plans.reduce(
    (sum, plan) => sum + Math.max(1, plan.pages.length),
    0,
  );
  if (totalPages > MAX_PAGES) {
    throw new PdfError(
      `This workbook would produce more than ${MAX_PAGES} pages. Split it into smaller workbooks and try again.`,
      'too-large',
    );
  }

  const colors = {
    ink: rgb(0.07, 0.09, 0.12),
    grid: rgb(0.8, 0.82, 0.85),
    header: rgb(0.95, 0.96, 0.97),
    muted: rgb(0.42, 0.45, 0.5),
  };

  for (const plan of plans) {
    const count = Math.max(1, plan.pages.length);
    if (plan.empty || plan.pages.length === 0) {
      const page = document.addPage([plan.width, plan.height]);
      drawSheetPage(page, plan, null, 1, 1, fonts, gridlines, colors);
      continue;
    }
    for (let index = 0; index < plan.pages.length; index += 1) {
      const page = document.addPage([plan.width, plan.height]);
      drawSheetPage(page, plan, plan.pages[index], index + 1, count, fonts, gridlines, colors);
    }
  }

  const title = file.name.replace(/\.(xlsx|xlsm)$/i, '').trim() || 'Spreadsheet';
  return { bytes: await sealPdf(document, title), warnings: workbook.warnings ?? [] };
}

export async function excelToPdf(file: File, options: ExcelPdfOptions = {}): Promise<Uint8Array> {
  return (await excelToPdfDetailed(file, options)).bytes;
}
