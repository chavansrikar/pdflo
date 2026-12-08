import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { extractText, type ExtractedPage } from './text-extract';
import { buildXlsx, type XlsxSheet } from './xlsx-writer';
import { EMPTY_TEXT_MESSAGE } from './pdf-to-text';

export type PdfToXlsxOptions = {
  oneSheetPerPage?: boolean;
  splitColumns?: boolean;
};

/**
 * Splits a text line on tabs or runs of two or more spaces. This is the only
 * table signal available from the text layer, so it is deliberately simple.
 */
export function splitLineIntoColumns(text: string): string[] {
  return text
    .split(/\t+|\s{2,}/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function pageRows(page: ExtractedPage, splitColumns: boolean): string[][] {
  return page.lines.map((line) => {
    const text = line.text.trim();
    if (!text) return [];
    if (!splitColumns) return [text];
    const columns = splitLineIntoColumns(text);
    return columns.length ? columns : [text];
  });
}

/**
 * Converts the PDF text layer into a spreadsheet. Each page becomes a sheet by
 * default; a single-sheet mode inserts page markers instead. Columns are
 * inferred from tabs and wide gaps, not from a real table model.
 */
export async function pdfToXlsx(
  input: PdfInput,
  options?: PdfToXlsxOptions,
): Promise<Uint8Array> {
  const document = await extractText(input);
  if (!document.text.trim()) {
    throw new PdfError(EMPTY_TEXT_MESSAGE, 'unsupported');
  }

  const oneSheetPerPage = options?.oneSheetPerPage ?? true;
  const splitColumns = options?.splitColumns ?? true;
  let sheets: XlsxSheet[];

  if (oneSheetPerPage) {
    sheets = document.pages.map((page) => ({
      name: `Page ${page.pageNumber}`,
      rows: pageRows(page, splitColumns),
    }));
  } else {
    const rows: string[][] = [];
    for (const page of document.pages) {
      if (rows.length) rows.push([]);
      rows.push([`Page ${page.pageNumber}`]);
      rows.push(...pageRows(page, splitColumns));
    }
    sheets = [{ name: 'Pages', rows }];
  }

  return buildXlsx(sheets);
}
