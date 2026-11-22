import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  applyTextEdits,
  readPdfInfo,
  sanitizeEditableText,
  type EditableLine,
} from '@/lib/pdf/edit';

const LINE: EditableLine = {
  text: 'Hello world',
  x: 50,
  y: 300,
  width: 66,
  height: 12,
  fontSize: 12,
};

async function buildPdf(options: { rotated?: boolean; text?: string } = {}): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setTitle('Editable sample');
  document.setAuthor('PDFNest');
  const page = document.addPage([300, 400]);
  const font = await document.embedFont(StandardFonts.Helvetica);
  page.drawText(options.text ?? 'Hello world', { x: 50, y: 300, size: 12, font });
  if (options.rotated) page.setRotation(degrees(90));
  return document.save();
}

describe('sanitizeEditableText', () => {
  it('normalizes common typographic punctuation for WinAnsi fonts', () => {
    expect(sanitizeEditableText('“Quote” — it’s fine…')).toBe('"Quote" - it\'s fine...');
  });

  it('keeps Latin-1 text and replaces characters the standard font cannot draw', async () => {
    expect(sanitizeEditableText('Café déjà vu')).toBe('Café déjà vu');
    expect(sanitizeEditableText('Ship it 🚀')).toBe('Ship it ?');
  });
});

describe('applyTextEdits', () => {
  it('returns the original bytes when the text did not change', async () => {
    const bytes = await buildPdf();
    const result = await applyTextEdits(bytes, [
      { pageNumber: 1, lines: [LINE], text: LINE.text },
    ]);

    expect(result.changedLines).toBe(0);
    expect(result.changedPages).toBe(0);
    expect(result.skippedPages).toEqual([]);
    expect([...result.bytes]).toEqual([...bytes]);
  });

  it('covers and retypes a changed line', async () => {
    const bytes = await buildPdf();
    const result = await applyTextEdits(bytes, [
      { pageNumber: 1, lines: [LINE], text: 'Hello PDFNest' },
    ]);

    expect(result.changedLines).toBe(1);
    expect(result.changedPages).toBe(1);
    expect(result.skippedPages).toEqual([]);
    expect(result.bytes.byteLength).toBeGreaterThan(0);
    expect([...result.bytes]).not.toEqual([...bytes]);
  });

  it('handles multiple lines, including a newly added one', async () => {
    const bytes = await buildPdf();
    const second: EditableLine = { ...LINE, text: 'Second line', y: 280 };
    const result = await applyTextEdits(
      bytes,
      [{ pageNumber: 1, lines: [LINE, second], text: 'Hello PDFNest\nSecond line\nThird line' }],
    );

    expect(result.changedLines).toBe(2);
    expect(result.changedPages).toBe(1);
  });

  it('skips rotated pages and reports why', async () => {
    const bytes = await buildPdf({ rotated: true });
    const result = await applyTextEdits(bytes, [
      { pageNumber: 1, lines: [LINE], text: 'Hello PDFNest' },
    ]);

    expect(result.changedLines).toBe(0);
    expect(result.changedPages).toBe(0);
    expect(result.skippedPages).toEqual([
      { pageNumber: 1, reason: 'Text edits are available for unrotated pages only.' },
    ]);
  });

  it('reports a missing page instead of failing the whole save', async () => {
    const bytes = await buildPdf();
    const result = await applyTextEdits(bytes, [
      { pageNumber: 3, lines: [LINE], text: 'Nope' },
    ]);

    expect(result.changedLines).toBe(0);
    expect(result.skippedPages).toEqual([{ pageNumber: 3, reason: 'Page not found.' }]);
  });
});

describe('readPdfInfo', () => {
  it('reads page geometry, rotation, and metadata', async () => {
    const bytes = await buildPdf({ rotated: true });
    const info = await readPdfInfo(bytes);

    expect(info.pageCount).toBe(1);
    expect(info.title).toBe('Editable sample');
    expect(info.author).toBe('PDFNest');
    expect(info.pageSizes).toEqual([{ width: 300, height: 400, rotation: 90 }]);
  });
});
