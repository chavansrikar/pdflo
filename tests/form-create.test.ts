import { PDFCheckBox, PDFDocument, PDFTextField } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createFormFields, type FormFieldSpec } from '@/lib/pdf/form-create';

/** A blank A4 page (595 × 842 pt) in a fresh one-page PDF. */
async function blankPdf(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.addPage([595, 842]);
  return document.save();
}

async function reloadFields(bytes: Uint8Array) {
  const document = await PDFDocument.load(bytes);
  return document.getForm().getFields();
}

describe('createFormFields', () => {
  it('adds a text field and a checkbox as editable AcroForm fields', async () => {
    const bytes = await createFormFields({ name: 'blank.pdf', data: await blankPdf() }, [
      { pageIndex: 0, x: 72, y: 700, width: 300, height: 24, type: 'text', name: 'fullName' },
      { pageIndex: 0, x: 72, y: 660, width: 16, height: 16, type: 'checkbox', name: 'agree' },
    ]);

    const fields = await reloadFields(bytes);
    expect(fields).toHaveLength(2);

    const text = fields.find((field) => field.getName() === 'fullName');
    expect(text).toBeInstanceOf(PDFTextField);

    const checkbox = fields.find((field) => field.getName() === 'agree');
    expect(checkbox).toBeInstanceOf(PDFCheckBox);
    if (checkbox instanceof PDFCheckBox) expect(checkbox.isChecked()).toBe(false);
  });

  it('rejects a field that extends beyond the page', async () => {
    const data = await blankPdf();
    const outOfBounds: FormFieldSpec = {
      pageIndex: 0,
      x: 550,
      y: 700,
      width: 100,
      height: 24,
      type: 'text',
      name: 'tooWide',
    };
    await expect(createFormFields({ name: 'blank.pdf', data }, [outOfBounds])).rejects.toThrow(
      /inside page 1/,
    );
  });

  it('rejects a page index outside the PDF', async () => {
    const data = await blankPdf();
    await expect(
      createFormFields({ name: 'blank.pdf', data }, [
        { pageIndex: 3, x: 72, y: 700, width: 200, height: 24, type: 'text', name: 'lost' },
      ]),
    ).rejects.toThrow(RangeError);
  });

  it('makes duplicate names unique with -2, -3 suffixes', async () => {
    const spec = (y: number): FormFieldSpec => ({
      pageIndex: 0,
      x: 72,
      y,
      width: 200,
      height: 24,
      type: 'text',
      name: 'name',
    });
    const bytes = await createFormFields({ name: 'blank.pdf', data: await blankPdf() }, [
      spec(700),
      spec(660),
      spec(620),
    ]);

    const names = (await reloadFields(bytes)).map((field) => field.getName());
    expect(names).toEqual(['name', 'name-2', 'name-3']);
  });

  it('rejects an empty field list and blank names', async () => {
    const data = await blankPdf();
    await expect(createFormFields({ name: 'blank.pdf', data }, [])).rejects.toThrow(
      RangeError,
    );
    await expect(
      createFormFields({ name: 'blank.pdf', data }, [
        { pageIndex: 0, x: 72, y: 700, width: 200, height: 24, type: 'text', name: '  ' },
      ]),
    ).rejects.toThrow(RangeError);
  });
});
