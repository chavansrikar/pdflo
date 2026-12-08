import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { buildDocxFromDocument } from '@/lib/convert/pdf-to-docx';
import {
  escapeMarkdown,
  headingLevelFor,
  markdownFromDocument,
  medianFontSize,
} from '@/lib/convert/pdf-to-markdown';
import { pdfToText } from '@/lib/convert/pdf-to-text';
import { splitLineIntoColumns } from '@/lib/convert/pdf-to-xlsx';
import { groupTextItems, type ExtractedDocument, type TextLine } from '@/lib/convert/text-extract';
import { buildPptxFromImages, readImageSize } from '@/lib/convert/pptx-writer';
import { buildXlsx, columnName, xmlEscape } from '@/lib/convert/xlsx-writer';

const TINY_PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
);

function line(text: string, fontSize: number, y: number): TextLine {
  return { text, x: 36, y, width: text.length * fontSize * 0.5, height: fontSize, fontSize };
}

function extracted(lines: TextLine[]): ExtractedDocument {
  return {
    pageCount: 1,
    text: lines.map((entry) => entry.text).join('\n'),
    pages: [
      {
        pageNumber: 1,
        width: 595,
        height: 842,
        text: lines.map((entry) => entry.text).join('\n'),
        lines,
      },
    ],
  };
}

async function buildPdfFixture(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);

  const first = document.addPage([595.28, 841.89]);
  first.drawText('Quarterly report', { x: 36, y: 790, size: 24, font: bold });
  first.drawText('Revenue grew by 12 percent.', { x: 36, y: 750, size: 11, font });
  first.drawText('Costs stayed flat.', { x: 36, y: 730, size: 11, font });

  const second = document.addPage([595.28, 841.89]);
  second.drawText('Second page notes', { x: 36, y: 790, size: 18, font: bold });
  second.drawText('Thank you for reading.', { x: 36, y: 750, size: 11, font });

  return document.save();
}

describe('pdfToText', () => {
  it('extracts the text layer and separates pages with a form feed', async () => {
    const text = await pdfToText({ name: 'report.pdf', data: await buildPdfFixture() });
    expect(text).toContain('Quarterly report');
    expect(text).toContain('Revenue grew by 12 percent.');
    expect(text).toContain('Second page notes');
    expect(text.split('\f')).toHaveLength(2);
  });
});

describe('text extraction helpers', () => {
  it('groups items on the same baseline into one line', () => {
    const lines = groupTextItems([
      { str: 'Hello', transform: [10, 0, 0, 10, 30, 700], width: 28, height: 10 },
      { str: 'world', transform: [10, 0, 0, 10, 65, 700], width: 28, height: 10 },
      { str: 'Next line', transform: [10, 0, 0, 10, 30, 670], width: 45, height: 10 },
    ]);
    expect(lines.map((entry) => entry.text)).toEqual(['Hello world', 'Next line']);
    expect(lines[0]!.fontSize).toBeCloseTo(10, 4);
  });

  it('keeps wide gaps as spaces in the reconstructed line', () => {
    const [lineItem] = groupTextItems([
      { str: 'Name', transform: [10, 0, 0, 10, 30, 700], width: 24 },
      { str: 'Value', transform: [10, 0, 0, 10, 110, 700], width: 26 },
    ]);
    expect(lineItem?.text).toBe('Name Value');
  });
});

describe('markdownFromDocument', () => {
  it('infers headings and bullet lists from extracted lines', () => {
    const markdown = markdownFromDocument(
      extracted([
        line('Quarterly report', 24, 790),
        line('Revenue grew by 12 percent.', 11, 750),
        line('- Costs stayed flat', 11, 730),
        line('• Headcount rose', 11, 710),
      ]),
    );
    expect(markdown).toContain('# Quarterly report');
    expect(markdown).toContain('Revenue grew by 12 percent.');
    expect(markdown).toContain('- Costs stayed flat');
    expect(markdown).toContain('- Headcount rose');
  });

  it('escapes markdown punctuation and measures heading levels', () => {
    expect(escapeMarkdown('# heading *bold* [link]')).toBe('\\# heading \\*bold\\* \\[link\\]');
    expect(headingLevelFor(24, 12)).toBe(1);
    expect(headingLevelFor(13, 11)).toBe(3);
    expect(headingLevelFor(11, 11)).toBe(0);
    expect(medianFontSize([line('a', 10, 1), line('b', 12, 2)])).toBe(11);
  });
});

describe('buildDocxFromDocument', () => {
  it('writes a valid Word package with headings and text', async () => {
    const bytes = await buildDocxFromDocument(
      extracted([
        line('Quarterly report', 24, 790),
        line('Revenue grew by 12 percent.', 11, 750),
        line('Costs stayed flat.', 11, 730),
        line('Headcount rose by four.', 11, 710),
      ]),
    );
    const zip = await JSZip.loadAsync(bytes);
    const documentXml = await zip.file('word/document.xml')!.async('string');
    expect(documentXml).toContain('Quarterly report');
    expect(documentXml).toContain('Revenue grew by 12 percent.');
    expect(documentXml).toContain('Heading1');
    expect(zip.file('[Content_Types].xml')).toBeTruthy();
  });

  it('does not crash on an empty extracted document', async () => {
    const bytes = await buildDocxFromDocument({
      pageCount: 1,
      text: '',
      pages: [{ pageNumber: 1, width: 595, height: 842, text: '', lines: [] }],
    });
    const zip = await JSZip.loadAsync(bytes);
    expect(await zip.file('word/document.xml')!.async('string')).toContain('w:body');
  });
});

describe('xlsx writer', () => {
  it('maps column indexes and escapes XML', () => {
    expect(columnName(0)).toBe('A');
    expect(columnName(25)).toBe('Z');
    expect(columnName(26)).toBe('AA');
    expect(columnName(701)).toBe('ZZ');
    expect(xmlEscape('A & B < C "quoted"')).toBe('A &amp; B &lt; C &quot;quoted&quot;');
  });

  it('writes a workbook with unique sheet names and cell values', async () => {
    const bytes = await buildXlsx([
      {
        name: 'Report',
        rows: [
          ['Name', 'Amount'],
          ['Consulting', '1,200'],
          ['R&D <lab>', '300'],
        ],
      },
      { name: 'Report', rows: [['Second sheet']] },
    ]);
    const zip = await JSZip.loadAsync(bytes);
    const workbook = await zip.file('xl/workbook.xml')!.async('string');
    const sheet = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
    const second = await zip.file('xl/worksheets/sheet2.xml')!.async('string');
    expect(workbook).toContain('Report');
    expect(workbook).toContain('Report (2)');
    expect(sheet).toContain('Consulting');
    expect(sheet).toContain('R&amp;D &lt;lab&gt;');
    expect(second).toContain('Second sheet');
  });

  it('splits a text line into columns on wide gaps', () => {
    expect(splitLineIntoColumns('Item      Amount')).toEqual(['Item', 'Amount']);
    expect(splitLineIntoColumns('One continuous sentence')).toEqual(['One continuous sentence']);
    expect(splitLineIntoColumns('   ')).toEqual([]);
  });
});

describe('pptx writer', () => {
  it('reads PNG dimensions', () => {
    expect(readImageSize(TINY_PNG, 'image/png')).toEqual({ width: 1, height: 1 });
  });

  it('builds a slide package from the bundled template', async () => {
    const template = new Uint8Array(
      readFileSync(new URL('../public/templates/sheaf-16x9.pptx', import.meta.url)),
    );
    const bytes = await buildPptxFromImages([{ data: TINY_PNG, mime: 'image/png' }], template);
    const zip = await JSZip.loadAsync(bytes);
    expect(zip.file('ppt/presentation.xml')).toBeTruthy();
    expect(zip.file('ppt/slides/slide1.xml')).toBeTruthy();
    expect(zip.file('ppt/media/page-1.png')).toBeTruthy();
    expect(zip.file('ppt/slides/slide2.xml')).toBeNull();
  });
});
