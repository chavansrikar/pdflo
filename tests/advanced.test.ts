import {
  decodePDFRawStream,
  PDFArray,
  PDFDocument,
  PDFRawStream,
  PDFStream,
  StandardFonts,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { interleavePdfs, reversePdfPages } from '@/lib/pdf/advanced';
import type { PdfInput } from '@/types/pdf';

async function buildPdf(label: string, pages: number): Promise<PdfInput> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < pages; index += 1) {
    const page = document.addPage([200, 300]);
    page.drawText(`${label} ${index + 1}`, { x: 20, y: 250, size: 16, font });
  }
  return { name: `${label}.pdf`, data: await document.save() };
}

/** The text label drawn on a page (`"${label} ${n}"`), read from its content stream. */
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
  // pdf-lib writes shown text as a hex string (`<5265706F72742032> Tj`).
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

function pageLabels(bytes: Uint8Array): Promise<string[]> {
  return PDFDocument.load(bytes).then((document) =>
    document.getPageIndices().map((index) => pageLabel(document, index)),
  );
}

describe('reversePdfPages', () => {
  it('reverses the page order and keeps the page count', async () => {
    const input = await buildPdf('Report', 3);
    const bytes = await reversePdfPages(input);
    const output = await PDFDocument.load(bytes);

    expect(output.getPageCount()).toBe(3);
    expect(output.getTitle()).toContain('reversed');
    expect(bytes.byteLength).toBeGreaterThan(0);
    expect(await pageLabels(bytes)).toEqual(['Report 3', 'Report 2', 'Report 1']);
  });
});

describe('interleavePdfs', () => {
  it('alternates pages from both files and keeps the remainder of a longer file', async () => {
    const a = await buildPdf('A', 2);
    const b = await buildPdf('B', 3);
    const bytes = await interleavePdfs(a, b);
    const output = await PDFDocument.load(bytes);

    expect(output.getPageCount()).toBe(5);
    expect(output.getTitle()).toBe('Interleaved document');
    // Exact order, verified from the label drawn on each page: the batch
    // copy must still alternate A, B, A, B and append B's remainder.
    expect(await pageLabels(bytes)).toEqual(['A 1', 'B 1', 'A 2', 'B 2', 'B 3']);
  });

  it('rejects invalid input files', async () => {
    const invalid = new TextEncoder().encode('this is not a pdf file at all');
    const valid = await buildPdf('B', 1);

    await expect(
      interleavePdfs({ name: 'broken.pdf', data: invalid }, valid),
    ).rejects.toThrow();
  });
});
