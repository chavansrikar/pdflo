import {
  decodePDFRawStream,
  degrees,
  PDFArray,
  PDFDocument,
  PDFRawStream,
  PDFStream,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  contentBox,
  resizePdf,
  resolvePageSize,
  type PageSizeOptions,
} from '@/lib/pdf/page-size';
import type { PdfInput } from '@/types/pdf';

async function buildPdf(
  pageCount: number,
  size: [number, number] = [300, 500],
  rotateFirst = 0,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setTitle('Layout source');
  document.setAuthor('Ada Lovelace');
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

/** Decoded content-stream text of a page, with Flate streams inflated. */
function pageContentText(document: PDFDocument, pageIndex = 0): string {
  const resolved = document.context.lookup(document.getPage(pageIndex)!.node.Contents()!);
  const streams =
    resolved instanceof PDFArray
      ? resolved.asArray().map((ref) => document.context.lookup(ref))
      : [resolved];
  return streams
    .filter((stream): stream is PDFStream => stream instanceof PDFStream)
    .map((stream) =>
      new TextDecoder('latin1').decode(decodePDFRawStream(stream as PDFRawStream).decode()),
    )
    .join('\n');
}

/** The `[a b c d e f]` matrices of every `cm` operator in a content stream. */
function cmMatrices(text: string): number[][] {
  return [...text.matchAll(/([-\d.e]+) ([-\d.e]+) ([-\d.e]+) ([-\d.e]+) ([-\d.e]+) ([-\d.e]+) cm/g)].map(
    (match) => match.slice(1).map(Number),
  );
}

const BASE_OPTIONS: PageSizeOptions = {
  size: 'a4',
  orientation: 'portrait',
  margin: 12,
  scale: 'fit',
};

describe('resolvePageSize', () => {
  it('uses A4 and Letter dimensions in both orientations', () => {
    expect(resolvePageSize({ size: 'a4', orientation: 'portrait' }, 0, 0)).toEqual({
      width: 595.28,
      height: 841.89,
    });
    expect(resolvePageSize({ size: 'a4', orientation: 'landscape' }, 0, 0)).toEqual({
      width: 841.89,
      height: 595.28,
    });
    expect(resolvePageSize({ size: 'letter', orientation: 'portrait' }, 0, 0)).toEqual({
      width: 612,
      height: 792,
    });
  });

  it('supports Legal, A3, and A5', () => {
    expect(resolvePageSize({ size: 'legal', orientation: 'portrait' }, 0, 0)).toEqual({
      width: 612,
      height: 1008,
    });
    expect(resolvePageSize({ size: 'a3', orientation: 'portrait' }, 0, 0)).toEqual({
      width: 841.89,
      height: 1190.55,
    });
    expect(resolvePageSize({ size: 'a5', orientation: 'portrait' }, 0, 0)).toEqual({
      width: 419.53,
      height: 595.28,
    });
  });

  it('matches the first page dimensions and orientation', () => {
    expect(resolvePageSize({ size: 'source', orientation: 'portrait' }, 300, 500)).toEqual({
      width: 300,
      height: 500,
    });
    expect(resolvePageSize({ size: 'source', orientation: 'landscape' }, 300, 500)).toEqual({
      width: 500,
      height: 300,
    });
    expect(resolvePageSize({ size: 'a4', orientation: 'match' }, 500, 300)).toEqual({
      width: 841.89,
      height: 595.28,
    });
  });
});

describe('contentBox', () => {
  it('insets by the margin on every side', () => {
    expect(contentBox(100, 200, 10)).toEqual({ x: 10, y: 10, width: 80, height: 180 });
  });

  it('clamps an oversized margin so at least 1 pt remains', () => {
    const box = contentBox(100, 200, 1000);
    expect(box.width).toBeGreaterThanOrEqual(1);
    expect(box.height).toBeGreaterThanOrEqual(1);
    expect(box.x).toBe(49);
  });
});

describe('resizePdf', () => {
  it('converts every page to A4 and preserves page count and metadata', async () => {
    const output = await resizePdf(input(await buildPdf(3)), BASE_OPTIONS);
    const document = await PDFDocument.load(output);

    expect(document.getPageCount()).toBe(3);
    for (const page of document.getPages()) {
      const { width, height } = page.getSize();
      expect(width).toBeCloseTo(595.28, 2);
      expect(height).toBeCloseTo(841.89, 2);
    }
    expect(document.getTitle()).toBe('Layout source');
    expect(document.getAuthor()).toBe('Ada Lovelace');
  });

  it('creates landscape sheets when asked', async () => {
    const output = await resizePdf(input(await buildPdf(2)), {
      ...BASE_OPTIONS,
      orientation: 'landscape',
    });
    const document = await PDFDocument.load(output);
    const { width, height } = document.getPage(0).getSize();
    expect(width).toBeCloseTo(841.89, 2);
    expect(height).toBeCloseTo(595.28, 2);
  });

  it('matches the first page when the source preset is used', async () => {
    const output = await resizePdf(input(await buildPdf(2, [300, 500])), {
      ...BASE_OPTIONS,
      size: 'source',
    });
    const document = await PDFDocument.load(output);
    const { width, height } = document.getPage(0).getSize();
    expect(width).toBeCloseTo(300, 2);
    expect(height).toBeCloseTo(500, 2);
  });

  it('handles stretch mode and rotated source pages without throwing', async () => {
    const stretched = await resizePdf(input(await buildPdf(2)), {
      ...BASE_OPTIONS,
      scale: 'stretch',
    });
    expect((await PDFDocument.load(stretched)).getPageCount()).toBe(2);

    const rotated = await resizePdf(input(await buildPdf(2, [300, 500], 90)), BASE_OPTIONS);
    expect((await PDFDocument.load(rotated)).getPageCount()).toBe(2);
  });

  it('draws a /Rotate 90 page with the inverted (270 CCW) rotation matrix', async () => {
    const output = await resizePdf(input(await buildPdf(1, [300, 500], 90)), BASE_OPTIONS);
    const document = await PDFDocument.load(output);
    const matrices = cmMatrices(pageContentText(document));
    // CCW 270 == CW 90: [cos sin -sin cos] is about [0 -1 1 0]. Emitting
    // [0 1 -1 0] (CCW 90) instead would leave the page upside-down.
    expect(
      matrices.some((m) => Math.abs(m[0]!) < 0.01 && m[1] === -1 && m[2] === 1 && Math.abs(m[3]!) < 0.01),
    ).toBe(true);
    expect(matrices.some((m) => m[1] === 1 && m[2] === -1)).toBe(false);
  });

  it('draws a /Rotate 270 page with the inverted (90 CCW) rotation matrix', async () => {
    const output = await resizePdf(input(await buildPdf(1, [300, 500], 270)), BASE_OPTIONS);
    const document = await PDFDocument.load(output);
    const matrices = cmMatrices(pageContentText(document));
    expect(
      matrices.some((m) => Math.abs(m[0]!) < 0.01 && m[1] === 1 && m[2] === -1 && Math.abs(m[3]!) < 0.01),
    ).toBe(true);
    expect(matrices.some((m) => m[1] === -1 && m[2] === 1)).toBe(false);
  });

  it('keeps a blank source page as a blank output page', async () => {
    const document = await PDFDocument.create();
    document.addPage([300, 500]);
    const output = await resizePdf(input(await document.save()), BASE_OPTIONS);
    const resized = await PDFDocument.load(output);
    expect(resized.getPageCount()).toBe(1);
    const { width, height } = resized.getPage(0).getSize();
    expect(width).toBeCloseTo(595.28, 2);
    expect(height).toBeCloseTo(841.89, 2);
  });
});
