import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { splitPdfHalves } from '@/lib/pdf/split-halves';
import { loadPdf } from '@/lib/pdf/io';
import type { PdfInput } from '@/types/pdf';

async function makePdf(): Promise<PdfInput> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 3; i += 1) {
    const page = doc.addPage([800, 400]);
    page.drawText(`Spread ${i}`, { x: 40, y: 300, size: 20, font });
  }
  return { name: 'spreads.pdf', data: await doc.save({ useObjectStreams: false }) };
}

describe('splitPdfHalves', () => {
  it('top-bottom halves every page into consecutive pages', async () => {
    const { bytes, outputPages } = await splitPdfHalves(await makePdf(), 'top-bottom');
    expect(outputPages).toBe(6);
    const out = await loadPdf(bytes);
    expect(out.getPageCount()).toBe(6);
    const size = out.getPage(0).getSize();
    expect(size.width).toBe(800);
    expect(size.height).toBe(200);
  });

  it('left-right halves side by side', async () => {
    const { bytes, outputPages } = await splitPdfHalves(await makePdf(), 'left-right');
    expect(outputPages).toBe(6);
    const out = await loadPdf(bytes);
    const size = out.getPage(0).getSize();
    expect(size.width).toBe(400);
    expect(size.height).toBe(400);
  });

  it('rejects invalid orientation', async () => {
    await expect(splitPdfHalves(await makePdf(), 'diagonal' as never)).rejects.toThrow(/halve/);
  });
});
