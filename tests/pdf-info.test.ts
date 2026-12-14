import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { getPdfInfo } from '@/lib/pdf/info';
import type { PdfInput } from '@/types/pdf';

describe('getPdfInfo', () => {
  it('reports metadata, pages, fonts and attachments', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    doc.setTitle('Annual Report');
    doc.setAuthor('Finance Team');
    doc.setSubject('Q4 numbers');
    doc.setKeywords(['finance', 'q4']);
    const page = doc.addPage([595, 842]);
    page.drawText('Hello', { x: 50, y: 700, size: 18, font });
    doc.attach(new TextEncoder().encode('payload'), 'data.csv', { mimeType: 'text/csv' });
    const input: PdfInput = { name: 'report.pdf', data: await doc.save({ useObjectStreams: false }) };

    const info = await getPdfInfo(input);
    expect(info.title).toBe('Annual Report');
    expect(info.author).toBe('Finance Team');
    expect(info.keywords).toContain('finance');
    expect(info.pageCount).toBe(1);
    expect(info.pageSizes[0]).toEqual({ width: 595, height: 842, rotation: 0 });
    expect(info.pdfVersion).toMatch(/^\d\.\d$/);
    expect(info.encrypted).toBe(false);
    expect(info.fonts.some((f) => f.includes('Helvetica'))).toBe(true);
    expect(info.attachments).toEqual([{ name: 'data.csv', size: 7 }]);
    expect(info.fileSize).toBe(input.data.byteLength);
  });

  it('handles empty input honestly', async () => {
    await expect(getPdfInfo({ name: 'x.pdf', data: new Uint8Array(0) })).rejects.toThrow(/empty/);
  });
});
