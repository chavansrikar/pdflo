const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const NS_CONTENT_TYPES = 'http://schemas.openxmlformats.org/package/2006/content-types';

export type XlsxSheet = {
  name: string;
  rows: string[][];
};

/** Escapes text for XML and removes control characters XML 1.0 forbids. */
export function xmlEscape(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Spreadsheet column name for a zero-based index: 0 → A, 26 → AA. */
export function columnName(index: number): string {
  let value = Math.max(0, Math.floor(index)) + 1;
  let name = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function uniqueSheetName(raw: string, used: Set<string>, index: number): string {
  const cleaned =
    raw
      .replace(/[\\/?*\[\]:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 31) || `Sheet ${index + 1}`;

  let candidate = cleaned;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = `${cleaned.slice(0, Math.max(1, 31 - suffix.length)).trimEnd()}${suffix}`;
    counter += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Plain decimal values that Excel should treat as numbers. Leading zeros,
 * currency symbols, thousands separators, percentages, and mixed text stay as
 * strings so invoice numbers, phone numbers, and postal codes are not mangled.
 */
const NUMERIC_CELL = /^-?(?:0|[1-9]\d{0,14})(?:\.\d{1,10})?$/;

function cellXml(value: string, columnIndex: number, rowNumber: number): string {
  const reference = `${columnName(columnIndex)}${rowNumber}`;
  if (NUMERIC_CELL.test(value)) {
    return `<c r="${reference}"><v>${value}</v></c>`;
  }
  return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
}

function sheetXml(sheet: XlsxSheet): string {
  let maxColumns = 0;
  for (const row of sheet.rows) {
    maxColumns = Math.max(maxColumns, row.length);
  }

  const widths = Array.from({ length: maxColumns }, () => 8);
  for (const row of sheet.rows) {
    row.forEach((cell, columnIndex) => {
      const longestLine = cell
        .split(/\r?\n/)
        .reduce((longest, line) => Math.max(longest, line.length), 0);
      widths[columnIndex] = Math.max(widths[columnIndex] ?? 8, Math.min(60, longestLine + 2));
    });
  }

  const columns = maxColumns
    ? `<cols>${widths
        .map(
          (width, index) =>
            `<col min="${index + 1}" max="${index + 1}" width="${Math.max(8, Math.min(60, width))}" customWidth="1"/>`,
        )
        .join('')}</cols>`
    : '';

  const rows = sheet.rows
    .map((row, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const cells = row
        .map((value, columnIndex) => {
          if (!value) return '';
          return cellXml(value, columnIndex, rowNumber);
        })
        .join('');
      return cells ? `<row r="${rowNumber}">${cells}</row>` : `<row r="${rowNumber}"/>`;
    })
    .join('');

  const lastColumn = columnName(Math.max(0, maxColumns - 1));
  const dimension = sheet.rows.length ? `A1:${lastColumn}${sheet.rows.length}` : 'A1';

  return (
    `${XML_HEADER}<worksheet xmlns="${NS_MAIN}">` +
    `<dimension ref="${dimension}"/>` +
    '<sheetViews><sheetView workbookViewId="0"/></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    columns +
    `<sheetData>${rows}</sheetData>` +
    '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>' +
    '</worksheet>'
  );
}

const STYLES_XML =
  `${XML_HEADER}<styleSheet xmlns="${NS_MAIN}">` +
  '<fonts count="1"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '<dxfs count="0"/>' +
  '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>' +
  '</styleSheet>';

/**
 * Writes a minimal but valid XLSX workbook using inline strings and numeric
 * cells. The builder is DOM-free so it can be exercised in Node tests.
 */
export async function buildXlsx(sheets: XlsxSheet[]): Promise<Uint8Array> {
  if (!sheets.length) throw new RangeError('Add at least one sheet.');

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const usedNames = new Set<string>();
  const normalized = sheets.map((sheet, index) => ({
    name: uniqueSheetName(sheet.name, usedNames, index),
    rows: sheet.rows,
  }));

  const contentTypes =
    `${XML_HEADER}<Types xmlns="${NS_CONTENT_TYPES}">` +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    normalized
      .map(
        (_, index) =>
          `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join('') +
    '</Types>';

  zip.file('[Content_Types].xml', contentTypes);
  zip.file(
    '_rels/.rels',
    `${XML_HEADER}<Relationships xmlns="${NS_PKG_REL}">` +
      `<Relationship Id="rId1" Type="${NS_REL}/officeDocument" Target="xl/workbook.xml"/>` +
      '</Relationships>',
  );

  const workbook =
    `${XML_HEADER}<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">` +
    '<bookViews><workbookView activeTab="0"/></bookViews>' +
    `<sheets>${normalized
      .map(
        (sheet, index) =>
          `<sheet name="${xmlEscape(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
      )
      .join('')}</sheets>` +
    '</workbook>';
  zip.file('xl/workbook.xml', workbook);

  const workbookRels =
    `${XML_HEADER}<Relationships xmlns="${NS_PKG_REL}">` +
    normalized
      .map(
        (_, index) =>
          `<Relationship Id="rId${index + 1}" Type="${NS_REL}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
      )
      .join('') +
    `<Relationship Id="rId${normalized.length + 1}" Type="${NS_REL}/styles" Target="styles.xml"/>` +
    '</Relationships>';
  zip.file('xl/_rels/workbook.xml.rels', workbookRels);
  zip.file('xl/styles.xml', STYLES_XML);

  normalized.forEach((sheet, index) => {
    zip.file(`xl/worksheets/sheet${index + 1}.xml`, sheetXml(sheet));
  });

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
