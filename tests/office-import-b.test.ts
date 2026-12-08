import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { excelToPdf } from '@/lib/convert/excel-to-pdf';
import { pptxToPdf } from '@/lib/convert/pptx-to-pdf';
import { buildPptxFromImages } from '@/lib/convert/pptx-writer';
import { readPptx } from '@/lib/convert/pptx-reader';
import { readXlsx } from '@/lib/convert/xlsx-reader';
import { buildXlsx } from '@/lib/convert/xlsx-writer';

const TINY_PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
);

async function workbookFile(): Promise<File> {
  const bytes = await buildXlsx([
    {
      name: 'Budget',
      rows: [
        ['Department', 'Owner', 'Q1', 'Q2', 'Q3', 'Q4'],
        ['Design', 'Ada', '1200', '1400', '1500', '1600'],
        ['Engineering', 'Grace', '3000', '3200', '3300', '3500'],
        ['Operations', 'Katherine', '900', '950', '1000', '1100'],
      ],
    },
    {
      name: 'Notes',
      rows: [['Prepared for the quarterly review'], ['All amounts in USD']],
    },
  ]);
  return new File([new Uint8Array(bytes)], 'budget.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

async function deckFile(): Promise<File> {
  const template = new Uint8Array(
    readFileSync(new URL('../public/templates/sheaf-16x9.pptx', import.meta.url)),
  );
  const bytes = await buildPptxFromImages([{ data: TINY_PNG, mime: 'image/png' }], template);
  return new File([new Uint8Array(bytes)], 'deck.pptx', {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

describe('readXlsx', () => {
  it('reads sheet names and cell text', async () => {
    const workbook = await readXlsx(await workbookFile());
    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['Budget', 'Notes']);
    expect(workbook.sheets[0]?.rows[0]?.map((cell) => cell.value)).toEqual([
      'Department',
      'Owner',
      'Q1',
      'Q2',
      'Q3',
      'Q4',
    ]);
    expect(workbook.sheets[1]?.rows[1]?.[0]?.value).toBe('All amounts in USD');
  });
});

describe('excelToPdf', () => {
  it('converts every sheet into at least one PDF page', async () => {
    const bytes = await excelToPdf(await workbookFile(), { pageSize: 'a4' });
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThanOrEqual(2);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
  });

  it('honours landscape orientation for wide tables', async () => {
    const bytes = await excelToPdf(await workbookFile(), {
      pageSize: 'a4',
      orientation: 'landscape',
    });
    const document = await PDFDocument.load(bytes);
    const page = document.getPage(0);
    expect(page.getWidth()).toBeCloseTo(841.89, 2);
    expect(page.getHeight()).toBeCloseTo(595.28, 2);
  });
});

describe('readPptx', () => {
  it('reads slides from a generated deck', async () => {
    const deck = await readPptx(await deckFile());
    expect(deck.slides).toHaveLength(1);
    expect(deck.slides[0]?.shapes.some((shape) => shape.kind === 'image')).toBe(true);
  });
});

describe('pptxToPdf', () => {
  it('converts a deck into slide-sized PDF pages', async () => {
    const bytes = await pptxToPdf(await deckFile());
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(1);
    const page = document.getPage(0);
    expect(page.getWidth()).toBeCloseTo(12192000 / 12700, 1);
    expect(page.getHeight()).toBeCloseTo(6858000 / 12700, 1);
  });

  it('explains that old .ppt files must be saved as .pptx', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'old.ppt');
    await expect(pptxToPdf(file)).rejects.toThrow(/save it as \.pptx/i);
  });
});
