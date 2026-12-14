import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFString } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import {
  flattenOutline,
  outlineToRanges,
  readBookmarks,
  sanitizeBookmarkTitle,
  splitByBookmarks,
} from '@/lib/pdf/bookmarks';
import type { PdfInput } from '@/types/pdf';

/**
 * `src/lib/pdf/render.ts` points pdf.js at the browser worker
 * (`/pdf.worker.min.mjs`), which does not exist under Node. Replace it with a
 * stand-in that still uses the real pdf.js parser (so `getOutline()` sees a
 * genuine document) but lets pdf.js fall back to its main-thread fake worker,
 * mirroring the mock in `redact-verify.test.ts`.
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

async function buildPdf(pages: number, name = 'report.pdf'): Promise<PdfInput> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) {
    document.addPage([612, 792]);
  }
  return { name, data: await document.save() };
}

/** Builds a PDF with a flat top-level outline pointing at the given pages. */
async function buildPdfWithOutline(
  entries: Array<{ title: string; pageIndex: number }>,
  pages = 10,
  name = 'report.pdf',
): Promise<PdfInput> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) {
    document.addPage([612, 792]);
  }
  const context = document.context;
  const outlines = context.register(PDFDict.withContext(context));
  const items = entries.map((entry) => {
    const item = PDFDict.withContext(context);
    const ref = context.register(item);
    const dest = PDFArray.withContext(context);
    dest.push(document.getPage(entry.pageIndex)!.ref);
    dest.push(PDFName.of('Fit'));
    item.set(PDFName.of('Title'), PDFString.of(entry.title));
    item.set(PDFName.of('Parent'), outlines);
    item.set(PDFName.of('Dest'), dest);
    return { item, ref };
  });
  items.forEach(({ item }, index) => {
    const previous = items[index - 1];
    if (previous) item.set(PDFName.of('Prev'), previous.ref);
    const next = items[index + 1];
    if (next) item.set(PDFName.of('Next'), next.ref);
  });
  const outlinesDict = context.lookup(outlines) as PDFDict;
  outlinesDict.set(PDFName.of('Type'), PDFName.of('Outlines'));
  outlinesDict.set(PDFName.of('First'), items[0]!.ref);
  outlinesDict.set(PDFName.of('Last'), items.at(-1)!.ref);
  outlinesDict.set(PDFName.of('Count'), PDFNumber.of(entries.length));
  document.catalog.set(PDFName.of('Outlines'), outlines);
  return { name, data: await document.save() };
}

describe('outlineToRanges', () => {
  it('makes one inclusive range per bookmark for 3 entries in a 10-page PDF', () => {
    expect(
      outlineToRanges(
        [
          { title: 'Intro', page: 1 },
          { title: 'Chapter 1', page: 4 },
          { title: 'Chapter 2', page: 7 },
        ],
        10,
      ),
    ).toEqual([
      { title: 'Intro', from: 1, to: 3 },
      { title: 'Chapter 1', from: 4, to: 6 },
      { title: 'Chapter 2', from: 7, to: 10 },
    ]);
  });

  it('ends the last range on the final page when its bookmark is on the last page', () => {
    expect(
      outlineToRanges(
        [
          { title: 'Body', page: 1 },
          { title: 'Appendix', page: 10 },
        ],
        10,
      ),
    ).toEqual([
      { title: 'Body', from: 1, to: 9 },
      { title: 'Appendix', from: 10, to: 10 },
    ]);
  });

  it('handles a single bookmark on the last page', () => {
    expect(outlineToRanges([{ title: 'End', page: 10 }], 10)).toEqual([
      { title: 'End', from: 10, to: 10 },
    ]);
  });

  it('skips entries beyond the page count (and before page 1)', () => {
    expect(
      outlineToRanges(
        [
          { title: 'Intro', page: 1 },
          { title: 'Too far', page: 11 },
          { title: 'Also too far', page: 99 },
        ],
        10,
      ),
    ).toEqual([{ title: 'Intro', from: 1, to: 10 }]);

    expect(
      outlineToRanges(
        [
          { title: 'Before the start', page: 0 },
          { title: 'Intro', page: 2 },
        ],
        10,
      ),
    ).toEqual([{ title: 'Intro', from: 2, to: 10 }]);
  });

  it('makes a single bookmark cover the whole document', () => {
    expect(outlineToRanges([{ title: 'Start', page: 1 }], 10)).toEqual([
      { title: 'Start', from: 1, to: 10 },
    ]);
  });

  it('drops entries that would produce an empty range (same page as the next)', () => {
    expect(
      outlineToRanges(
        [
          { title: 'Chapter', page: 1 },
          { title: 'Chapter start', page: 1 },
          { title: 'Next', page: 5 },
        ],
        10,
      ),
    ).toEqual([
      { title: 'Chapter start', from: 1, to: 4 },
      { title: 'Next', from: 5, to: 10 },
    ]);
  });

  it('returns no ranges for no entries or an empty document', () => {
    expect(outlineToRanges([], 10)).toEqual([]);
    expect(outlineToRanges([{ title: 'Start', page: 1 }], 0)).toEqual([]);
  });
});

describe('flattenOutline', () => {
  it('walks nested items depth-first and resolves numeric destinations', () => {
    expect(
      flattenOutline([
        {
          title: 'Chapter 1',
          dest: [0],
          items: [
            { title: 'Section 1.1', dest: [2] },
            { title: 'Section 1.2', dest: [4] },
          ],
        },
        { title: 'Chapter 2', dest: [6] },
      ]),
    ).toEqual([
      { title: 'Chapter 1', page: 1, depth: 0 },
      { title: 'Section 1.1', page: 3, depth: 1 },
      { title: 'Section 1.2', page: 5, depth: 1 },
      { title: 'Chapter 2', page: 7, depth: 0 },
    ]);
  });

  it('resolves page-ref destinations through a Map of zero-based indices', () => {
    const secondPageRef = { num: 5, gen: 0 };
    const mapping = new Map<unknown, number>([[secondPageRef, 1]]);

    expect(
      flattenOutline([{ title: 'Ref target', dest: [secondPageRef, 'XYZ'] }], mapping),
    ).toEqual([{ title: 'Ref target', page: 2, depth: 0 }]);
  });

  it('resolves page refs through a "num:gen" record mapping', () => {
    expect(
      flattenOutline([{ title: 'Ref target', dest: [{ num: 7, gen: 2 }] }], { '7:2': 8 }),
    ).toEqual([{ title: 'Ref target', page: 9, depth: 0 }]);
  });

  it('keeps unresolvable entries with a null page but still walks their children', () => {
    expect(
      flattenOutline([
        {
          title: 'External link',
          dest: null,
          items: [{ title: 'Child', dest: [0] }],
        },
      ]),
    ).toEqual([
      { title: 'External link', page: null, depth: 0 },
      { title: 'Child', page: 1, depth: 1 },
    ]);
  });
});

describe('sanitizeBookmarkTitle', () => {
  it('replaces file-name-hostile characters and trims trailing dots', () => {
    expect(sanitizeBookmarkTitle('Chapter 1: Intro/Part One?')).toBe('Chapter 1- Intro-Part One');
    expect(sanitizeBookmarkTitle('  Appendix.  ')).toBe('Appendix');
  });

  it('falls back to the start page when nothing usable remains', () => {
    expect(sanitizeBookmarkTitle('???', 4)).toBe('bookmark-4');
    expect(sanitizeBookmarkTitle('   ', 4)).toBe('bookmark-4');
    expect(sanitizeBookmarkTitle('')).toBe('bookmark');
  });
});

describe('readBookmarks', () => {
  it('returns [] for a generated PDF without an outline', async () => {
    const input = await buildPdf(3);
    await expect(readBookmarks(input)).resolves.toEqual([]);
  });

  it('splitByBookmarks rejects a PDF without bookmarks', async () => {
    const input = await buildPdf(2);
    await expect(splitByBookmarks(input)).rejects.toThrow(/No bookmarks found/);
  });

  it('reads a real outline with one-based page numbers', async () => {
    const input = await buildPdfWithOutline([
      { title: 'Intro: Start', pageIndex: 0 },
      { title: 'Intro: Start', pageIndex: 3 },
      { title: 'Appendix?', pageIndex: 6 },
    ]);

    await expect(readBookmarks(input)).resolves.toEqual([
      { title: 'Intro: Start', page: 1 },
      { title: 'Intro: Start', page: 4 },
      { title: 'Appendix?', page: 7 },
    ]);
  });

  it('splits into one sanitized, uniquely named PDF per bookmark range', async () => {
    const input = await buildPdfWithOutline([
      { title: 'Intro: Start', pageIndex: 0 },
      { title: 'Intro: Start', pageIndex: 3 },
      { title: 'Appendix?', pageIndex: 6 },
    ]);

    const { files, bookmarks, ranges } = await splitByBookmarks(input);

    expect(bookmarks).toHaveLength(3);
    expect(ranges).toEqual([
      { title: 'Intro: Start', from: 1, to: 3 },
      { title: 'Intro: Start', from: 4, to: 6 },
      { title: 'Appendix?', from: 7, to: 10 },
    ]);
    expect(files.map((file) => file.name)).toEqual([
      'report-Intro- Start.pdf',
      'report-Intro- Start-2.pdf',
      'report-Appendix.pdf',
    ]);
    const pageCounts = await Promise.all(
      files.map(async (file) => (await PDFDocument.load(file.bytes)).getPageCount()),
    );
    expect(pageCounts).toEqual([3, 3, 4]);
  });
});
