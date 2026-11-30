import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from '@/lib/csv';

describe('toCsv', () => {
  it('joins cells with commas and records with CRLF', () => {
    expect(toCsv([['name', 'age'], ['Ada', 36]])).toBe('name,age\r\nAda,36');
  });

  it('quotes fields containing commas and doubles embedded quotes', () => {
    expect(toCsv([['Smith, Ada', 'He said "hello"']])).toBe('"Smith, Ada","He said ""hello"""');
  });

  it('quotes fields containing newlines and carriage returns', () => {
    expect(toCsv([['first\nsecond', 'a\rb']])).toBe('"first\nsecond","a\rb"');
  });

  it('writes empty cells for null and undefined and keeps spaces unquoted', () => {
    expect(toCsv([['a', null, undefined, ' padded ']])).toBe('a,,, padded ');
  });

  it('round-trips through parseCsv', () => {
    const rows = [
      ['Name', 'Note', 'Count'],
      ['Ada, Lovelace', 'Line 1\nLine 2', 2],
      ['"Quoted"', 'plain', 0],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows.map((row) => row.map(String)));
  });
});

describe('parseCsv', () => {
  it('parses simple records and preserves empty cells', () => {
    expect(parseCsv('a,b,c\n1,,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '', '3'],
    ]);
  });

  it('parses quoted commas, escaped quotes, and embedded newlines', () => {
    const csv = 'name,note\r\n"Ada, Lovelace","says ""hi""\nand bye"\r\n';
    expect(parseCsv(csv)).toEqual([
      ['name', 'note'],
      ['Ada, Lovelace', 'says "hi"\nand bye'],
    ]);
  });

  it('accepts LF endings, CRLF endings, and mixed endings', () => {
    expect(parseCsv('a\r\nb\nc\r\nd')).toEqual([['a'], ['b'], ['c'], ['d']]);
  });

  it('strips a UTF-8 BOM and does not add a trailing empty record', () => {
    expect(parseCsv('\uFEFFa,b\n')).toEqual([['a', 'b']]);
    expect(parseCsv('')).toEqual([]);
  });

  it('keeps whitespace inside quoted fields', () => {
    expect(parseCsv('"  spaced  ","x"')).toEqual([['  spaced  ', 'x']]);
  });
});

import { csvToPdf } from '@/lib/pdf/csv-table';

describe('csvToPdf', () => {
  it('converts quoted cells containing commas and newlines', async () => {
    const rows = parseCsv('name,notes\nsrc,"Line one\nLine two"\n');
    const bytes = await csvToPdf(rows, { pageSize: 'a4', margin: 36, fontSize: 9, headerRow: true });
    expect(bytes.byteLength).toBeGreaterThan(0);
  });
});
