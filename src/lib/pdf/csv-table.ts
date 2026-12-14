import type { PDFFont, PDFPage } from 'pdf-lib';
import type { PdfInput, ProgressCallback } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { PdfError } from './errors';
import { sealPdf } from './io';
import './promise-try-polyfill';

type PdfJsModule = typeof import('pdfjs-dist');
type PositionedItem = { x: number; y: number; width: number; height: number; text: string };

const MIN_COLUMN_GAP = 8;
const COLUMN_QUANTUM = 4;
const MAX_TABLE_PAGES = 100;

/** Standard PDF fonts are WinAnsi: flatten whitespace and drop unsupported glyphs. */
function cleanCell(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[^\x20-\x7E\xA0-\xFF]+/g, '?');
}

let pdfjsPromise: Promise<PdfJsModule> | null = null;

async function getPdfjs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((module) => {
      module.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      return module;
    });
  }
  return pdfjsPromise;
}

function clusterRows(items: PositionedItem[], tolerance: number): PositionedItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: PositionedItem[][] = [];
  let current: PositionedItem[] = [];
  let baseline = 0;

  for (const item of sorted) {
    if (!current.length || Math.abs(item.y - baseline) <= tolerance) {
      current.push(item);
      baseline = current.length === 1 ? item.y : (baseline * (current.length - 1) + item.y) / current.length;
    } else {
      rows.push(current);
      current = [item];
      baseline = item.y;
    }
  }
  if (current.length) rows.push(current);
  return rows.map((row) => row.sort((a, b) => a.x - b.x));
}

/**
 * Find x positions where a gap appears on several rows. These become column
 * separators; single-column text produces no boundaries.
 */
function findColumnBoundaries(rows: PositionedItem[][]): number[] {
  const votes = new Map<number, number>();
  for (const row of rows) {
    for (let index = 1; index < row.length; index += 1) {
      const previous = row[index - 1]!;
      const next = row[index]!;
      const previousEnd = previous.x + previous.width;
      const gap = next.x - previousEnd;
      if (gap < MIN_COLUMN_GAP || gap > 500) continue;
      const key = Math.round(((previousEnd + next.x) / 2) / COLUMN_QUANTUM) * COLUMN_QUANTUM;
      votes.set(key, (votes.get(key) ?? 0) + 1);
    }
  }
  const needed = rows.length <= 1 ? 1 : Math.max(2, Math.ceil(rows.length * 0.4));
  return [...votes.entries()]
    .filter(([, count]) => count >= needed)
    .map(([position]) => position)
    .sort((a, b) => a - b);
}

function cellsForRow(row: PositionedItem[], boundaries: number[]): string[] {
  const columns: PositionedItem[][] = Array.from({ length: boundaries.length + 1 }, () => []);
  for (const item of row) {
    if (!item.text.trim()) continue;
    let column = 0;
    for (const boundary of boundaries) {
      if (item.x >= boundary) column += 1;
    }
    columns[Math.min(column, boundaries.length)]!.push(item);
  }

  return columns.map((items) => {
    let result = '';
    let previousEnd: number | null = null;
    for (const item of items) {
      if (
        previousEnd !== null &&
        item.x - previousEnd > 1.5 &&
        !/\s$/.test(result) &&
        !/^\s/.test(item.text)
      ) {
        result += ' ';
      }
      result += item.text;
      previousEnd = item.x + item.width;
    }
    return result.replace(/\s+/g, ' ').trim();
  });
}

export type ExtractPdfTableOptions = {
  /** One-based page numbers. Omit to read every page. */
  pages?: number[];
  /** Plain text lines from extractPdfText, used when no positioned table is found. */
  fallbackPages?: string[];
};

/**
 * Reads the positioned text layer with pdf.js and groups it into table-like
 * rows and columns. This is text-first, not a layout-perfect Excel import:
 * merged cells, rotated text, and graphics-only tables will not be recovered.
 */
export async function extractPdfTable(
  input: PdfInput,
  options: ExtractPdfTableOptions = {},
  onProgress?: ProgressCallback,
): Promise<string[][]> {
  const pdfjs = await getPdfjs();
  let document;
  try {
    document = await pdfjs.getDocument({
      data: new Uint8Array(input.data),
      useSystemFonts: true,
      verbosity: 0,
    }).promise;
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'PasswordException') {
      throw new PdfError(
        'This PDF is password-protected. Remove the password with the app that created it, then try again.',
        'encrypted',
      );
    }
    throw new PdfError('This PDF could not be read for table extraction. It may be damaged.', 'invalid');
  }

  const total = document.numPages;
  if (!total) {
    await document.loadingTask.destroy();
    throw new PdfError('This PDF has no pages.', 'empty');
  }

  const pageNumbers = options.pages?.length
    ? [...new Set(options.pages.filter((page) => Number.isInteger(page) && page >= 1 && page <= total))]
    : Array.from({ length: total }, (_, index) => index + 1);
  if (!pageNumbers.length) {
    await document.loadingTask.destroy();
    throw new RangeError(`Choose pages between 1 and ${total}.`);
  }
  if (pageNumbers.length > MAX_TABLE_PAGES) {
    await document.loadingTask.destroy();
    throw new RangeError(`Convert ${MAX_TABLE_PAGES} pages or fewer at a time.`);
  }

  const rows: string[][] = [];
  try {
    for (let index = 0; index < pageNumbers.length; index += 1) {
      const page = await document.getPage(pageNumbers[index]!);
      const content = await page.getTextContent();
      const items: PositionedItem[] = [];
      for (const entry of content.items) {
        const item = entry as {
          str?: string;
          transform?: number[];
          width?: number;
          height?: number;
        };
        const text = item.str ?? '';
        if (!text.trim()) continue;
        const transform = item.transform ?? [1, 0, 0, 1, 0, 0];
        items.push({
          x: transform[4] ?? 0,
          y: transform[5] ?? 0,
          width: item.width ?? text.length * 5,
          height: item.height ?? 10,
          text,
        });
      }

      const typicalHeight = items.length
        ? items.reduce((sum, item) => sum + item.height, 0) / items.length
        : 10;
      const tolerance = Math.min(6, Math.max(2.5, typicalHeight * 0.4));
      const clustered = clusterRows(items, tolerance);
      const boundaries = findColumnBoundaries(clustered);
      for (const row of clustered) {
        const cells = cellsForRow(row, boundaries);
        while (cells.length < boundaries.length + 1) cells.push('');
        if (cells.some((cell) => cell)) rows.push(cells);
      }

      page.cleanup();
      onProgress?.(index + 1, pageNumbers.length);
    }
  } finally {
    await document.loadingTask.destroy();
  }

  if (!rows.length && options.fallbackPages?.length) {
    for (const page of options.fallbackPages) {
      for (const line of page.split('\n')) {
        if (line.trim()) rows.push([line.trim()]);
      }
    }
  }
  return rows;
}

export type CsvToPdfOptions = {
  pageSize: 'a4' | 'letter';
  margin: number;
  fontSize: number;
  headerRow: boolean;
};

const PAGE_SIZES: Record<CsvToPdfOptions['pageSize'], [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

/** Fit a cell into its column, adding "..." when it is too long. */
function truncateCell(text: string, font: PDFFont, size: number, maxWidth: number): string {
  const clean = cleanCell(text);
  if (!clean) return '';
  if (font.widthOfTextAtSize(clean, size) <= maxWidth) return clean;

  const suffix = '...';
  const target = maxWidth - font.widthOfTextAtSize(suffix, size);
  if (target <= 0) return '';
  let end = clean.length;
  while (end > 0 && font.widthOfTextAtSize(clean.slice(0, end), size) > target) end -= 1;
  return `${clean.slice(0, end).trimEnd()}${suffix}`;
}

/**
 * Draws a paginated, text-first table from CSV rows. No formulas, styles,
 * merged cells, or spreadsheet features are interpreted.
 */
export async function csvToPdf(rows: string[][], options: CsvToPdfOptions): Promise<Uint8Array> {
  if (!rows.length) throw new PdfError('This CSV has no rows to convert.', 'empty');

  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const document = await PDFDocument.create();
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const [pageWidth, pageHeight] = PAGE_SIZES[options.pageSize];
  const margin = Math.min(96, Math.max(18, Math.round(options.margin)));
  const fontSize = Math.min(14, Math.max(6, Math.round(options.fontSize)));
  const availableWidth = pageWidth - margin * 2;
  if (availableWidth <= 40) throw new RangeError('The margin is too large for this page size.');

  const columnCount = Math.max(...rows.map((row) => row.length), 1);
  const rawWeights = Array.from({ length: columnCount }, (_, column) => {
    let longest = 0;
    for (const row of rows) {
      const value = cleanCell(row[column] ?? '');
      longest = Math.max(longest, regular.widthOfTextAtSize(value, fontSize));
    }
    return Math.min(availableWidth * 0.4, Math.max(48, longest + 12));
  });
  const weightTotal = rawWeights.reduce((sum, weight) => sum + weight, 0);
  const columnWidths = rawWeights.map((weight) => (weight / weightTotal) * availableWidth);
  const rowHeight = fontSize * 1.55;
  const header = options.headerRow && rows.length > 1 ? rows[0]! : null;

  let page: PDFPage = document.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const newPage = (): void => {
    page = document.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
    if (header) drawRow(header, true);
  };

  function drawRow(row: string[], isHeader: boolean): void {
    const font = isHeader ? bold : regular;
    let x = margin;
    for (let column = 0; column < columnCount; column += 1) {
      const width = columnWidths[column]!;
      const value = truncateCell(row[column] ?? '', font, fontSize, width - 8);
      if (value) {
        page.drawText(value, {
          x: x + 4,
          y: y - fontSize,
          size: fontSize,
          font,
          color: rgb(0.09, 0.09, 0.08),
        });
      }
      x += width;
    }
    y -= rowHeight;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.5,
      color: rgb(0.85, 0.86, 0.84),
    });
  }

  if (header) drawRow(header, true);
  const body = header ? rows.slice(1) : rows;
  for (const row of body) {
    if (y - rowHeight < margin) newPage();
    drawRow(row, false);
  }

  return sealPdf(document, 'CSV to PDF');
}
