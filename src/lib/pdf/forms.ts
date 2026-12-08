import {
  PDFCheckBox,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
  type PDFField,
} from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type FormFieldType = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'optionlist' | 'unknown';

export type FormField = {
  name: string;
  type: FormFieldType;
  value?: string | boolean;
  options?: string[];
  required?: boolean;
};

function describeField(field: PDFField): FormField {
  const base = {
    name: field.getName(),
    required: field.isRequired(),
  };

  if (field instanceof PDFTextField) {
    return { ...base, type: 'text', value: field.getText() ?? '' };
  }
  if (field instanceof PDFCheckBox) {
    return { ...base, type: 'checkbox', value: field.isChecked() };
  }
  if (field instanceof PDFRadioGroup) {
    return { ...base, type: 'radio', value: field.getSelected() ?? '', options: field.getOptions() };
  }
  if (field instanceof PDFDropdown) {
    return {
      ...base,
      type: 'dropdown',
      value: field.getSelected()[0] ?? '',
      options: field.getOptions(),
    };
  }
  if (field instanceof PDFOptionList) {
    return {
      ...base,
      type: 'optionlist',
      value: field.getSelected()[0] ?? '',
      options: field.getOptions(),
    };
  }
  return { ...base, type: 'unknown' };
}

/** Lists the interactive AcroForm fields Sheaf can write to. */
export async function listFormFields(input: PdfInput): Promise<FormField[]> {
  const document = await loadPdf(input.data);
  const form = document.getForm();
  return form.getFields().map(describeField);
}

/**
 * Writes values into AcroForm fields by name. Unknown field names are ignored
 * so a partially rendered form still fills the fields it can. XFA forms are
 * not supported by pdf-lib and produce a clear error.
 */
export async function fillFormFields(
  input: PdfInput,
  values: Record<string, string | boolean>,
  options: { flatten?: boolean } = {},
): Promise<Uint8Array> {
  const document = await loadPdf(input.data);
  const form = document.getForm();
  const fields = form.getFields();

  if (fields.length === 0) {
    throw new PdfError(
      'This PDF has no fillable AcroForm fields. It may be flat or use the XFA format, which Sheaf cannot fill.',
      'unsupported',
    );
  }

  for (const field of fields) {
    if (!Object.prototype.hasOwnProperty.call(values, field.getName())) continue;
    const value = values[field.getName()];

    if (field instanceof PDFTextField && typeof value === 'string') {
      field.setText(value);
      continue;
    }
    if (field instanceof PDFCheckBox && typeof value === 'boolean') {
      if (value) field.check();
      else field.uncheck();
      continue;
    }
    if (field instanceof PDFRadioGroup && typeof value === 'string') {
      if (value) field.select(value);
      continue;
    }
    if (field instanceof PDFDropdown && typeof value === 'string') {
      if (value) field.select(value);
      continue;
    }
    if (field instanceof PDFOptionList && typeof value === 'string') {
      if (value) field.select(value);
    }
  }

  try {
    form.updateFieldAppearances();
  } catch {
    // A malformed appearance stream should not block the filled data. The
    // file still contains the field values and can be repaired elsewhere.
  }

  if (options.flatten) {
    try {
      form.flatten();
    } catch {
      throw new PdfError(
        'The form was filled, but its fields could not be flattened. Try downloading the editable copy instead.',
        'unsupported',
      );
    }
  }

  return sealPdf(document, `${safeBaseName(input.name)} — filled`);
}
