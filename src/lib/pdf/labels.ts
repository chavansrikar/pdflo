import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { PdfError } from './errors';
import { sealPdf } from './io';

export type PageLabelStyle = 'decimal' | 'roman-lower' | 'roman-upper' | 'alpha-lower';

export type PageLabelRange = {
  /** One-based page number where this style begins. */
  start: number;
  style: PageLabelStyle;
  /** Text printed before the number, e.g. "A-" or "". */
  prefix?: string;
  /** Number to start counting from at `start`. Defaults to 1. */
  first?: number;
};

const STYLE_NAMES: Record<PageLabelStyle, string> = {
  decimal: 'D',
  'roman-lower': 'r',
  'roman-upper': 'R',
  'alpha-lower': 'a',
};

/** Adds PDF page labels so viewers show i, ii, 1, 2 instead of only 1, 2, 3. */
export async function addPageLabels(input: PdfInput, ranges: PageLabelRange[]): Promise<Uint8Array> {
  const { PDFDocument, PDFName, PDFNumber, PDFString } = await loadPdfLib();
  const pdf = await PDFDocument.load(input.data, { updateMetadata: false });
  const count = pdf.getPageCount();
  if (!ranges.length) throw new PdfError('Add at least one label range.', 'empty');

  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  if (sorted[0]!.start !== 1) {
    throw new RangeError('The first label range must start at page 1.');
  }
  for (const range of sorted) {
    if (!Number.isInteger(range.start) || range.start < 1 || range.start > count) {
      throw new RangeError(`Label start must be a page between 1 and ${count}.`);
    }
  }

  const nums: unknown[] = [];
  for (const range of sorted) {
    const dict: Record<string, unknown> = {
      S: PDFName.of(STYLE_NAMES[range.style]),
      St: PDFNumber.of(Math.max(1, range.first ?? 1)),
    };
    if (range.prefix) dict.P = PDFString.of(range.prefix);
    nums.push(PDFNumber.of(range.start - 1), pdf.context.obj(dict as never));
  }

  pdf.catalog.set(PDFName.of('PageLabels'), pdf.context.obj({ Nums: nums } as never));
  return sealPdf(pdf, `${input.name.replace(/\.pdf$/i, '')} — labelled`);
}
