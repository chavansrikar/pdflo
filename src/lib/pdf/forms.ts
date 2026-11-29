import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
} from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { PdfError } from './errors';
import { sealPdf } from './io';

export type FormFieldInfo = {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'other';
  value: string;
};

async function load(input: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(input, { updateMetadata: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/encrypted/i.test(message)) {
      throw new PdfError('This PDF is password-protected. Open it with its password first.', 'encrypted');
    }
    throw new PdfError('This PDF could not be read as a form.', 'invalid');
  }
}

/** Lists AcroForm fields that can be filled with the browser-only APIs. */
export async function inspectFormFields(data: Uint8Array): Promise<FormFieldInfo[]> {
  const document = await load(data);
  const form = document.getForm();
  return form.getFields().map((field) => {
    const name = field.getName();
    if (field instanceof PDFTextField) {
      return { name, type: 'text', value: field.getText() ?? '' };
    }
    if (field instanceof PDFCheckBox) {
      return { name, type: 'checkbox', value: field.isChecked() ? 'true' : 'false' };
    }
    if (field instanceof PDFDropdown) {
      return { name, type: 'dropdown', value: field.getSelected()?.join(', ') ?? '' };
    }
    if (field instanceof PDFRadioGroup) {
      return { name, type: 'radio', value: field.getSelected() ?? '' };
    }
    return { name, type: 'other', value: '' };
  });
}

/**
 * Fills the named fields and optionally flattens them into page content.
 * Flattening makes values permanent — the edited copy is a new PDF and the
 * original file is never changed.
 */
export async function fillPdfForm(
  input: PdfInput,
  values: Record<string, string>,
  flatten: boolean,
): Promise<Uint8Array> {
  const document = await load(input.data);
  const form = document.getForm();
  let changed = 0;

  for (const field of form.getFields()) {
    const name = field.getName();
    const value = values[name];
    if (value === undefined) continue;

    if (field instanceof PDFTextField) {
      field.setText(value);
      changed += 1;
    } else if (field instanceof PDFCheckBox) {
      if (value === 'true' || value === 'on' || value === 'yes' || value === '1') {
        field.check();
      } else {
        field.uncheck();
      }
      changed += 1;
    } else if (field instanceof PDFDropdown) {
      if (value) {
        const option = field.getOptions().find((item) => item === value);
        if (option) field.select(option);
        changed += 1;
      }
    } else if (field instanceof PDFRadioGroup) {
      if (value) {
        const option = field.getOptions().find((item) => item === value);
        if (option) field.select(option);
        changed += 1;
      }
    }
  }

  if (!changed) throw new PdfError('No matching form fields were filled.', 'empty');

  const font = await document.embedFont(StandardFonts.Helvetica);
  form.updateFieldAppearances(font);
  if (flatten) form.flatten();

  return sealPdf(document, `${input.name.replace(/\.pdf$/i, '')} — filled`);
}
