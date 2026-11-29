import { PDFDocument, PDFName, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { fillPdfForm, inspectFormFields } from '@/lib/pdf/forms';
import { addInvisibleTextLayer } from '@/lib/pdf/searchable';
import { addPageLabels } from '@/lib/pdf/labels';

describe('form filling', () => {
  async function buildForm(): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([300, 400]);
    const form = pdf.getForm();
    const name = form.createTextField('customer.name');
    name.addToPage(page, { x: 30, y: 320, width: 220, height: 24 });
    const agreed = form.createCheckBox('customer.agreed');
    agreed.addToPage(page, { x: 30, y: 280, width: 16, height: 16 });
    return pdf.save();
  }

  it('reads fillable fields', async () => {
    const fields = await inspectFormFields(await buildForm());
    expect(fields.map((field) => field.name)).toContain('customer.name');
    expect(fields.find((field) => field.type === 'checkbox')).toBeDefined();
  });

  it('fills and flattens a form', async () => {
    const data = await buildForm();
    const bytes = await fillPdfForm(
      { name: 'form.pdf', data },
      { 'customer.name': 'Ada Lovelace', 'customer.agreed': 'true' },
      true,
    );
    const output = await PDFDocument.load(bytes);
    expect(output.getPageCount()).toBe(1);
    expect(output.getTitle()).toContain('filled');
    expect([...bytes]).not.toEqual([...data]);
  });
});

describe('invisible OCR text layer', () => {
  it('adds text operators without changing page count', async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const page = pdf.addPage([300, 400]);
    page.drawText('Scan', { x: 30, y: 340, size: 14, font });
    const before = await pdf.save();

    const after = await addInvisibleTextLayer(before, {
      1: [
        {
          text: 'INVOICE 2048',
          x: 30,
          y: 340,
          width: 120,
          height: 12,
          fontSize: 14,
        },
      ],
    });

    const output = await PDFDocument.load(after);
    expect(output.getPageCount()).toBe(1);
    expect([...after]).not.toEqual([...before]);
  });

  it('rejects an empty text layer', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 400]);
    await expect(addInvisibleTextLayer(await pdf.save(), {})).rejects.toThrow();
  });
});


describe('page labels', () => {
  it('adds a PageLabels number tree to the catalog', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([300, 400]);
    pdf.addPage([300, 400]);
    const bytes = await addPageLabels(
      { name: 'doc.pdf', data: await pdf.save() },
      [{ start: 1, style: 'roman-lower' }],
    );
    const output = await PDFDocument.load(bytes);
    expect(output.catalog.lookup(PDFName.of('PageLabels'))).toBeDefined();
  });
});
