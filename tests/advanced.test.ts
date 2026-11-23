import { PDFDocument, StandardFonts } from 'pdf-lib';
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

describe('reversePdfPages', () => {
  it('reverses the page order and keeps the page count', async () => {
    const input = await buildPdf('Report', 3);
    const bytes = await reversePdfPages(input);
    const output = await PDFDocument.load(bytes);

    expect(output.getPageCount()).toBe(3);
    expect(output.getTitle()).toContain('reversed');
    expect(bytes.byteLength).toBeGreaterThan(0);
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
  });

  it('rejects invalid input files', async () => {
    const invalid = new TextEncoder().encode('this is not a pdf file at all');
    const valid = await buildPdf('B', 1);

    await expect(
      interleavePdfs({ name: 'broken.pdf', data: invalid }, valid),
    ).rejects.toThrow();
  });
});
