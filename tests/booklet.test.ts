import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { bookletPdf } from '@/lib/pdf/booklet';
import { loadPdf } from '@/lib/pdf/io';
import type { PdfInput } from '@/types/pdf';

async function makePdf(pages: number, blankLast = false): Promise<PdfInput> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i += 1) {
    const page = doc.addPage([300, 400]);
    if (!(blankLast && i === pages)) page.drawText(`Page ${i}`, { x: 40, y: 200, size: 24, font });
  }
  return { name: 'doc.pdf', data: await doc.save({ useObjectStreams: false }) };
}

describe('bookletPdf', () => {
  it('imposes 4 pages onto 2 double-width sheets', async () => {
    const result = await bookletPdf(await makePdf(4));
    expect(result.sheets).toBe(1); // one physical sheet = front + back
    expect(result.paddedPages).toBe(0);
    const out = await loadPdf(result.bytes);
    expect(out.getPageCount()).toBe(2);
    const first = out.getPage(0).getSize();
    expect(first.width).toBe(600);
    expect(first.height).toBe(400);
  });

  it('pads 5 pages to 8 with blanks (4 sheets, 3 padded)', async () => {
    const result = await bookletPdf(await makePdf(5));
    expect(result.paddedPages).toBe(3);
    expect(result.sheets).toBe(2); // two physical sheets = 4 output pages
    const out = await loadPdf(result.bytes);
    expect(out.getPageCount()).toBe(4);
  });

  it('rejects empty and oversized inputs', async () => {
    const empty = await PDFDocument.create();
    await expect(bookletPdf({ name: 'e.pdf', data: await empty.save() })).rejects.toThrow(/no pages/);
    await expect(bookletPdf(await makePdf(1001))).rejects.toThrow(/1,000/);
  });
});
