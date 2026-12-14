import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef, PDFString } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { mergePdfs } from '@/lib/pdf/merge';
import type { PdfInput } from '@/types/pdf';

async function buildPdf(pages: number, name: string): Promise<PdfInput> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) {
    document.addPage([612, 792]);
  }
  return { name, data: await document.save() };
}

function refKey(ref: PDFRef): string {
  return `${ref.objectNumber}:${ref.generationNumber}`;
}

/** Walks the catalog `/Outlines` chain, returning titles and destination page indices. */
async function readOutline(bytes: Uint8Array): Promise<{
  document: PDFDocument;
  titles: string[];
  destPageIndices: Array<number | undefined>;
  destFits: boolean[];
}> {
  const document = await PDFDocument.load(bytes);
  const outlinesRef = document.catalog.get(PDFName.of('Outlines'));
  expect(outlinesRef).toBeDefined();

  const outlines = document.context.lookup(outlinesRef!) as PDFDict;
  expect(outlines.lookup(PDFName.of('Type'))).toBeInstanceOf(PDFName);
  expect((outlines.lookup(PDFName.of('Type')) as PDFName).decodeText()).toBe('Outlines');

  const pageIndexByRef = new Map<string, number>();
  document.getPages().forEach((page, index) => {
    pageIndexByRef.set(refKey(page.ref), index);
  });

  const titles: string[] = [];
  const destPageIndices: Array<number | undefined> = [];
  const destFits: boolean[] = [];
  let currentRef: unknown = outlines.get(PDFName.of('First'));

  while (currentRef instanceof PDFRef) {
    const item = document.context.lookup(currentRef) as PDFDict;

    const title = item.get(PDFName.of('Title'));
    expect(title).toBeInstanceOf(PDFString);
    titles.push((title as PDFString).decodeText());

    const dest = item.lookup(PDFName.of('Dest')) as PDFArray;
    const destRef = dest.get(0);
    destPageIndices.push(destRef instanceof PDFRef ? pageIndexByRef.get(refKey(destRef)) : undefined);
    const fit = dest.get(1);
    destFits.push(fit instanceof PDFName && fit.decodeText() === 'Fit');

    currentRef = item.get(PDFName.of('Next'));
  }

  return { document, titles, destPageIndices, destFits };
}

describe('mergePdfs bookmarksFromFilenames', () => {
  it('writes a flat outline titled by file name pointing at each first page', async () => {
    const first = await buildPdf(2, 'Alpha Report.pdf');
    const second = await buildPdf(3, 'beta-notes.pdf');

    const merged = await mergePdfs([first, second], { bookmarksFromFilenames: true });

    const { document, titles, destPageIndices, destFits } = await readOutline(merged);
    expect(document.getPageCount()).toBe(5);
    expect(document.catalog.has(PDFName.of('Outlines'))).toBe(true);
    expect(titles).toEqual(['Alpha Report', 'beta-notes']);
    expect(destPageIndices).toEqual([0, 2]);
    expect(destFits).toEqual([true, true]);
  });

  it('falls back to "Part N" when a file name is emptyish', async () => {
    const first = await buildPdf(1, '.pdf');
    const second = await buildPdf(1, '   .PDF');

    const merged = await mergePdfs([first, second], { bookmarksFromFilenames: true });

    const { titles } = await readOutline(merged);
    expect(titles).toEqual(['Part 1', 'Part 2']);
  });

  it('writes no Outlines when the option is omitted or false', async () => {
    const first = await buildPdf(2, 'Alpha Report.pdf');
    const second = await buildPdf(1, 'beta-notes.pdf');

    for (const opts of [undefined, { bookmarksFromFilenames: false }] as const) {
      const merged = await mergePdfs([first, second], opts);
      const document = await PDFDocument.load(merged);
      expect(document.getPageCount()).toBe(3);
      expect(document.catalog.get(PDFName.of('Outlines'))).toBeUndefined();
      expect(document.catalog.has(PDFName.of('Outlines'))).toBe(false);
    }
  });
});
