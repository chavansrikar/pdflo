import {
  decodePDFRawStream,
  PDFArray,
  PDFDocument,
  PDFRawStream,
  PDFStream,
  StandardFonts,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { compressPdfLossless } from '@/lib/pdf/compress-lossless';
import type { PdfInput } from '@/types/pdf';

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

/** Builds a PDF with the given number of A4 pages, each carrying Helvetica text. */
async function buildPdf(
  pageCount: number,
  saveOptions?: { useObjectStreams: boolean },
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setTitle('Lossless Fixture Title');
  const font = await document.embedFont(StandardFonts.Helvetica);

  for (let index = 0; index < pageCount; index += 1) {
    const page = document.addPage([A4_WIDTH, A4_HEIGHT]);
    page.drawText(`Lossless fixture page ${index + 1}`, {
      x: 72,
      y: A4_HEIGHT - 100,
      size: 24,
      font,
    });
  }

  return document.save(saveOptions);
}

function input(name: string, data: Uint8Array): PdfInput {
  return { name, data };
}

/** The text label drawn on a page, read from its decoded content stream. */
function pageLabel(document: PDFDocument, pageIndex: number): string {
  const resolved = document.context.lookup(document.getPage(pageIndex)!.node.Contents()!);
  const streams =
    resolved instanceof PDFArray
      ? resolved.asArray().map((ref) => document.context.lookup(ref))
      : [resolved];
  const text = streams
    .filter((stream): stream is PDFStream => stream instanceof PDFStream)
    .map((stream) =>
      new TextDecoder('latin1').decode(decodePDFRawStream(stream as PDFRawStream).decode()),
    )
    .join('\n');
  // pdf-lib writes shown text as a hex string (`<...> Tj`).
  const hex = text.match(/<([0-9A-Fa-f]+)>\s*Tj/);
  if (hex) {
    const bytes = new Uint8Array(hex[1]!.length / 2);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(hex[1]!.slice(i * 2, i * 2 + 2), 16);
    return new TextDecoder('latin1').decode(bytes);
  }
  const literal = text.match(/\(([^)]*)\)\s*Tj/);
  if (!literal) throw new Error(`page ${pageIndex + 1} has no text label`);
  return literal[1]!;
}

/** Number of font resources referenced by a page. */
function fontResourceCount(document: PDFDocument, pageIndex: number): number {
  return document.getPage(pageIndex).node.normalizedEntries().Font.keys().length;
}

describe('compressPdfLossless', () => {
  it('preserves page count, text layer, dimensions, and title without growing the file', async () => {
    const data = await buildPdf(3);

    const output = await compressPdfLossless(input('fixture.pdf', data));

    expect(output).toBeInstanceOf(Uint8Array);
    expect(output.byteLength).toBeLessThanOrEqual(data.byteLength);

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(3);
    expect(document.getTitle()).toContain('Lossless Fixture');

    for (let index = 0; index < 3; index += 1) {
      const page = document.getPage(index);
      expect(page.getWidth()).toBeCloseTo(A4_WIDTH, 2);
      expect(page.getHeight()).toBeCloseTo(A4_HEIGHT, 2);
      // The text layer survives: still drawn text with a font, not a raster image.
      expect(pageLabel(document, index)).toBe(`Lossless fixture page ${index + 1}`);
      expect(fontResourceCount(document, index)).toBeGreaterThanOrEqual(1);
    }
  });

  it('never returns a file larger than an already optimized input', async () => {
    const data = await buildPdf(2, { useObjectStreams: true });

    const output = await compressPdfLossless(input('optimized.pdf', data));

    expect(output.byteLength).toBeLessThanOrEqual(data.byteLength);

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(2);
    expect(pageLabel(document, 0)).toBe('Lossless fixture page 1');
    expect(pageLabel(document, 1)).toBe('Lossless fixture page 2');
  });
});
