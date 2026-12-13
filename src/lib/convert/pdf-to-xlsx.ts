import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { extractText, type ExtractedPage } from './text-extract';
import { buildXlsx, type XlsxSheet } from './xlsx-writer';
import { EMPTY_TEXT_MESSAGE } from './pdf-to-text';

export type PdfToXlsxOptions = {
  oneSheetPerPage?: boolean;
  splitColumns?: boolean;
};

/** Excel workbooks hold at most 255 sheets; past that, pages share one sheet. */
export const MAX_XLSX_SHEETS = 255;

export type PdfToXlsxResult = {
  bytes: Uint8Array;
  pageCount: number;
  /** Effective mode after the sheet-count guard is applied. */
  oneSheetPerPage: boolean;
  warnings: string[];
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
    // Wide gaps were preserved as separate runs during extraction. If a line
    // has none, fall back to tabs and repeated spaces inside the text layer.
    const columns = line.runs.map((run) => run.text.trim()).filter(Boolean);
    if (columns.length > 1) return columns;
    const fallback = splitLineIntoColumns(text);
    return fallback.length ? fallback : [text];
  });
}

/**
 * Converts the PDF text layer into a spreadsheet. Each page becomes a sheet by
 * default; a single-sheet mode inserts page markers instead. Columns are
 * inferred from tabs and wide gaps, not from a real table model.
 *
 * Excel allows at most 255 sheets, so a PDF with more pages than that is
 * always put on a single sheet (with a warning) even when one-sheet-per-page
 * was requested — callers can surface `warnings` in their result note.
 */
export async function pdfToXlsxDetailed(
  input: PdfInput,
  options?: PdfToXlsxOptions,
): Promise<PdfToXlsxResult> {
  const document = await extractText(input);
  if (!document.text.trim()) {
    throw new PdfError(EMPTY_TEXT_MESSAGE, 'unsupported');
  }

  const requestedOneSheetPerPage = options?.oneSheetPerPage ?? true;
  const pageCount = document.pages.length;
  const warnings: string[] = [];
  let oneSheetPerPage = requestedOneSheetPerPage;
  if (requestedOneSheetPerPage && pageCount > MAX_XLSX_SHEETS) {
    oneSheetPerPage = false;
    warnings.push(
      `This PDF has ${pageCount} pages, more than the ${MAX_XLSX_SHEETS} sheets Excel allows, so all pages were put on a single sheet instead of one sheet per page.`,
    );
  }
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

  return { bytes: await buildXlsx(sheets), pageCount, oneSheetPerPage, warnings };
}

export async function pdfToXlsx(
  input: PdfInput,
  options?: PdfToXlsxOptions,
): Promise<Uint8Array> {
  return (await pdfToXlsxDetailed(input, options)).bytes;
}
