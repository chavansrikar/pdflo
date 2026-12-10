import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from '@cantoo/pdf-lib';
import { describe, expect, it } from 'vitest';
import { readXlsx } from '@/lib/convert/xlsx-reader';
import { readPptx } from '@/lib/convert/pptx-reader';

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'e2e', 'fixtures');

async function fixtureFile(name: string, type: string): Promise<File> {
  const bytes = await readFile(path.join(fixturesDir, name));
  return new File([new Uint8Array(bytes)], name, { type });
}

/**
 * The Playwright matrix relies on these small committed fixtures. If one of
 * them stops parsing, the E2E suite would fail for the wrong reason, so keep
 * their validity covered by the fast unit suite too.
 */
describe('E2E fixtures', () => {
  it('contains a 3-page text PDF with one blank page', async () => {
    const bytes = await readFile(path.join(fixturesDir, 'sample.pdf'));
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(3);
  });

  it('contains a password-protected PDF that opens with the test password', async () => {
    const bytes = await readFile(path.join(fixturesDir, 'protected.pdf'));
    const pdf = await PDFDocument.load(bytes, { password: 'e2epass' });
    expect(pdf.getPageCount()).toBe(3);
    await expect(PDFDocument.load(bytes)).rejects.toThrow();
  });

  it('contains an XLSX workbook readable by the app', async () => {
    const file = await fixtureFile(
      'sample.xlsx',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    const workbook = await readXlsx(file);
    expect(workbook.sheets).toHaveLength(1);
    expect(workbook.sheets[0]!.rows[0]!.map((cell) => cell.value)).toEqual(['Name', 'Score']);
    expect(workbook.sheets[0]!.rows[1]![0]!.value).toContain('PDFNEST_E2E_MARKER');
  });

  it('contains a PPTX deck readable by the app', async () => {
    const file = await fixtureFile(
      'sample.pptx',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    );
    const deck = await readPptx(file);
    expect(deck.slides).toHaveLength(1);
    const text = JSON.stringify(deck.slides[0]);
    expect(text).toContain('PDFNest E2E deck');
  });
});
