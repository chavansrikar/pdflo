import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';

/**
 * `src/lib/pdf/render.ts` targets the browser (worker URL + DOM canvas).
 * Replace it with a Node stand-in backed by the real pdf.js text layer, the
 * same pattern as pdf-to-html.test.ts, so `extractText` sees genuine text.
 */
vi.mock('@/lib/pdf/render', () => {
  async function openPdfDocument(data: Uint8Array) {
    const pdfjs = await import('pdfjs-dist');
    return pdfjs.getDocument({
      data: new Uint8Array(data),
      useSystemFonts: true,
      verbosity: 0,
    }).promise;
  }

  function unsupported(name: string): never {
    throw new Error(`${name} is not available in the excel-fidelity Node tests.`);
  }

  return {
    openPdfDocument,
    createCanvas: () => unsupported('createCanvas'),
    canvasToJpegBytes: () => unsupported('canvasToJpegBytes'),
    renderPdfPage: () => unsupported('renderPdfPage'),
  };
});

import { excelToPdfDetailed } from '@/lib/convert/excel-to-pdf';
import { readXlsx } from '@/lib/convert/xlsx-reader';
import { extractText } from '@/lib/convert/text-extract';

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

const DEFAULT_STYLES =
  `${XML_HEADER}<styleSheet xmlns="${NS_MAIN}">` +
  '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>' +
  '</styleSheet>';

async function fontBytes(): Promise<{ regular: Uint8Array; bold: Uint8Array }> {
  const fontsDir = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    'public',
    'fonts',
  );
  return {
    regular: new Uint8Array(await readFile(path.join(fontsDir, 'NotoSans-Regular.ttf'))),
    bold: new Uint8Array(await readFile(path.join(fontsDir, 'NotoSans-Bold.ttf'))),
  };
}

/** Hand-rolls a minimal one-sheet workbook, mirroring the fixture generator. */
async function buildWorkbookFile(options: {
  sheetInner: string;
  stylesXml?: string;
  name?: string;
}): Promise<File> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `${XML_HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '</Types>',
  );
  zip.file(
    '_rels/.rels',
    `${XML_HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>',
  );
  zip.file(
    'xl/workbook.xml',
    `${XML_HEADER}<workbook xmlns="${NS_MAIN}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      '<sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>',
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `${XML_HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '</Relationships>',
  );
  zip.file(
    'xl/worksheets/sheet1.xml',
    `${XML_HEADER}<worksheet xmlns="${NS_MAIN}">${options.sheetInner}</worksheet>`,
  );
  zip.file('xl/styles.xml', options.stylesXml ?? DEFAULT_STYLES);
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  return new File([new Uint8Array(bytes)], options.name ?? 'fidelity.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

async function pdfText(bytes: Uint8Array): Promise<string> {
  const document = await extractText({ name: 'out.pdf', data: bytes });
  return document.text;
}

describe('Excel to PDF fidelity', () => {
  it('renders a merged A1:B1 title once, spanning both columns, and skips covered cells', async () => {
    const file = await buildWorkbookFile({
      sheetInner:
        '<cols><col min="1" max="2" width="12" customWidth="1"/></cols>' +
        '<sheetData>' +
        '<row r="1">' +
        '<c r="A1" t="inlineStr"><is><t>Annual Summary 2026</t></is></c>' +
        '<c r="B1" t="inlineStr"><is><t>HiddenCoveredText</t></is></c>' +
        '</row>' +
        '<row r="2">' +
        '<c r="A2" t="inlineStr"><is><t>Item</t></is></c>' +
        '<c r="B2" t="inlineStr"><is><t>Amount</t></is></c>' +
        '</row>' +
        '<row r="3">' +
        '<c r="A3" t="inlineStr"><is><t>Apples</t></is></c>' +
        '<c r="B3"><v>12</v></c>' +
        '</row>' +
        '</sheetData>' +
        '<mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells>',
    });

    const workbook = await readXlsx(file);
    expect(workbook.sheets[0]?.merges).toEqual(['A1:B1']);

    const { bytes, warnings } = await excelToPdfDetailed(file, {
      fontBytes: await fontBytes(),
    });
    expect(warnings).toEqual([]);

    const text = await pdfText(bytes);
    // The full title on one extracted line proves it wrapped against the
    // combined A+B width; a single column would wrap it onto two lines.
    expect(text).toContain('Annual Summary 2026');
    expect(text.match(/Annual Summary 2026/g)).toHaveLength(1);
    expect(text).not.toContain('HiddenCoveredText');
    expect(text).toContain('Apples');
  });

  it('clips a merge crossing a page-column split instead of repeating or overflowing it', async () => {
    const headerCells = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
      .map(
        (letter, index) =>
          `<c r="${letter}2" t="inlineStr"><is><t>Col${index + 1}</t></is></c>`,
      )
      .join('');
    const file = await buildWorkbookFile({
      sheetInner:
        '<cols><col min="1" max="8" width="20" customWidth="1"/></cols>' +
        '<sheetData>' +
        '<row r="1"><c r="A1" t="inlineStr"><is><t>Wide Title Spans All Columns</t></is></c></row>' +
        `<row r="2">${headerCells}</row>` +
        '<row r="3">' +
        '<c r="A3" t="inlineStr"><is><t>one</t></is></c>' +
        '<c r="H3" t="inlineStr"><is><t>eight</t></is></c>' +
        '</row>' +
        '</sheetData>' +
        '<mergeCells count="1"><mergeCell ref="A1:H1"/></mergeCells>',
    });

    const { bytes } = await excelToPdfDetailed(file, { fontBytes: await fontBytes() });
    const text = await pdfText(bytes);
    expect(text).toContain('Wide Title Spans All Columns');
    expect(text.match(/Wide Title Spans All Columns/g)).toHaveLength(1);
    expect(text).toContain('eight');
  });

  it('warns about formula cells with no cached value (including empty-string results)', async () => {
    const file = await buildWorkbookFile({
      sheetInner:
        '<sheetData>' +
        '<row r="1">' +
        '<c r="A1" t="inlineStr"><is><t>Item</t></is></c>' +
        '<c r="B1" t="inlineStr"><is><t>Computed</t></is></c>' +
        '<c r="C1" t="inlineStr"><is><t>Cached</t></is></c>' +
        '<c r="D1" t="inlineStr"><is><t>BlankResult</t></is></c>' +
        '</row>' +
        '<row r="2">' +
        '<c r="A2" t="inlineStr"><is><t>Widget</t></is></c>' +
        '<c r="B2"><f>A2*2</f></c>' +
        '<c r="C2"><f>1+1</f><v>2</v></c>' +
        '<c r="D2" t="str"><f>""</f><v></v></c>' +
        '</row>' +
        '</sheetData>',
    });

    const workbook = await readXlsx(file);
    const readerWarnings = workbook.warnings.join('\n');
    expect(readerWarnings).toMatch(/2 formula cells have no cached value/i);
    expect(readerWarnings).toContain('Data!B2');
    expect(readerWarnings).toContain('Data!D2');
    expect(readerWarnings).not.toContain('C2');

    const { bytes, warnings } = await excelToPdfDetailed(file, {
      fontBytes: await fontBytes(),
    });
    const joined = warnings.join('\n');
    expect(joined).toMatch(/formula/i);
    expect(joined).toMatch(/no cached value.*appear blank/i);
    expect(joined).toContain('Data!B2');

    // The cached formula still renders; the uncached one stays blank.
    const text = await pdfText(bytes);
    expect(text).toContain('Widget');
    expect(text).toContain('2');
  });

  it('formats percent and currency cells instead of printing the raw numbers', async () => {
    const stylesXml =
      `${XML_HEADER}<styleSheet xmlns="${NS_MAIN}">` +
      '<numFmts count="1"><numFmt numFmtId="164" formatCode="$#,##0.00"/></numFmts>' +
      '<cellXfs count="3">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
      '</cellXfs>' +
      '</styleSheet>';

    const file = await buildWorkbookFile({
      stylesXml,
      sheetInner:
        '<sheetData>' +
        '<row r="1">' +
        '<c r="A1" t="inlineStr"><is><t>Item</t></is></c>' +
        '<c r="B1" t="inlineStr"><is><t>Share</t></is></c>' +
        '<c r="C1" t="inlineStr"><is><t>Price</t></is></c>' +
        '</row>' +
        '<row r="2">' +
        '<c r="A2" t="inlineStr"><is><t>Widget</t></is></c>' +
        '<c r="B2" s="1"><v>0.5</v></c>' +
        '<c r="C2" s="2"><v>1234.5</v></c>' +
        '</row>' +
        '</sheetData>',
    });

    const workbook = await readXlsx(file);
    expect(workbook.sheets[0]?.rows[1]?.map((cell) => cell.value)).toEqual([
      'Widget',
      '50%',
      '$1,234.50',
    ]);

    const { bytes } = await excelToPdfDetailed(file, { fontBytes: await fontBytes() });
    const text = await pdfText(bytes);
    expect(text).toContain('50%');
    expect(text).toContain('$1,234.50');
    expect(text).not.toContain('0.5');
  });
});
