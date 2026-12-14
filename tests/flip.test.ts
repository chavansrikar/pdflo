import {
  decodePDFRawStream,
  degrees,
  PDFArray,
  PDFDocument,
  PDFRawStream,
  PDFStream,
  StandardFonts,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { flipPdf, type FlipAxis } from '@/lib/pdf/flip';
import { PdfError } from '@/lib/pdf/errors';
import type { PdfInput } from '@/types/pdf';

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

function hasScaleMatrix(matrices: number[][], a: number, d: number): boolean {
  return matrices.some(
    (m) => m[0] === a && m[1] === 0 && m[2] === 0 && m[3] === d && m[4] === 0 && m[5] === 0,
  );
}

async function buildPdf(
  sizes: [number, number][] = [
    [400, 600],
    [300, 300],
  ],
  rotation = 0,
): Promise<PdfInput> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const size of sizes) {
    const page = document.addPage(size);
    // Deliberately asymmetric: bottom-left corner, so a flip is visible.
    page.drawRectangle({ x: 20, y: 20, width: 40, height: 40 });
    page.drawText('Hello', { x: 20, y: 100, size: 12, font });
    if (rotation) page.setRotation(degrees(rotation));
  }
  return { name: 'flip-fixture.pdf', data: await document.save() };
}

describe('flipPdf', () => {
  it('flips horizontally: same page count and sizes, negative x scale', async () => {
    const input = await buildPdf();
    const output = await flipPdf(input, { axis: 'horizontal' });
    const document = await PDFDocument.load(output);

    expect(document.getPageCount()).toBe(2);
    expect(document.getPage(0)!.getSize()).toEqual({ width: 400, height: 600 });
    expect(document.getPage(1)!.getSize()).toEqual({ width: 300, height: 300 });

    const matrices = cmMatrices(pageContentText(document, 0));
    expect(hasScaleMatrix(matrices, -1, 1)).toBe(true);
    // The second page is translated by its own (smaller) width, then scaled.
    const secondMatrices = cmMatrices(pageContentText(document, 1));
    expect(secondMatrices.some((m) => m[0] === 1 && m[3] === 1 && m[4] === 300 && m[5] === 0)).toBe(true);
    expect(hasScaleMatrix(secondMatrices, -1, 1)).toBe(true);
  });

  it('flips vertically: same page count and sizes, negative y scale', async () => {
    const input = await buildPdf();
    const output = await flipPdf(input, { axis: 'vertical' });
    const document = await PDFDocument.load(output);

    expect(document.getPageCount()).toBe(2);
    expect(document.getPage(0)!.getSize()).toEqual({ width: 400, height: 600 });
    expect(document.getPage(1)!.getSize()).toEqual({ width: 300, height: 300 });
    expect(hasScaleMatrix(cmMatrices(pageContentText(document, 0)), 1, -1)).toBe(true);
  });

  it('flips both axes: negative x and y scales', async () => {
    const input = await buildPdf();
    const output = await flipPdf(input, { axis: 'both' });
    const document = await PDFDocument.load(output);

    expect(document.getPageCount()).toBe(2);
    expect(document.getPage(0)!.getSize()).toEqual({ width: 400, height: 600 });
    expect(hasScaleMatrix(cmMatrices(pageContentText(document, 0)), -1, -1)).toBe(true);
  });

  it('keeps a rotated page rotated and flips along the displayed axes', async () => {
    const input = await buildPdf([[400, 600]], 90);
    const output = await flipPdf(input, { axis: 'horizontal' });
    const document = await PDFDocument.load(output);

    expect(document.getPageCount()).toBe(1);
    expect(document.getPage(0)!.getSize()).toEqual({ width: 400, height: 600 });
    expect(document.getPage(0)!.getRotation().angle).toBe(90);
    // A displayed horizontal flip on a 90° page mirrors the embedded page's
    // vertical axis, because the viewer turns the page clockwise.
    expect(hasScaleMatrix(cmMatrices(pageContentText(document, 0)), 1, -1)).toBe(true);
  });

  it('keeps blank pages instead of failing to embed them', async () => {
    const document = await PDFDocument.create();
    document.addPage([200, 200]); // No content drawn.
    const filled = document.addPage([200, 200]);
    filled.drawRectangle({ x: 10, y: 10, width: 20, height: 20 });
    const input: PdfInput = { name: 'blank-fixture.pdf', data: await document.save() };

    const output = await flipPdf(input, { axis: 'both' });
    const result = await PDFDocument.load(output);
    expect(result.getPageCount()).toBe(2);
    expect(result.getPage(0)!.getSize()).toEqual({ width: 200, height: 200 });
  });

  it('throws a PdfError for a PDF with no pages', async () => {
    const empty = await PDFDocument.create();
    const input: PdfInput = { name: 'empty.pdf', data: await empty.save() };

    let caught: unknown;
    try {
      await flipPdf(input, { axis: 'horizontal' });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(PdfError);
    expect((caught as PdfError).code).toBe('empty');
  });

  it('throws a PdfError for zero bytes', async () => {
    await expect(flipPdf({ name: 'zero.pdf', data: new Uint8Array(0) }, { axis: 'both' })).rejects.toBeInstanceOf(
      PdfError,
    );
  });

  it('rejects an invalid axis', async () => {
    const input = await buildPdf([[400, 600]]);
    await expect(flipPdf(input, { axis: 'diagonal' as FlipAxis })).rejects.toThrow(RangeError);
    await expect(flipPdf(input, { axis: 'diagonal' as FlipAxis })).rejects.toThrow(
      /horizontal, vertical, or both/i,
    );
  });
});
