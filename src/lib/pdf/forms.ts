import type { PDFDocument } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { PdfError } from './errors';
import { assertWinAnsiText, sanitizeWinAnsiText, sealPdf } from './io';

export type FormFieldInfo = {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'signature' | 'button' | 'other';
  value: string;
  /** Allowed values for dropdown and radio fields, from the PDF itself. */
  options?: string[];
};

/** Field types this tool cannot fill; the UI shows them disabled instead of as text inputs. */
export function isFillableField(field: FormFieldInfo): boolean {
  if (field.type === 'signature' || field.type === 'button' || field.type === 'other') return false;
  if ((field.type === 'dropdown' || field.type === 'radio') && !field.options?.length) return false;
  return true;
}

async function load(input: Uint8Array): Promise<PDFDocument> {
  const { PDFDocument } = await loadPdfLib();
  try {
    return await PDFDocument.load(input, { updateMetadata: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/encrypted/i.test(message)) {
      throw new PdfError(
        'This PDF is password-protected. Use the Unlock PDF tool to remove the password if you know it, then try again.',
        'encrypted',
      );
    }
    throw new PdfError('This PDF could not be read as a form.', 'invalid');
  }
}

/**
 * Lists AcroForm fields. Dropdown and radio fields carry their allowed
 * options (via pdf-lib's getOptions) so the UI can offer a real choice
 * instead of a free-text guess. Signature, button, and any other field
 * types are reported as such so the UI can show them as not fillable.
 */
export async function inspectFormFields(data: Uint8Array): Promise<FormFieldInfo[]> {
  const { PDFButton, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFSignature, PDFTextField } =
    await loadPdfLib();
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
      return {
        name,
        type: 'dropdown',
        value: field.getSelected()?.[0] ?? '',
        options: field.getOptions(),
      };
    }
    if (field instanceof PDFRadioGroup) {
      return { name, type: 'radio', value: field.getSelected() ?? '', options: field.getOptions() };
    }
    if (field instanceof PDFSignature) {
      return { name, type: 'signature', value: '' };
    }
    if (field instanceof PDFButton) {
      return { name, type: 'button', value: '' };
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
  const { PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFTextField, StandardFonts } =
    await loadPdfLib();
  const document = await load(input.data);
  const form = document.getForm();
  let changed = 0;

  for (const field of form.getFields()) {
    const name = field.getName();
    const value = values[name];
    if (value === undefined) continue;

    if (field instanceof PDFTextField) {
      // Built-in Helvetica is WinAnsi: replace unsupported characters, and
      // fail with a specific message when nothing renderable was entered.
      field.setText(sanitizeWinAnsiText(value, `The “${name}” field`));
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
        if (!option) {
          throw new PdfError(`“${value}” is not one of the options for the “${name}” field.`, 'invalid');
        }
        assertWinAnsiText(option, `The selected option for “${name}”`);
        field.select(option);
        changed += 1;
      }
    } else if (field instanceof PDFRadioGroup) {
      if (value) {
        const option = field.getOptions().find((item) => item === value);
        if (!option) {
          throw new PdfError(`“${value}” is not one of the options for the “${name}” field.`, 'invalid');
        }
        assertWinAnsiText(option, `The selected option for “${name}”`);
        field.select(option);
        changed += 1;
      }
    }
    // Signature, button, and other field types are intentionally skipped:
    // they are shown as not fillable in the UI and never counted as changed.
  }

  if (!changed) throw new PdfError('No matching form fields were filled.', 'empty');

  const font = await document.embedFont(StandardFonts.Helvetica);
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
  if (flatten) form.flatten();

  return sealPdf(document, `${input.name.replace(/\.pdf$/i, '')} — filled`);
}
