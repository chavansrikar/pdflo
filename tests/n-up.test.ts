import { degrees, PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  buildCells,
  getGrid,
  nUpPdf,
  placePageInCell,
  resolveSheetSize,
  type NUpOptions,
} from '@/lib/pdf/n-up';
import type { PdfInput } from '@/types/pdf';

async function buildPdf(
  pageCount: number,
  size: [number, number] = [595.28, 841.89],
  rotateFirst = 0,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pageCount; index += 1) {
    const page = document.addPage(size);
    page.drawRectangle({ x: 20, y: 20, width: 40, height: 40 });
    if (index === 0 && rotateFirst) page.setRotation(degrees(rotateFirst));
  }
  return document.save();
}

function input(data: Uint8Array): PdfInput {
  return { name: 'fixture.pdf', data };
}

const BASE_OPTIONS: NUpOptions = {
  pagesPerSheet: 4,
  orientation: 'portrait',
  pageSize: 'a4',
  margin: 12,
  border: true,
};

describe('getGrid', () => {
  it('maps presets to row-major grids for each orientation', () => {
    expect(getGrid(2, 'portrait')).toEqual({ columns: 1, rows: 2 });
    expect(getGrid(2, 'landscape')).toEqual({ columns: 2, rows: 1 });
    expect(getGrid(4, 'portrait')).toEqual({ columns: 2, rows: 2 });
    expect(getGrid(6, 'portrait')).toEqual({ columns: 2, rows: 3 });
    expect(getGrid(6, 'landscape')).toEqual({ columns: 3, rows: 2 });
    expect(getGrid(9, 'portrait')).toEqual({ columns: 3, rows: 3 });
  });
});

describe('resolveSheetSize', () => {
  it('uses A4 and Letter dimensions in both orientations', () => {
    expect(resolveSheetSize({ pageSize: 'a4', orientation: 'portrait' }, 0, 0)).toEqual({
      width: 595.28,
      height: 841.89,
    });
    expect(resolveSheetSize({ pageSize: 'a4', orientation: 'landscape' }, 0, 0)).toEqual({
      width: 841.89,
      height: 595.28,
    });
    expect(resolveSheetSize({ pageSize: 'letter', orientation: 'portrait' }, 0, 0)).toEqual({
      width: 612,
      height: 792,
    });
  });

  it('keeps the first page dimensions for the source option, then applies orientation', () => {
    expect(resolveSheetSize({ pageSize: 'source', orientation: 'portrait' }, 300, 500)).toEqual({
      width: 300,
      height: 500,
    });
    expect(resolveSheetSize({ pageSize: 'source', orientation: 'landscape' }, 300, 500)).toEqual({
      width: 500,
      height: 300,
    });
  });
});

describe('buildCells', () => {
  it('builds row-major cells from the top-left with equal sizes', () => {
    const cells = buildCells({
      sheetWidth: 100,
      sheetHeight: 200,
      columns: 2,
      rows: 2,
      margin: 10,
    });
    expect(cells).toEqual([
      { x: 10, y: 100, width: 40, height: 90 },
      { x: 50, y: 100, width: 40, height: 90 },
      { x: 10, y: 10, width: 40, height: 90 },
      { x: 50, y: 10, width: 40, height: 90 },
    ]);
  });

  it('rejects an empty grid', () => {
    expect(() =>
      buildCells({ sheetWidth: 100, sheetHeight: 100, columns: 0, rows: 1, margin: 0 }),
    ).toThrow(/at least one row/i);
  });
});

describe('placePageInCell', () => {
  const cell = { x: 0, y: 0, width: 100, height: 100 };

  it('centers a landscape page in a square cell without changing its ratio', () => {
    const placement = placePageInCell({ cell, sourceWidth: 200, sourceHeight: 100 });
    expect(placement).toEqual({
      x: 0,
      y: 25,
      width: 100,
      height: 50,
      rotation: 0,
      box: { x: 0, y: 25, width: 100, height: 50 },
    });
  });

  it('swaps draw dimensions and shifts the anchor for rotated pages', () => {
    const rotated90 = placePageInCell({
      cell,
      sourceWidth: 200,
      sourceHeight: 100,
      rotation: 90,
    });
    expect(rotated90).toMatchObject({
      x: 75,
      y: 0,
      width: 100,
      height: 50,
      rotation: 90,
      box: { x: 25, y: 0, width: 50, height: 100 },
    });

    const rotated270 = placePageInCell({
      cell,
      sourceWidth: 200,
      sourceHeight: 100,
      rotation: 270,
    });
    expect(rotated270).toMatchObject({
      x: 25,
      y: 100,
      width: 100,
      height: 50,
      rotation: 270,
      box: { x: 25, y: 0, width: 50, height: 100 },
    });
  });

  it('keeps the visible box inside the cell for every rotation and padding', () => {
    for (const rotation of [0, 90, 180, 270]) {
      const placement = placePageInCell({
        cell,
        sourceWidth: 300,
        sourceHeight: 500,
        rotation,
        padding: 3,
      });
      expect(placement.box.x).toBeGreaterThanOrEqual(cell.x);
      expect(placement.box.y).toBeGreaterThanOrEqual(cell.y);
      expect(placement.box.x + placement.box.width).toBeLessThanOrEqual(cell.x + cell.width);
      expect(placement.box.y + placement.box.height).toBeLessThanOrEqual(cell.y + cell.height);
    }
  });
});

describe('nUpPdf', () => {
  it('puts four A4 pages on each sheet and creates two sheets for five pages', async () => {
    const source = await buildPdf(5);
    const output = await nUpPdf(input(source), BASE_OPTIONS);
    const document = await PDFDocument.load(output);

    expect(document.getPageCount()).toBe(2);
    const { width, height } = document.getPage(0).getSize();
    expect(width).toBeCloseTo(595.28, 2);
    expect(height).toBeCloseTo(841.89, 2);
  });

  it('uses a landscape sheet for landscape 2-up', async () => {
    const source = await buildPdf(5);
    const output = await nUpPdf(input(source), {
      ...BASE_OPTIONS,
      pagesPerSheet: 2,
      orientation: 'landscape',
    });
    const document = await PDFDocument.load(output);

    expect(document.getPageCount()).toBe(3);
    const { width, height } = document.getPage(0).getSize();
    expect(width).toBeCloseTo(841.89, 2);
    expect(height).toBeCloseTo(595.28, 2);
  });

  it('matches the first page size when asked', async () => {
    const source = await buildPdf(3, [300, 500]);
    const output = await nUpPdf(input(source), {
      ...BASE_OPTIONS,
      pageSize: 'source',
      pagesPerSheet: 2,
    });
    const document = await PDFDocument.load(output);

    expect(document.getPageCount()).toBe(2);
    const { width, height } = document.getPage(0).getSize();
    expect(width).toBeCloseTo(300, 2);
    expect(height).toBeCloseTo(500, 2);
  });

  it('handles a rotated source page without throwing', async () => {
    const source = await buildPdf(2, [300, 500], 90);
    const output = await nUpPdf(input(source), { ...BASE_OPTIONS, pagesPerSheet: 2 });
    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(1);
  });
});
