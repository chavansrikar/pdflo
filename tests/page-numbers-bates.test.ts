import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { addPageNumbers, formatPageNumber } from '@/lib/pdf/page-numbers';
import { loadPdf } from '@/lib/pdf/io';
import type { PdfInput } from '@/types/pdf';

describe('Bates page numbering', () => {
  it('formats prefix + zero-padded counter', () => {
    expect(formatPageNumber('bates', 123, 500, { prefix: 'SMITH', pad: 6 })).toBe('SMITH000123');
    expect(formatPageNumber('bates', 7, 9, { prefix: '', pad: 4 })).toBe('0007');
    expect(formatPageNumber('bates', 42, 99, {})).toBe('000042');
    expect(formatPageNumber('bates', 5, 9, { prefix: 'X-', pad: 99 })).toBe('X-000000000005');
  });

  it('existing formats are unchanged', () => {
    expect(formatPageNumber('n', 3, 9)).toBe('3');
    expect(formatPageNumber('page-n-of-total', 3, 9)).toBe('Page 3 of 9');
  });

  it('stamps Bates numbers across pages and keeps page count', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < 3; i += 1) {
      const page = doc.addPage([400, 400]);
      page.drawText(`Content ${i + 1}`, { x: 50, y: 200, size: 14, font });
    }
    const input: PdfInput = { name: 'bates.pdf', data: await doc.save() };
    const out = await addPageNumbers(input, {
      position: 'bottom-right',
      format: 'bates',
      startAt: 1,
      fontSize: 10,
      margin: 24,
      color: '#000000',
      skipFirst: false,
      batesPrefix: 'CASE-',
      batesPad: 6,
    });
    const reloaded = await loadPdf(out);
    expect(reloaded.getPageCount()).toBe(3);
    // Stamps are drawn into content streams (compressed in object streams),
    // so assert structurally: output validates, pages preserved, and the
    // formatted labels themselves are covered by the unit tests above.
    expect(out.byteLength).toBeGreaterThan(input.data.byteLength);
  });
});
