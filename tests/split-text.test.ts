import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import {
  findSplitPages,
  rangesFromMatches,
  splitByText,
} from '@/lib/pdf/split-text';
import type { PdfInput } from '@/types/pdf';

/**
 * `src/lib/pdf/render.ts` points pdf.js at the browser worker
 * (`/pdf.worker.min.mjs`), which does not exist under Node. Replace it with a
 * stand-in that still uses the real pdf.js parser (so `extractText` sees a
 * genuine text layer) but lets pdf.js fall back to its main-thread fake
 * worker, mirroring the mock in `bookmarks.test.ts`.
 */
vi.mock('@/lib/pdf/render', () => ({
  openPdfDocument: async (data: Uint8Array) => {
    const pdfjs = await import('pdfjs-dist');
    return pdfjs.getDocument({
      data: new Uint8Array(data),
      useSystemFonts: true,
      verbosity: 0,
    }).promise;
  },
}));

/** Builds a PDF whose pages contain the given lines (one drawn line each). */
async function buildPdf(pagesText: string[][], name = 'sample.pdf'): Promise<PdfInput> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const lines of pagesText) {
    const page = document.addPage([612, 792]);
    lines.forEach((line, index) => {
      page.drawText(line, { x: 50, y: 700 - index * 30, size: 14, font });
    });
  }
  return { name, data: await document.save({ useObjectStreams: false }) };
}

/** Marker text on page 2 only; pages 1 and 3 carry ordinary lines. */
function buildMarkerPdf(): Promise<PdfInput> {
  return buildPdf([
    ['Introduction', 'Ordinary opening page'],
    ['Chapter 2 MARKERONLYHERE begins', 'More of chapter two'],
    ['Appendix', 'Closing page'],
  ]);
}

describe('rangesFromMatches', () => {
  it('keeps pages before the first match as part 1 by default', () => {
    expect(rangesFromMatches(3, [2])).toEqual([
      { from: 1, to: 1 },
      { from: 2, to: 3 },
    ]);
  });

  it('does not create an empty leading part when the first page matches', () => {
    expect(rangesFromMatches(5, [1, 3])).toEqual([
      { from: 1, to: 2 },
      { from: 3, to: 5 },
    ]);
    expect(rangesFromMatches(3, [1])).toEqual([{ from: 1, to: 3 }]);
  });

  it('starts a new part before each subsequent matching page', () => {
    expect(rangesFromMatches(6, [2, 4])).toEqual([
      { from: 1, to: 1 },
      { from: 2, to: 3 },
      { from: 4, to: 6 },
    ]);
    expect(rangesFromMatches(4, [4])).toEqual([
      { from: 1, to: 3 },
      { from: 4, to: 4 },
    ]);
  });

  it('sorts matches, drops duplicates, and ignores out-of-range pages', () => {
    expect(rangesFromMatches(5, [4, 2, 2, 0, 99])).toEqual([
      { from: 1, to: 1 },
      { from: 2, to: 3 },
      { from: 4, to: 5 },
    ]);
  });

  it('returns no ranges for no matches or an empty document', () => {
    expect(rangesFromMatches(5, [])).toEqual([]);
    expect(rangesFromMatches(0, [1])).toEqual([]);
    expect(rangesFromMatches(Number.NaN, [1])).toEqual([]);
  });

  it('lets the first match start part 1 when startAtFirstMatch is set', () => {
    expect(rangesFromMatches(5, [2, 4], { startAtFirstMatch: true })).toEqual([
      { from: 2, to: 3 },
      { from: 4, to: 5 },
    ]);
    expect(rangesFromMatches(5, [2, 4], { includeFirstMatch: true })).toEqual([
      { from: 2, to: 3 },
      { from: 4, to: 5 },
    ]);
    expect(rangesFromMatches(3, [1, 2], { startAtFirstMatch: true })).toEqual([
      { from: 1, to: 1 },
      { from: 2, to: 3 },
    ]);
  });
});

describe('findSplitPages / splitByText (integration)', () => {
  it('finds the only matching page and splits before it', async () => {
    const input = await buildMarkerPdf();

    await expect(findSplitPages(input, 'MARKERONLYHERE')).resolves.toEqual([2]);

    const { files, matchPages, ranges, totalPages } = await splitByText(
      input,
      'MARKERONLYHERE',
    );

    expect(matchPages).toEqual([2]);
    expect(totalPages).toBe(3);
    expect(ranges).toEqual([
      { from: 1, to: 1 },
      { from: 2, to: 3 },
    ]);
    expect(files.map((file) => file.name)).toEqual([
      'sample-part-1.pdf',
      'sample-part-2.pdf',
    ]);
    const pageCounts = await Promise.all(
      files.map(async (file) => (await PDFDocument.load(file.bytes)).getPageCount()),
    );
    expect(pageCounts).toEqual([1, 2]);
  });

  it('matches case-insensitively by default and honours caseSensitive', async () => {
    const input = await buildMarkerPdf();

    await expect(findSplitPages(input, 'markeronlyhere')).resolves.toEqual([2]);
    await expect(
      findSplitPages(input, 'markeronlyhere', { caseSensitive: true }),
    ).resolves.toEqual([]);
  });

  it('supports exact-line matching against whole lines only', async () => {
    const input = await buildMarkerPdf();

    await expect(findSplitPages(input, 'MARKERONLYHERE')).resolves.toEqual([2]);
    await expect(
      findSplitPages(input, 'MARKERONLYHERE', { mode: 'exact-line' }),
    ).resolves.toEqual([]);
    await expect(
      findSplitPages(input, 'Chapter 2 MARKERONLYHERE begins', { mode: 'exact-line' }),
    ).resolves.toEqual([2]);
  });

  it('omits pages before the first match when startAtFirstMatch is set', async () => {
    const input = await buildMarkerPdf();

    const { files, ranges } = await splitByText(input, 'MARKERONLYHERE', {
      startAtFirstMatch: true,
    });

    expect(ranges).toEqual([{ from: 2, to: 3 }]);
    expect(files.map((file) => file.name)).toEqual(['sample-part-1.pdf']);
    expect((await PDFDocument.load(files[0]!.bytes)).getPageCount()).toBe(2);
  });

  it('rejects an empty query with a RangeError', async () => {
    const input = await buildMarkerPdf();

    await expect(findSplitPages(input, '   ')).rejects.toThrow(RangeError);
    await expect(findSplitPages(input, '   ')).rejects.toThrow(
      /Enter the text a new part should start with/,
    );
    await expect(splitByText(input, '')).rejects.toThrow(RangeError);
  });

  it('rejects a query with no matches from splitByText but finds none', async () => {
    const input = await buildMarkerPdf();

    await expect(findSplitPages(input, 'NOTINTHISDOCUMENT')).resolves.toEqual([]);
    await expect(splitByText(input, 'NOTINTHISDOCUMENT')).rejects.toThrow(RangeError);
    await expect(splitByText(input, 'NOTINTHISDOCUMENT')).rejects.toThrow(
      /No pages contain that text/,
    );
  });
});
