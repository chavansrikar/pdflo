import { PdfError } from '@/lib/pdf/errors';

export type XlsxCell = { value: string; type: 'string' | 'number' | 'boolean' | 'date' | 'empty' };
export type XlsxSheet = { name: string; rows: XlsxCell[][]; columnWidths?: number[]; merges?: string[] };
export type XlsxWorkbook = {
  sheets: XlsxSheet[];
  /** Human-readable truncation notes (sheets/rows/cells/merges dropped at caps). */
  warnings: string[];
};

const MAX_OFFICE_BYTES = 100 * 1024 * 1024;
const MAX_SHEETS = 50;
const MAX_ROWS = 5_000;
const MAX_COLUMNS = 100;
const MAX_CELLS = 100_000;
const MAX_MERGES = 2_000;

const EMPTY_CELL: XlsxCell = { value: '', type: 'empty' };

const BUILTIN_DATE_FORMAT_IDS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51,
  52, 53, 54, 55, 56, 57, 58,
]);

type XmlRecord = Record<string, unknown>;

type ZipLike = { file: (path: string) => unknown };

function asRecord(value: unknown): XmlRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as XmlRecord) : {};
}

function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function attrString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return undefined;
}

function attrNumber(value: unknown): number | undefined {
  const text = attrString(value);
  if (text === undefined || text.trim() === '') return undefined;
  const number = Number(text);
  return Number.isFinite(number) ? number : undefined;
}

function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  const record = asRecord(value);
  const text = record['#text'];
  if (typeof text === 'string') return text;
  if (typeof text === 'number') return String(text);
  return '';
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_match, decimal: string) => {
      const code = Number.parseInt(decimal, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/_x([0-9a-f]{4})_/gi, (_match, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
}

function columnIndexFromRef(ref: string): number {
  const letters = /^([A-Z]+)/i.exec(ref)?.[1] ?? '';
  let index = 0;
  for (const letter of letters.toUpperCase()) {
    index = index * 26 + (letter.charCodeAt(0) - 64);
  }
  return Math.max(0, index - 1);
}

function resolveZipPath(baseDir: string, target: string): string {
  const clean = target.replace(/\\/g, '/').trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(clean)) return clean;
  const parts = (clean.startsWith('/') ? clean.slice(1) : `${baseDir}/${clean}`).split('/');
  const output: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') output.pop();
    else output.push(part);
  }
  return output.join('/');
}

function assertZipSignature(data: Uint8Array, label: string): void {
  const valid =
    data.length >= 4 &&
    data[0] === 0x50 &&
    data[1] === 0x4b &&
    (data[2] === 0x03 || data[2] === 0x05 || data[2] === 0x07);
  if (!valid) {
    throw new PdfError(
      `That file is not a valid ${label}. It may be damaged or renamed from another format.`,
      'invalid',
    );
  }
}

async function readZipText(zip: ZipLike, path: string): Promise<string | null> {
  const entry = zip.file(path) as { async: (type: 'string') => Promise<string> } | null;
  if (!entry) return null;
  try {
    return await entry.async('string');
  } catch {
    return null;
  }
}

function isDateFormatCode(formatCode: string): boolean {
  if (!formatCode) return false;
  const cleaned = formatCode
    .replace(/"[^"]*"/g, '')
    .replace(/\\./g, '')
    .replace(/\[[^\]]*\]/g, (match) => (/^(?:h+|m+|s+)$/i.test(match.slice(1, -1)) ? 'h' : ''));
  return /[ymdhs]/i.test(cleaned);
}

function isDateStyle(numFmtId: number, customFormats: Map<number, string>): boolean {
  const code = customFormats.get(numFmtId);
  if (code) return isDateFormatCode(code);
  return BUILTIN_DATE_FORMAT_IDS.has(numFmtId);
}

type NumberFormat = { percent: boolean; decimals: number; symbol?: string; thousands: boolean };

const BUILTIN_NUMBER_FORMATS = new Map<number, NumberFormat>([
  [3, { percent: false, decimals: 0, thousands: true }],
  [4, { percent: false, decimals: 2, thousands: true }],
  [9, { percent: true, decimals: 0, thousands: false }],
  [10, { percent: true, decimals: 2, thousands: false }],
  [39, { percent: false, decimals: 2, thousands: true }],
  [40, { percent: false, decimals: 2, thousands: true }],
  [44, { percent: false, decimals: 2, symbol: '$', thousands: true }],
]);

/**
 * Recognises only the common numeric display formats: built-in percent
 * (9/10) and thousands/currency ids, plus custom (164+) codes containing
 * `%`, a currency symbol, or `#,##0`. No full format parser: the first
 * `;`-section decides percent/symbol, and trailing `.00…` sets decimals.
 */
function numberFormatForStyle(
  numFmtId: number,
  customFormats: Map<number, string>,
): NumberFormat | null {
  const code = customFormats.get(numFmtId);
  if (!code) return BUILTIN_NUMBER_FORMATS.get(numFmtId) ?? null;
  if (isDateFormatCode(code)) return null;
  const firstSection = code.split(';')[0] ?? code;
  const percent = firstSection.includes('%');
  const thousands = firstSection.includes('#,##');
  const symbol = /[$€£¥]/.exec(firstSection)?.[0];
  if (!percent && !symbol && !thousands) return null;
  const fraction = /\.0+/.exec(firstSection)?.[0];
  const decimals = fraction ? fraction.length - 1 : 0;
  return { percent, decimals, ...(symbol ? { symbol } : {}), thousands };
}

function formatNumericValue(value: number, format: NumberFormat): string {
  const scaled = format.percent ? value * 100 : value;
  const sign = scaled < 0 ? '-' : '';
  const fixed = Math.abs(scaled).toFixed(format.decimals);
  const [intPart = '0', fracPart] = fixed.split('.');
  const grouped = format.thousands
    ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    : intPart;
  const body = fracPart !== undefined ? `${grouped}.${fracPart}` : grouped;
  return format.percent ? `${sign}${body}%` : `${sign}${format.symbol ?? ''}${body}`;
}

function columnNameFromIndex(index: number): string {
  let remaining = Math.max(0, Math.floor(index)) + 1;
  let name = '';
  while (remaining > 0) {
    const remainder = (remaining - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return name;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatDate(date: Date): string {
  const datePart = `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = date.getUTCSeconds();
  if (hours || minutes || seconds) {
    return `${datePart} ${pad2(hours)}:${pad2(minutes)}${seconds ? `:${pad2(seconds)}` : ''}`;
  }
  return datePart;
}

/** Excel stores dates as days since 1899-12-30 (the epoch already corrects the 1900 leap bug). */
function excelSerialToDate(serial: number): Date | null {
  const milliseconds = Math.round((serial - 25569) * 86_400_000);
  const date = new Date(milliseconds);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateValueFromText(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const serial = Number(trimmed);
  if (Number.isFinite(serial)) {
    const date = excelSerialToDate(serial);
    return date ? formatDate(date) : null;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : formatDate(parsed);
}

function sharedStringText(value: unknown): string {
  const record = asRecord(value);
  const parts: string[] = [];
  if (record.t !== undefined) parts.push(textOf(record.t));
  for (const run of asArray(record.r)) {
    const runRecord = asRecord(run);
    if (runRecord.t !== undefined) parts.push(textOf(runRecord.t));
  }
  return decodeXmlEntities(parts.join(''));
}

function inlineStringText(value: unknown): string {
  const record = asRecord(value);
  const parts: string[] = [];
  if (record.t !== undefined) parts.push(textOf(record.t));
  for (const run of asArray(record.r)) {
    const runRecord = asRecord(run);
    if (runRecord.t !== undefined) parts.push(textOf(runRecord.t));
  }
  return decodeXmlEntities(parts.join(''));
}

function emptyCell(): XlsxCell {
  return { value: '', type: 'empty' };
}

/**
 * Reads an .xlsx/.xlsm workbook in the browser. Handles shared and inline
 * strings, numbers, booleans, dates and basic column widths. Formulas are not
 * evaluated: the cached value is used when the workbook contains one.
 */
export async function readXlsx(file: File): Promise<XlsxWorkbook> {
  if (!file || file.size === 0) {
    throw new PdfError('That file is empty. Choose an Excel workbook with at least one sheet.', 'empty');
  }
  if (file.size > MAX_OFFICE_BYTES) {
    throw new PdfError(
      'This workbook is larger than the 100 MB limit. Split it into smaller workbooks and try again.',
      'too-large',
    );
  }
  if (/\.(xls|xlsb)$/i.test(file.name)) {
    throw new PdfError(
      'This is an older Excel format. Save the workbook as .xlsx in Excel, then try again.',
      'unsupported',
    );
  }

  let data: Uint8Array;
  try {
    data = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new PdfError('This workbook could not be read from your device.', 'invalid');
  }
  assertZipSignature(data, 'Excel workbook');

  let zip: ZipLike;
  try {
    const { default: JSZip } = await import('jszip');
    zip = (await JSZip.loadAsync(data)) as unknown as ZipLike;
  } catch {
    throw new PdfError(
      'That file is not a valid Excel workbook. It may be damaged or renamed from another format.',
      'invalid',
    );
  }

  const workbookXml = await readZipText(zip, 'xl/workbook.xml');
  if (!workbookXml) {
    throw new PdfError('This workbook does not contain a readable workbook part. It may be damaged.', 'invalid');
  }

  const { XMLParser } = await import('fast-xml-parser');
  const parser = new XMLParser({
    removeNSPrefix: true,
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    processEntities: false,
    allowBooleanAttributes: true,
    parseTagValue: false,
    trimValues: false,
  });

  const workbook = asRecord(asRecord(parser.parse(workbookXml)).workbook);
  const allSheetNodes = asArray(asRecord(workbook.sheets).sheet);
  const sheetNodes = allSheetNodes.slice(0, MAX_SHEETS);
  if (sheetNodes.length === 0) {
    throw new PdfError('This workbook has no sheets to convert.', 'empty');
  }

  const droppedSheets = Math.max(0, allSheetNodes.length - sheetNodes.length);
  let droppedRows = 0;
  let droppedCells = 0;
  let droppedMerges = 0;
  let formulaWithoutCachedValueCount = 0;
  const formulaWithoutCachedValueLocations: string[] = [];

  const relationships = new Map<string, string>();
  const relsXml = await readZipText(zip, 'xl/_rels/workbook.xml.rels');
  if (relsXml) {
    const relsRoot = asRecord(asRecord(parser.parse(relsXml)).Relationships);
    for (const rel of asArray(relsRoot.Relationship)) {
      const record = asRecord(rel);
      const id = attrString(record['@_Id']);
      const target = attrString(record['@_Target']);
      if (id && target) relationships.set(id, target);
    }
  }

  const sharedStrings: string[] = [];
  const sharedStringsXml = await readZipText(zip, 'xl/sharedStrings.xml');
  if (sharedStringsXml) {
    const sst = asRecord(asRecord(parser.parse(sharedStringsXml)).sst);
    for (const item of asArray(sst.si)) sharedStrings.push(sharedStringText(item));
  }

  const customFormats = new Map<number, string>();
  const dateStyles: boolean[] = [];
  const numberFormats: (NumberFormat | null)[] = [];
  const stylesXml = await readZipText(zip, 'xl/styles.xml');
  if (stylesXml) {
    const styleSheet = asRecord(asRecord(parser.parse(stylesXml)).styleSheet);
    for (const format of asArray(asRecord(styleSheet.numFmts).numFmt)) {
      const record = asRecord(format);
      const id = attrNumber(record['@_numFmtId']);
      const code = attrString(record['@_formatCode']);
      if (id !== undefined && code) customFormats.set(id, decodeXmlEntities(code));
    }
    for (const xf of asArray(asRecord(styleSheet.cellXfs).xf)) {
      const id = attrNumber(asRecord(xf)['@_numFmtId']) ?? 0;
      dateStyles.push(isDateStyle(id, customFormats));
      numberFormats.push(numberFormatForStyle(id, customFormats));
    }
  }

  const sheets: XlsxSheet[] = [];

  for (let sheetIndex = 0; sheetIndex < sheetNodes.length; sheetIndex += 1) {
    const sheetRecord = asRecord(sheetNodes[sheetIndex]);
    const name = attrString(sheetRecord['@_name'])?.trim() || `Sheet ${sheetIndex + 1}`;
    const relationshipId = attrString(sheetRecord['@_id']);
    const target = relationshipId ? relationships.get(relationshipId) : undefined;
    const sheetPath = target
      ? resolveZipPath('xl', target)
      : `xl/worksheets/sheet${sheetIndex + 1}.xml`;
    const sheetXml = await readZipText(zip, sheetPath);
    if (!sheetXml) continue;

    const worksheet = asRecord(asRecord(parser.parse(sheetXml)).worksheet);
    const rowNodes = asArray(asRecord(worksheet.sheetData).row);
    const cellMap = new Map<number, Map<number, XlsxCell>>();
    let maxRow = 0;
    let maxColumn = 0;
    let cellCount = 0;
    let lastRow = 0;

    for (let rowPos = 0; rowPos < rowNodes.length; rowPos += 1) {
      const rowNode = rowNodes[rowPos];
      const row = asRecord(rowNode);
      const rowIndex = attrNumber(row['@_r']) ?? lastRow + 1;
      lastRow = rowIndex;
      if (rowIndex < 1 || rowIndex > MAX_ROWS) {
        droppedRows += 1;
        droppedCells += asArray(row.c).length;
        continue;
      }
      let lastColumn = -1;

      const rowCells = asArray(row.c);
      for (let cellPos = 0; cellPos < rowCells.length; cellPos += 1) {
        const cellNode = rowCells[cellPos];
        if (cellCount >= MAX_CELLS) {
          droppedCells += rowCells.length - cellPos;
          break;
        }
        const cell = asRecord(cellNode);
        const reference = attrString(cell['@_r']);
        const columnIndex = reference ? columnIndexFromRef(reference) : lastColumn + 1;
        lastColumn = columnIndex;
        if (columnIndex < 0 || columnIndex >= MAX_COLUMNS) {
          droppedCells += 1;
          continue;
        }

        const cellType = attrString(cell['@_t']) ?? 'n';
        const styleIndex = attrNumber(cell['@_s']) ?? 0;
        const rawValue = textOf(cell.v).trim();

        // Formulas are not evaluated, so a formula without a cached <v>
        // (or with an empty-string cached result) would render blank.
        // Surface that instead of losing the cell silently.
        if (cell.f !== undefined && (cell.v === undefined || rawValue === '')) {
          formulaWithoutCachedValueCount += 1;
          if (formulaWithoutCachedValueLocations.length < 5) {
            const ref = reference ?? `${columnNameFromIndex(columnIndex)}${rowIndex}`;
            formulaWithoutCachedValueLocations.push(`${name}!${ref}`);
          }
        }
        let parsed: XlsxCell;

        if (cellType === 'inlineStr') {
          parsed = { value: inlineStringText(cell.is), type: 'string' };
        } else if (cellType === 's') {
          const sharedIndex = Number(rawValue);
          const text = Number.isInteger(sharedIndex) ? (sharedStrings[sharedIndex] ?? '') : '';
          parsed = { value: text, type: 'string' };
        } else if (cellType === 'b') {
          parsed = { value: rawValue === '1' || rawValue.toLowerCase() === 'true' ? 'TRUE' : 'FALSE', type: 'boolean' };
        } else if (cellType === 'd') {
          const value = dateValueFromText(rawValue);
          parsed = value ? { value, type: 'date' } : emptyCell();
        } else if (cellType === 'e') {
          parsed = rawValue ? { value: decodeXmlEntities(rawValue), type: 'string' } : emptyCell();
        } else if (cellType === 'str') {
          parsed = rawValue ? { value: decodeXmlEntities(textOf(cell.v)), type: 'string' } : emptyCell();
        } else if (rawValue === '') {
          parsed = emptyCell();
        } else if (dateStyles[styleIndex]) {
          const value = dateValueFromText(rawValue);
          parsed = value ? { value, type: 'date' } : { value: rawValue, type: 'number' };
        } else {
          const number = Number(rawValue);
          if (Number.isFinite(number) && rawValue !== '') {
            const numberFormat = numberFormats[styleIndex] ?? null;
            parsed = {
              value: numberFormat ? formatNumericValue(number, numberFormat) : String(number),
              type: 'number',
            };
          } else {
            parsed = { value: decodeXmlEntities(textOf(cell.v)), type: 'string' };
          }
        }

        if (!cellMap.has(rowIndex)) cellMap.set(rowIndex, new Map());
        cellMap.get(rowIndex)?.set(columnIndex, parsed);
        cellCount += 1;
        if (rowIndex > maxRow) maxRow = rowIndex;
        if (columnIndex > maxColumn) maxColumn = columnIndex;
      }

      if (cellCount >= MAX_CELLS) {
        for (let rest = rowPos + 1; rest < rowNodes.length; rest += 1) {
          droppedRows += 1;
          droppedCells += asArray(asRecord(rowNodes[rest]).c).length;
        }
        break;
      }
    }

    const rows: XlsxCell[][] = [];
    for (let rowIndex = 1; rowIndex <= maxRow; rowIndex += 1) {
      const source = cellMap.get(rowIndex);
      const row: XlsxCell[] = [];
      for (let columnIndex = 0; columnIndex <= maxColumn; columnIndex += 1) {
        row.push(source?.get(columnIndex) ?? EMPTY_CELL);
      }
      rows.push(row);
    }

    const columnWidths: number[] = [];
    let hasWidths = false;
    for (const colNode of asArray(asRecord(worksheet.cols).col)) {
      const col = asRecord(colNode);
      const min = attrNumber(col['@_min']);
      const max = attrNumber(col['@_max']);
      const width = attrNumber(col['@_width']);
      if (min === undefined || max === undefined || width === undefined || width <= 0) continue;
      hasWidths = true;
      for (let index = min; index <= Math.min(max, MAX_COLUMNS); index += 1) {
        if (index >= 1) columnWidths[index - 1] = width;
      }
    }
    for (let index = 0; index < columnWidths.length; index += 1) {
      if (!columnWidths[index]) columnWidths[index] = 0;
    }

    const merges: string[] = [];
    const mergeNodes = asArray(asRecord(worksheet.mergeCells).mergeCell);
    for (let mergePos = 0; mergePos < mergeNodes.length; mergePos += 1) {
      if (merges.length >= MAX_MERGES) {
        droppedMerges += mergeNodes.length - mergePos;
        break;
      }
      const ref = attrString(asRecord(mergeNodes[mergePos])['@_ref']);
      if (ref) merges.push(ref);
    }

    sheets.push({
      name,
      rows,
      ...(hasWidths ? { columnWidths } : {}),
      ...(merges.length ? { merges } : {}),
    });
  }

  if (sheets.length === 0) {
    throw new PdfError('This workbook does not contain any readable worksheets.', 'invalid');
  }

  const warnings: string[] = [];
  if (droppedSheets > 0) {
    warnings.push(
      `${droppedSheets} ${droppedSheets === 1 ? 'sheet was' : 'sheets were'} omitted because only the first ${MAX_SHEETS} sheets are read.`,
    );
  }
  if (droppedRows > 0) {
    warnings.push(
      `${droppedRows} ${droppedRows === 1 ? 'row was' : 'rows were'} omitted because the per-sheet row limit (${MAX_ROWS.toLocaleString()}) or cell limit was reached.`,
    );
  }
  if (droppedCells > 0) {
    warnings.push(
      `${droppedCells.toLocaleString()} ${droppedCells === 1 ? 'cell was' : 'cells were'} omitted because the column limit (${MAX_COLUMNS}), row limit, or per-sheet cell limit (${MAX_CELLS.toLocaleString()}) was reached.`,
    );
  }
  if (droppedMerges > 0) {
    warnings.push(
      `${droppedMerges} merged-cell ${droppedMerges === 1 ? 'range was' : 'ranges were'} omitted because only the first ${MAX_MERGES.toLocaleString()} per sheet are kept.`,
    );
  }
  if (formulaWithoutCachedValueCount > 0) {
    const locations = formulaWithoutCachedValueLocations.length
      ? ` (e.g. ${formulaWithoutCachedValueLocations.join(', ')})`
      : '';
    warnings.push(
      `${formulaWithoutCachedValueCount} formula ${formulaWithoutCachedValueCount === 1 ? 'cell has' : 'cells have'} no cached value and will appear blank in the PDF${locations}. Open and recalculate the workbook in Excel, then save it again so calculated values are stored.`,
    );
  }

  return { sheets, warnings };
}
