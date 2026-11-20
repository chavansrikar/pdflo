import { PDFDocument, degrees, rgb } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { MAX_TOTAL_PAGES, PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export const N_UP_PRESETS = [2, 4, 6, 9] as const;
export type NUpPreset = (typeof N_UP_PRESETS)[number];
export type NUpOrientation = 'portrait' | 'landscape';
export type NUpPageSize = 'a4' | 'letter' | 'source';

export type NUpOptions = {
  pagesPerSheet: NUpPreset;
  orientation: NUpOrientation;
  pageSize: NUpPageSize;
  /** Sheet margin in PDF points; the same gap is used between cells. */
  margin: number;
  border: boolean;
};

export type GridLayout = {
  columns: number;
  rows: number;
};

export type NUpCell = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type NUpPlacement = {
  /** Draw anchor passed to pdf-lib. */
  x: number;
  y: number;
  /** Draw size before rotation. */
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
  /** Visible bounding box after rotation, used for borders. */
  box: NUpCell;
};

const PORTRAIT_GRIDS: Record<NUpPreset, GridLayout> = {
  2: { columns: 1, rows: 2 },
  4: { columns: 2, rows: 2 },
  6: { columns: 2, rows: 3 },
  9: { columns: 3, rows: 3 },
};

const LANDSCAPE_GRIDS: Record<NUpPreset, GridLayout> = {
  2: { columns: 2, rows: 1 },
  4: { columns: 2, rows: 2 },
  6: { columns: 3, rows: 2 },
  9: { columns: 3, rows: 3 },
};

const SHEET_SIZES: Record<Exclude<NUpPageSize, 'source'>, { width: number; height: number }> = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
};

export function getGrid(pagesPerSheet: NUpPreset, orientation: NUpOrientation): GridLayout {
  return orientation === 'portrait'
    ? PORTRAIT_GRIDS[pagesPerSheet]
    : LANDSCAPE_GRIDS[pagesPerSheet];
}

/**
 * Chooses the output sheet size. `source` keeps the first page's dimensions;
 * orientation then rotates that sheet to portrait or landscape.
 */
export function resolveSheetSize(
  options: Pick<NUpOptions, 'pageSize' | 'orientation'>,
  sourceWidth: number,
  sourceHeight: number,
): { width: number; height: number } {
  const base =
    options.pageSize === 'source'
      ? { width: sourceWidth, height: sourceHeight }
      : SHEET_SIZES[options.pageSize];
  const long = Math.max(base.width, base.height);
  const short = Math.min(base.width, base.height);
  return options.orientation === 'landscape'
    ? { width: long, height: short }
    : { width: short, height: long };
}

/** Builds row-major cells, starting at the top-left of the sheet. */
export function buildCells({
  sheetWidth,
  sheetHeight,
  columns,
  rows,
  margin,
}: {
  sheetWidth: number;
  sheetHeight: number;
  columns: number;
  rows: number;
  margin: number;
}): NUpCell[] {
  if (columns < 1 || rows < 1) {
    throw new RangeError('The sheet grid needs at least one row and one column.');
  }
  const safeMargin = Math.max(0, margin);
  const usableWidth = Math.max(1, sheetWidth - safeMargin * 2);
  const usableHeight = Math.max(1, sheetHeight - safeMargin * 2);
  const cellWidth = usableWidth / columns;
  const cellHeight = usableHeight / rows;
  const cells: NUpCell[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      cells.push({
        x: safeMargin + column * cellWidth,
        y: sheetHeight - safeMargin - (row + 1) * cellHeight,
        width: cellWidth,
        height: cellHeight,
      });
    }
  }

  return cells;
}

function normalizeRotation(value: number): 0 | 90 | 180 | 270 {
  const normalized = ((Math.round(value / 90) * 90) % 360 + 360) % 360;
  return normalized as 0 | 90 | 180 | 270;
}

/**
 * Fits a source page inside a cell, preserving aspect ratio, and returns the
 * anchor pdf-lib needs when the page has a non-zero rotation. Rotating a page
 * with pdf-lib happens around the draw anchor, so the anchor shifts to keep the
 * visible box inside the cell.
 */
export function placePageInCell({
  cell,
  sourceWidth,
  sourceHeight,
  rotation = 0,
  padding = 0,
}: {
  cell: NUpCell;
  sourceWidth: number;
  sourceHeight: number;
  rotation?: number;
  padding?: number;
}): NUpPlacement {
  const angle = normalizeRotation(rotation);
  const swapped = angle === 90 || angle === 270;
  const displayWidth = Math.max(1, swapped ? sourceHeight : sourceWidth);
  const displayHeight = Math.max(1, swapped ? sourceWidth : sourceHeight);
  const availableWidth = Math.max(1, cell.width - padding * 2);
  const availableHeight = Math.max(1, cell.height - padding * 2);
  const scale = Math.min(availableWidth / displayWidth, availableHeight / displayHeight);
  const boxWidth = displayWidth * scale;
  const boxHeight = displayHeight * scale;
  const offsetX = cell.x + (cell.width - boxWidth) / 2;
  const offsetY = cell.y + (cell.height - boxHeight) / 2;
  const box = { x: offsetX, y: offsetY, width: boxWidth, height: boxHeight };

  switch (angle) {
    case 90:
      return {
        x: offsetX + boxWidth,
        y: offsetY,
        width: boxHeight,
        height: boxWidth,
        rotation: 90,
        box,
      };
    case 180:
      return {
        x: offsetX + boxWidth,
        y: offsetY + boxHeight,
        width: boxWidth,
        height: boxHeight,
        rotation: 180,
        box,
      };
    case 270:
      return {
        x: offsetX,
        y: offsetY + boxHeight,
        width: boxHeight,
        height: boxWidth,
        rotation: 270,
        box,
      };
    default:
      return {
        x: offsetX,
        y: offsetY,
        width: boxWidth,
        height: boxHeight,
        rotation: 0,
        box,
      };
  }
}

/**
 * Places 2, 4, 6, or 9 source pages on each output sheet. Visible page content
 * is embedded without rasterizing, so text stays sharp and the file stays small.
 */
export async function nUpPdf(input: PdfInput, options: NUpOptions): Promise<Uint8Array> {
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');
  if (pageCount > MAX_TOTAL_PAGES) {
    throw new RangeError(`This tool handles up to ${MAX_TOTAL_PAGES} pages at once.`);
  }

  const grid = getGrid(options.pagesPerSheet, options.orientation);
  const perSheet = grid.columns * grid.rows;
  const firstCrop = source.getPage(0).getCropBox();
  const sheet = resolveSheetSize(options, firstCrop.width, firstCrop.height);
  const cells = buildCells({
    sheetWidth: sheet.width,
    sheetHeight: sheet.height,
    columns: grid.columns,
    rows: grid.rows,
    margin: options.margin,
  });

  const output = await PDFDocument.create();
  const sheetCount = Math.ceil(pageCount / perSheet);

  for (let sheetIndex = 0; sheetIndex < sheetCount; sheetIndex += 1) {
    const outputPage = output.addPage([sheet.width, sheet.height]);

    for (let cellIndex = 0; cellIndex < perSheet; cellIndex += 1) {
      const sourceIndex = sheetIndex * perSheet + cellIndex;
      if (sourceIndex >= pageCount) break;

      const sourcePage = source.getPage(sourceIndex);
      const crop = sourcePage.getCropBox();
      const embedded = await output.embedPage(sourcePage, {
        left: crop.x,
        bottom: crop.y,
        right: crop.x + crop.width,
        top: crop.y + crop.height,
      });
      const placement = placePageInCell({
        cell: cells[cellIndex]!,
        sourceWidth: crop.width,
        sourceHeight: crop.height,
        rotation: sourcePage.getRotation().angle,
        padding: options.border ? 3 : 0,
      });

      if (options.border) {
        outputPage.drawRectangle({
          x: placement.box.x,
          y: placement.box.y,
          width: placement.box.width,
          height: placement.box.height,
          borderColor: rgb(0.74, 0.78, 0.8),
          borderWidth: 0.5,
        });
      }

      outputPage.drawPage(embedded, {
        x: placement.x,
        y: placement.y,
        width: placement.width,
        height: placement.height,
        rotate: degrees(placement.rotation),
      });
    }
  }

  return sealPdf(output, `${safeBaseName(input.name)} — n-up`);
}
