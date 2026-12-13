import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  embedAttachments,
  extractAttachments,
  listAttachments,
  removeAttachments,
} from '@/lib/pdf/attachments';
import { loadPdf } from '@/lib/pdf/io';
import type { PdfInput } from '@/types/pdf';

async function pdfWithAttachments(): Promise<PdfInput> {
  const doc = await PDFDocument.create();
  doc.addPage([300, 300]);
  doc.attach(new TextEncoder().encode('invoice-secret-bytes'), 'invoice.txt', { mimeType: 'text/plain' });
  doc.attach(new Uint8Array([1, 2, 3, 4, 5]), 'data.bin', { mimeType: 'application/octet-stream' });
  return { name: 'sample.pdf', data: await doc.save({ useObjectStreams: false }) };
}

const asInput = (data: Uint8Array): PdfInput => ({ name: 'out.pdf', data });

describe('attachments', () => {
  it('lists embedded files with names and sizes', async () => {
    const listed = await listAttachments(await pdfWithAttachments());
    expect(listed.map((a) => a.name)).toEqual(['invoice.txt', 'data.bin']);
    expect(listed[0]?.size).toBe(new TextEncoder().encode('invoice-secret-bytes').length);
    expect(listed[1]?.size).toBe(5);
  });

  it('extracts byte-identical contents', async () => {
    const extracted = await extractAttachments(await pdfWithAttachments());
    expect(extracted).toHaveLength(2);
    expect(new TextDecoder().decode(extracted[0]?.data)).toBe('invoice-secret-bytes');
    expect(Array.from(extracted[1]?.data ?? [])).toEqual([1, 2, 3, 4, 5]);
  });

  it('embeds new files and renames duplicates', async () => {
    const base = await pdfWithAttachments();
    const out = await embedAttachments(base, [
      { name: 'invoice.txt', data: new TextEncoder().encode('second copy'), mimeType: 'text/plain' },
      { name: 'notes.md', data: new TextEncoder().encode('# hi'), mimeType: 'text/markdown' },
    ]);
    const listed = await listAttachments(asInput(out));
    expect(listed.map((a) => a.name)).toEqual(['invoice.txt', 'data.bin', 'invoice-2.txt', 'notes.md']);
    const extracted = await extractAttachments(asInput(out));
    expect(new TextDecoder().decode(extracted[2]?.data)).toBe('second copy');
  });

  it('removes one attachment and its bytes leave the file', async () => {
    const base = await pdfWithAttachments();
    const out = await removeAttachments(base, ['invoice.txt']);
    const listed = await listAttachments(asInput(out));
    expect(listed.map((a) => a.name)).toEqual(['data.bin']);
    const raw = new TextDecoder('latin1').decode(out);
    expect(raw).not.toContain('invoice-secret-bytes');
    // Still a valid PDF with its page.
    const doc = await loadPdf(out);
    expect(doc.getPageCount()).toBe(1);
  });

  it('rejects empty and oversized embeds', async () => {
    const base = await pdfWithAttachments();
    await expect(embedAttachments(base, [{ name: 'x.txt', data: new Uint8Array(0) }])).rejects.toThrow(/empty/);
    await expect(
      embedAttachments(base, [{ name: 'big.bin', data: new Uint8Array(26 * 1024 * 1024) }]),
    ).rejects.toThrow(/25 MB/);
  });

  it('reports PDFs without attachments honestly', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([200, 200]);
    const plain: PdfInput = { name: 'plain.pdf', data: await doc.save() };
    expect(await listAttachments(plain)).toEqual([]);
    await expect(extractAttachments(plain)).rejects.toThrow(/no embedded files/);
  });
});
