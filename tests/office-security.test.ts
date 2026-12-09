import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { buildXlsx } from '@/lib/convert/xlsx-writer';
import { readXlsx } from '@/lib/convert/xlsx-reader';
import { parseCsv } from '@/lib/csv';
import { csvToPdf } from '@/lib/pdf/csv-table';
import { protectPdf } from '@/lib/pdf/protect';
import { getPageCount } from '@/lib/pdf/io';
import { unlockPdf } from '@/lib/pdf/unlock';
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

describe('XLSX writer/reader round trip', () => {
  it('preserves sheet names, text, numbers, and empty cells through a File', async () => {
    const bytes = await buildXlsx([
      {
        name: 'Inventory',
        rows: [
          ['Item', 'Quantity', 'Price'],
          ['Apples', '12', '1.50'],
          ['Pears', '', '2'],
          ['Fish & Chips', '3', '4.25'],
        ],
      },
      { name: 'Notes', rows: [['plain text']] },
    ]);

    // readXlsx takes a browser File; Node 22 provides File globally. Copying
    // into a fresh Uint8Array keeps the buffer typed as ArrayBuffer (BlobPart).
    const file = new File([new Uint8Array(bytes)], 'inventory.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const workbook = await readXlsx(file);

    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['Inventory', 'Notes']);

    const [inventory, notes] = workbook.sheets;
    expect(inventory!.rows).toHaveLength(4);

    expect(inventory!.rows[0]!.map((cell) => cell.value)).toEqual(['Item', 'Quantity', 'Price']);
    expect(inventory!.rows[1]!.map((cell) => cell.value)).toEqual(['Apples', '12', '1.5']);
    expect(inventory!.rows[2]!.map((cell) => cell.value)).toEqual(['Pears', '', '2']);
    expect(inventory!.rows[3]!.map((cell) => cell.value)).toEqual(['Fish & Chips', '3', '4.25']);

    // Plain decimals are written as numeric cells so Excel can sum them.
    expect(inventory!.rows[1]!.map((cell) => cell.type)).toEqual(['string', 'number', 'number']);
    expect(inventory!.rows[2]![1]).toEqual({ value: '', type: 'empty' });

    expect(inventory!.columnWidths).toHaveLength(3);
    expect(notes!.rows[0]![0]).toEqual({ value: 'plain text', type: 'string' });
  });

  it('keeps leading-zero codes and formatted amounts as text', async () => {
    const bytes = await buildXlsx([
      { name: 'Codes', rows: [['007', '$1,250.00', '18%', '-42', '0.5']] },
    ]);
    const file = new File([new Uint8Array(bytes)], 'codes.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const [sheet] = (await readXlsx(file)).sheets;

    expect(sheet!.rows[0]!.map((cell) => cell.type)).toEqual([
      'string',
      'string',
      'string',
      'number',
      'number',
    ]);
    expect(sheet!.rows[0]!.map((cell) => cell.value)).toEqual([
      '007',
      '$1,250.00',
      '18%',
      '-42',
      '0.5',
    ]);
  });
});

describe('CSV to PDF', () => {
  it('converts a CSV File into a loadable PDF page', async () => {
    const csv = 'name,qty,price\nApples,3,1.25\n"Pears, ripe",,"2.00"\n';
    const file = new File([csv], 'inventory.csv', { type: 'text/csv' });
    const rows = parseCsv(await file.text());
    expect(rows).toHaveLength(3);

    const bytes = await csvToPdf(rows, {
      pageSize: 'a4',
      margin: 36,
      fontSize: 9,
      headerRow: true,
    });

    // pdf-lib has no text extraction API, so verify the PDF header, page
    // count, and non-trivial size (the table is drawn into content streams).
    expect(new TextDecoder('latin1').decode(bytes.slice(0, 5))).toBe('%PDF-');
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(bytes.byteLength).toBeGreaterThan(400);
  });
});

describe('protectPdf / unlockPdf round trip', () => {
  // @cantoo/pdf-lib uses globalThis.crypto.getRandomValues, which Node 22
  // provides, so no browser DOM or crypto polyfill is required here.
  it('encrypts a one-page PDF and unlocks a plain copy with the password', async () => {
    const source = await buildPdf('Protected', 1);
    const locked = await protectPdf(source, { userPassword: 'secret123' });

    expect(locked.byteLength).toBeGreaterThan(0);
    // The protected file must not open without the password.
    await expect(PDFDocument.load(locked)).rejects.toThrow(/encrypt/i);

    const unlocked = await unlockPdf({ name: 'Protected.pdf', data: locked }, 'secret123');
    const output = await PDFDocument.load(unlocked);

    expect(output.getPageCount()).toBe(1);
    expect(unlocked.byteLength).toBeGreaterThan(0);
  });

  it('rejects an incorrect password', async () => {
    const source = await buildPdf('Locked', 1);
    const locked = await protectPdf(source, { userPassword: 'secret123' });

    await expect(
      unlockPdf({ name: 'Locked.pdf', data: locked }, 'not-the-password'),
    ).rejects.toThrow(/password/i);
  });

  it('counts encrypted files without a password for the unlock picker', async () => {
    const source = await buildPdf('Locked', 2);
    const locked = await protectPdf(source, { userPassword: 'secret123' });

    await expect(getPageCount(locked)).rejects.toThrow(/password/i);
    expect(await getPageCount(locked, { ignoreEncryption: true })).toBe(2);
  });
});
