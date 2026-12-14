import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';
import { loadPdfLib } from './pdf-lib-lazy';

export type FormFieldSpec = {
  /** Zero-based page index. */
  pageIndex: number;
  /** Points from the left edge of the page. */
  x: number;
  /** Points from the bottom edge of the page (pdf-lib origin). */
  y: number;
  width: number;
  height: number;
  type: 'text' | 'checkbox';
  name: string;
};

/**
 * Adds editable AcroForm fields to a copy of the PDF. The page content is
 * never rasterized: pdf-lib attaches real text-field and check-box widgets
 * to the existing pages, so recipients can fill them in any PDF reader.
 * Coordinates are pdf-lib points with a bottom-left origin; a standard A4
 * page is about 595 × 842 points. Duplicate names (including names already
 * present in the PDF) are made unique with `-2`, `-3`, … suffixes.
 */
export async function createFormFields(
  input: PdfInput,
  fields: FormFieldSpec[],
): Promise<Uint8Array> {
  if (!Array.isArray(fields) || fields.length === 0) {
    throw new RangeError('Add at least one field to create a fillable form.');
  }

  const { StandardFonts } = await loadPdfLib();
  const document = await loadPdf(input.data);
  const pageCount = document.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  const form = document.getForm();
  const usedNames = new Set(form.getFields().map((field) => field.getName()));

  // Validate everything up front so a bad spec never leaves a half-built form.
  const prepared = fields.map((spec) => {
    const name = typeof spec.name === 'string' ? spec.name.trim() : '';
    if (!name) {
      throw new RangeError('Every field needs a name. Give each field a name and try again.');
    }
    if (spec.type !== 'text' && spec.type !== 'checkbox') {
      throw new RangeError('Each field must be a text field or a checkbox.');
    }
    if (!Number.isInteger(spec.pageIndex) || spec.pageIndex < 0 || spec.pageIndex >= pageCount) {
      throw new RangeError(
        `The “${name}” field is outside this PDF, which has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`,
      );
    }

    const page = document.getPage(spec.pageIndex);
    const { width: pageWidth, height: pageHeight } = page.getSize();
    const { x, y, width, height } = spec;
    if (
      ![x, y, width, height].every(Number.isFinite) ||
      x < 0 ||
      y < 0 ||
      width <= 0 ||
      height <= 0 ||
      x + width > pageWidth + 1e-6 ||
      y + height > pageHeight + 1e-6
    ) {
      throw new RangeError(
        `The “${name}” field must sit inside page ${spec.pageIndex + 1} and have a positive width and height.`,
      );
    }

    let uniqueName = name;
    let suffix = 2;
    while (usedNames.has(uniqueName)) {
      uniqueName = `${name}-${suffix}`;
      suffix += 1;
    }
    usedNames.add(uniqueName);
    return { spec, page, name: uniqueName };
  });

  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const { spec, page, name } of prepared) {
    const rect = { x: spec.x, y: spec.y, width: spec.width, height: spec.height };
    if (spec.type === 'text') {
      form.createTextField(name).addToPage(page, rect);
    } else {
      form.createCheckBox(name).addToPage(page, rect);
    }
  }

  try {
    form.updateFieldAppearances(font);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/winansi|encoding|character/i.test(message)) {
      throw new PdfError(
        'A form value uses characters the built-in PDF font cannot draw. Use Latin letters and accents instead.',
        'unsupported',
      );
    }
    throw error;
  }

  return sealPdf(document, `${safeBaseName(input.name)} — fillable form`);
}
