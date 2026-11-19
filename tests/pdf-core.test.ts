import { Buffer } from 'node:buffer';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { mergePdfs } from '@/lib/pdf/merge';
import { splitPdf } from '@/lib/pdf/split';
import { organizePdf, type PageState } from '@/lib/pdf/organize';
import { addPageNumbers, type PageNumberOptions } from '@/lib/pdf/page-numbers';
import { addWatermark, type WatermarkOptions } from '@/lib/pdf/watermark';
import type { PdfInput } from '@/types/pdf';

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

/** Builds a PDF with the given number of A4 pages, each carrying Helvetica text. */
async function buildPdf(pageCount: number): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);

  for (let index = 0; index < pageCount; index += 1) {
    const page = document.addPage([A4_WIDTH, A4_HEIGHT]);
    page.drawText(`Fixture page ${index + 1}`, {
      x: 72,
      y: A4_HEIGHT - 100,
      size: 24,
      font,
    });
  }

  return document.save();
}

function input(name: string, data: Uint8Array): PdfInput {
  return { name, data };
}

/** Number of content streams attached to a page (a text layer adds one). */
function contentStreamCount(document: PDFDocument, pageIndex: number): number {
  const { Contents } = document.getPage(pageIndex).node.normalizedEntries();
  return Contents ? Contents.size() : 0;
}

/** Number of font resources referenced by a page. */
function fontResourceCount(document: PDFDocument, pageIndex: number): number {
  return document.getPage(pageIndex).node.normalizedEntries().Font.keys().length;
}

const PAGE_NUMBER_OPTIONS: PageNumberOptions = {
  position: 'bottom-center',
  format: 'page-n-of-total',
  startAt: 1,
  fontSize: 12,
  margin: 36,
  color: '#111827',
  skipFirst: false,
};

const WATERMARK_OPTIONS: WatermarkOptions = {
  text: 'CONFIDENTIAL',
  layout: 'diagonal',
  fontSize: 48,
  opacity: 0.3,
  color: '#B91C1C',
  pages: 'all',
};

describe('mergePdfs', () => {
  it('merges two PDFs and preserves page count and A4 dimensions', async () => {
    const first = await buildPdf(2);
    const second = await buildPdf(3);

    const merged = await mergePdfs([
      input('first.pdf', first),
      input('second.pdf', second),
    ]);

    expect(merged).toBeInstanceOf(Uint8Array);

    const document = await PDFDocument.load(merged);
    expect(document.getPageCount()).toBe(5);

    for (const page of document.getPages()) {
      expect(page.getWidth()).toBeCloseTo(A4_WIDTH, 2);
      expect(page.getHeight()).toBeCloseTo(A4_HEIGHT, 2);
    }
  });
});

describe('splitPdf', () => {
  it('creates one single-page PDF with a safe name for every page', async () => {
    const data = await buildPdf(4);
    const groups = [0, 1, 2, 3].map((pageIndex) => ({
      label: `page-${pageIndex + 1}`,
      pages: [pageIndex],
    }));

    const outputs = await splitPdf(input('fixture.pdf', data), groups);

    expect(outputs).toHaveLength(4);
    expect(outputs.map((output) => output.name)).toEqual([
      'fixture-page-1.pdf',
      'fixture-page-2.pdf',
      'fixture-page-3.pdf',
      'fixture-page-4.pdf',
    ]);
    expect(new Set(outputs.map((output) => output.name)).size).toBe(4);

    for (const output of outputs) {
      expect(output.name).toMatch(/^[\w .-]+\.pdf$/);
      expect(output.name).not.toMatch(/[\\/:*?"<>|]/);

      const document = await PDFDocument.load(output.data);
      expect(document.getPageCount()).toBe(1);
      const page = document.getPage(0);
      expect(page.getWidth()).toBeCloseTo(A4_WIDTH, 2);
      expect(page.getHeight()).toBeCloseTo(A4_HEIGHT, 2);
    }
  });

  it('sanitizes unsafe characters in the source name', async () => {
    const data = await buildPdf(2);
    const groups = [
      { label: 'page-1', pages: [0] },
      { label: 'page-2', pages: [1] },
    ];

    const outputs = await splitPdf(input('my:report.pdf', data), groups);

    expect(outputs.map((output) => output.name)).toEqual([
      'my-report-page-1.pdf',
      'my-report-page-2.pdf',
    ]);
  });
});

describe('organizePdf', () => {
  it('deletes, rotates, and reorders pages without mutating the input', async () => {
    const data = await buildPdf(4);
    const originalBytes = data.slice();

    // Page states are listed in output order: page 4 moves to the front,
    // page 2 is deleted, and page 1 stays second with a 90° rotation.
    const plan: PageState[] = [
      { source: 3, rotation: 0, deleted: false },
      { source: 0, rotation: 90, deleted: false },
      { source: 1, rotation: 0, deleted: true },
      { source: 2, rotation: 0, deleted: false },
    ];

    const output = await organizePdf(input('fixture.pdf', data), plan);

    const organized = await PDFDocument.load(output);
    expect(organized.getPageCount()).toBe(3);
    expect(organized.getPage(1)?.getRotation().angle).toBe(90);

    // The source bytes must still describe the untouched four-page document.
    const original = await PDFDocument.load(data);
    expect(original.getPageCount()).toBe(4);
    expect(original.getPages().map((page) => page.getRotation().angle)).toEqual([
      0, 0, 0, 0,
    ]);
    expect(Buffer.from(data).equals(Buffer.from(originalBytes))).toBe(true);
  });

  it('applies a 90° rotation to the first page', async () => {
    const data = await buildPdf(2);

    const output = await organizePdf(input('fixture.pdf', data), [
      { source: 0, rotation: 90, deleted: false },
      { source: 1, rotation: 0, deleted: false },
    ]);

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(2);
    expect(document.getPage(0)?.getRotation().angle).toBe(90);
  });
});

describe('addPageNumbers', () => {
  it('keeps every page and adds a text layer with a font resource', async () => {
    const data = await buildPdf(3);
    const original = await PDFDocument.load(data);

    const output = await addPageNumbers(input('fixture.pdf', data), PAGE_NUMBER_OPTIONS);
    const numbered = await PDFDocument.load(output);

    expect(numbered.getPageCount()).toBe(3);

    for (let index = 0; index < 3; index += 1) {
      const page = numbered.getPage(index);
      expect(page.getWidth()).toBeCloseTo(A4_WIDTH, 2);
      expect(page.getHeight()).toBeCloseTo(A4_HEIGHT, 2);

      // Every page gains a separate content stream for the drawn number.
      expect(contentStreamCount(numbered, index)).toBeGreaterThan(
        contentStreamCount(original, index),
      );
      expect(fontResourceCount(numbered, index)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('addWatermark', () => {
  it('watermarks both pages and changes the document bytes', async () => {
    const data = await buildPdf(2);
    const original = await PDFDocument.load(data);

    const output = await addWatermark(input('fixture.pdf', data), WATERMARK_OPTIONS);
    const watermarked = await PDFDocument.load(output);

    expect(watermarked.getPageCount()).toBe(2);
    expect(Buffer.from(output).equals(Buffer.from(data))).toBe(false);

    for (let index = 0; index < 2; index += 1) {
      expect(contentStreamCount(watermarked, index)).toBeGreaterThan(
        contentStreamCount(original, index),
      );
      expect(fontResourceCount(watermarked, index)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('input validation', () => {
  it('rejects empty or whitespace-only watermark text', async () => {
    const data = await buildPdf(1);
    const source = input('fixture.pdf', data);

    await expect(
      addWatermark(source, { ...WATERMARK_OPTIONS, text: '' }),
    ).rejects.toThrow(/enter the text/i);
    await expect(
      addWatermark(source, { ...WATERMARK_OPTIONS, text: '   \n\t  ' }),
    ).rejects.toThrow(/enter the text/i);
  });

  it('rejects a merge with fewer than two PDFs', async () => {
    const data = await buildPdf(2);

    await expect(mergePdfs([])).rejects.toThrow(/at least two/i);
    await expect(mergePdfs([input('fixture.pdf', data)])).rejects.toThrow(/at least two/i);
  });

  it('rejects an organize plan that deletes every page', async () => {
    const data = await buildPdf(3);
    const plan: PageState[] = [0, 1, 2].map((source) => ({
      source,
      rotation: 0,
      deleted: true,
    }));

    await expect(organizePdf(input('fixture.pdf', data), plan)).rejects.toThrow(
      /keep at least one/i,
    );
  });
});
