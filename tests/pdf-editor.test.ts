import { readFileSync } from 'node:fs';
import { PDFDocument, PDFName, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { annotatePdf } from '@/lib/pdf/annotate';
import { buildDiffPixels, summarizeComparison } from '@/lib/pdf/compare';
import { fillFormFields, listFormFields } from '@/lib/pdf/forms';
import { OCR_LANGUAGES, ocrPdf, type OcrLanguage } from '@/lib/pdf/ocr';
import { boxToPixels, groupRedactionBoxes } from '@/lib/pdf/redact';
import { buildScanPdf, rotatedAnchor } from '@/lib/pdf/scan';
import { signPdf } from '@/lib/pdf/sign';
import type { PdfInput } from '@/types/pdf';

const TINY_PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
);

function readFont(name: string): Uint8Array {
  return new Uint8Array(readFileSync(new URL(`../public/fonts/${name}`, import.meta.url)));
}

async function twoPagePdf(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < 2; index += 1) {
    const page = document.addPage([595.28, 841.89]);
    page.drawText(`Page ${index + 1}`, { x: 40, y: 800, size: 16, font });
  }
  return document.save();
}

function input(name: string, data: Uint8Array): PdfInput {
  return { name, data };
}

describe('signPdf', () => {
  it('draws the PNG signature on the requested pages', async () => {
    const source = await twoPagePdf();
    const output = await signPdf(input('contract.pdf', source), {
      signaturePng: TINY_PNG,
      placements: [
        { page: 1, xPct: 0.6, yPct: 0.8, widthPct: 0.2 },
        { page: 2, xPct: 0.1, yPct: 0.1, widthPct: 0.15 },
      ],
    });

    expect(output.byteLength).toBeGreaterThan(source.byteLength);
    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(2);
    for (const page of document.getPages()) {
      const resources = page.node.Resources();
      const xObjects = resources?.lookup(PDFName.of('XObject'));
      expect(xObjects).toBeTruthy();
    }
  });

  it('rejects empty placements and out-of-range pages', async () => {
    const source = await twoPagePdf();
    await expect(
      signPdf(input('contract.pdf', source), { signaturePng: TINY_PNG, placements: [] }),
    ).rejects.toThrow(/at least one page/i);
    await expect(
      signPdf(input('contract.pdf', source), {
        signaturePng: TINY_PNG,
        placements: [{ page: 9, xPct: 0.1, yPct: 0.1, widthPct: 0.2 }],
      }),
    ).rejects.toThrow(/outside this 2-page PDF/);
  });
});

async function formFixture(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const page = document.addPage([612, 792]);
  const font = await document.embedFont(StandardFonts.Helvetica);
  page.drawText('Application form', { x: 50, y: 740, size: 18, font });

  const form = document.getForm();
  const name = form.createTextField('name');
  name.addToPage(page, { x: 50, y: 690, width: 240, height: 24 });
  const agree = form.createCheckBox('agree');
  agree.addToPage(page, { x: 50, y: 650, width: 16, height: 16 });
  const department = form.createDropdown('department');
  department.addOptions(['Design', 'Engineering']);
  department.addToPage(page, { x: 50, y: 610, width: 160, height: 24 });
  return document.save();
}

describe('form filling', () => {
  it('lists field types and options', async () => {
    const fields = await listFormFields(input('form.pdf', await formFixture()));
    expect(fields.map((field) => field.name)).toEqual(['name', 'agree', 'department']);
    expect(fields.find((field) => field.name === 'name')?.type).toBe('text');
    expect(fields.find((field) => field.name === 'agree')?.type).toBe('checkbox');
    const dropdown = fields.find((field) => field.name === 'department');
    expect(dropdown?.type).toBe('dropdown');
    expect(dropdown?.options).toEqual(['Design', 'Engineering']);
  });

  it('writes values and keeps the form editable when flatten is off', async () => {
    const output = await fillFormFields(
      input('form.pdf', await formFixture()),
      { name: 'Ada Lovelace', agree: true, department: 'Engineering' },
      { flatten: false },
    );
    const document = await PDFDocument.load(output);
    const form = document.getForm();
    expect(form.getTextField('name').getText()).toBe('Ada Lovelace');
    expect(form.getCheckBox('agree').isChecked()).toBe(true);
    expect(form.getDropdown('department').getSelected()).toEqual(['Engineering']);
  });

  it('flattens the completed form and leaves no fields behind', async () => {
    const output = await fillFormFields(
      input('form.pdf', await formFixture()),
      { name: 'Grace Hopper', agree: true },
      { flatten: true },
    );
    const document = await PDFDocument.load(output);
    expect(document.getForm().getFields()).toHaveLength(0);
  });

  it('fails clearly when there are no AcroForm fields', async () => {
    await expect(
      fillFormFields(input('plain.pdf', await twoPagePdf()), { name: 'x' }),
    ).rejects.toThrow(/no fillable AcroForm fields/i);
  });
});

describe('annotatePdf', () => {
  const fontBytes = readFont('NotoSans-Regular.ttf');

  it('burns notes, highlights, boxes, and pen strokes into the PDF', async () => {
    const source = await twoPagePdf();
    const output = await annotatePdf(
      input('notes.pdf', source),
      [
        { kind: 'text', page: 1, xPct: 0.1, yPct: 0.2, text: 'Please review section 4.', fontSize: 12 },
        { kind: 'highlight', page: 1, xPct: 0.1, yPct: 0.3, widthPct: 0.4, heightPct: 0.03 },
        { kind: 'rect', page: 2, xPct: 0.2, yPct: 0.2, widthPct: 0.3, heightPct: 0.2, borderWidth: 2 },
        {
          kind: 'freehand',
          page: 2,
          points: [
            { xPct: 0.1, yPct: 0.1 },
            { xPct: 0.2, yPct: 0.15 },
            { xPct: 0.25, yPct: 0.2 },
          ],
        },
      ],
      { fontBytes },
    );

    expect(output.byteLength).toBeGreaterThan(source.byteLength);
    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(2);
  });

  it('validates an empty list and out-of-bounds marks', async () => {
    const source = await twoPagePdf();
    await expect(annotatePdf(input('notes.pdf', source), [])).rejects.toThrow(/at least one/i);
    await expect(
      annotatePdf(
        input('notes.pdf', source),
        [{ kind: 'highlight', page: 3, xPct: 0.1, yPct: 0.1, widthPct: 0.2, heightPct: 0.1 }],
        { fontBytes },
      ),
    ).rejects.toThrow(/outside this 2-page PDF/);
    await expect(
      annotatePdf(
        input('notes.pdf', source),
        [{ kind: 'highlight', page: 1, xPct: 0.9, yPct: 0.1, widthPct: 0.2, heightPct: 0.1 }],
        { fontBytes },
      ),
    ).rejects.toThrow(/inside the page/);
  });
});

describe('redaction helpers', () => {
  it('groups boxes by page and validates boundaries', () => {
    const grouped = groupRedactionBoxes(
      [
        { page: 1, xPct: 0.1, yPct: 0.1, widthPct: 0.2, heightPct: 0.05 },
        { page: 2, xPct: 0.5, yPct: 0.5, widthPct: 0.2, heightPct: 0.05 },
        { page: 1, xPct: 0.7, yPct: 0.1, widthPct: 0.2, heightPct: 0.05 },
      ],
      2,
    );
    expect(grouped.get(1)).toHaveLength(2);
    expect(grouped.get(2)).toHaveLength(1);
    expect(() =>
      groupRedactionBoxes([{ page: 3, xPct: 0.1, yPct: 0.1, widthPct: 0.2, heightPct: 0.1 }], 2),
    ).toThrow(/outside this 2-page PDF/);
    expect(() =>
      groupRedactionBoxes([{ page: 1, xPct: 0.9, yPct: 0.1, widthPct: 0.2, heightPct: 0.1 }], 2),
    ).toThrow(/inside the page/);
  });

  it('converts percentages to whole pixels inside the page', () => {
    expect(boxToPixels({ page: 1, xPct: 0.1, yPct: 0.2, widthPct: 0.3, heightPct: 0.4 }, 1000, 500)).toEqual({
      x: 100,
      y: 100,
      width: 300,
      height: 200,
    });
    expect(boxToPixels({ page: 1, xPct: 0.99, yPct: 0.99, widthPct: 0.2, heightPct: 0.2 }, 100, 100)).toEqual({
      x: 99,
      y: 99,
      width: 1,
      height: 1,
    });
  });
});

describe('comparison helpers', () => {
  it('summarises changed and added pages', () => {
    expect(summarizeComparison(2, 3, [2])).toBe(
      '1 of 2 shared pages changed. 1 page added in the new file.',
    );
    expect(summarizeComparison(1, 1, [])).toBe('No differences found in 1 shared page.');
    expect(summarizeComparison(3, 2, [1, 2, 3])).toBe(
      '2 of 2 shared pages changed. 1 page missing from the new file.',
    );
  });

  it('marks changed pixels red and matching pixels grey', () => {
    const a = new Uint8ClampedArray([
      255, 255, 255, 255, 0, 0, 0, 255, 10, 10, 10, 255, 20, 20, 20, 255,
    ]);
    const b = new Uint8ClampedArray([
      255, 255, 255, 255, 255, 255, 255, 255, 10, 10, 10, 255, 20, 20, 20, 255,
    ]);
    const result = buildDiffPixels(a, b, 2, 2);
    expect(result.changed).toBe(1);
    expect(result.total).toBe(4);
    expect(Array.from(result.pixels.slice(0, 4))).toEqual([238, 238, 238, 255]);
    expect(Array.from(result.pixels.slice(4, 8))).toEqual([220, 38, 38, 255]);
  });
});

describe('scan helpers', () => {
  it('computes rotation anchors around a centre point', () => {
    const upright = rotatedAnchor(0, 100, 50, 200, 300);
    expect(upright.x).toBe(150);
    expect(upright.y).toBe(275);
    expect(upright.angle).toBeCloseTo(0, 5);
    const rotated = rotatedAnchor(90, 100, 50, 200, 300);
    expect(rotated.angle).toBe(-90);
    expect(rotated.x).toBeCloseTo(175, 5);
    expect(rotated.y).toBeCloseTo(350, 5);
  });

  it('builds fitted pages and standard paper pages', async () => {
    const fit = await buildScanPdf([
      { name: 'photo.png', data: TINY_PNG, mime: 'image/png', rotation: 0 },
    ]);
    let document = await PDFDocument.load(fit);
    expect(document.getPageCount()).toBe(1);
    expect(document.getPage(0).getWidth()).toBeGreaterThan(24 * 2);

    const a4 = await buildScanPdf(
      [{ name: 'photo.png', data: TINY_PNG, mime: 'image/png', rotation: 90 }],
      { pageSize: 'a4', margin: 24 },
    );
    document = await PDFDocument.load(a4);
    expect(document.getPage(0).getWidth()).toBeCloseTo(595.28, 2);
    expect(document.getPage(0).getHeight()).toBeCloseTo(841.89, 2);
  });

  it('rejects empty input and non-right-angle rotations', async () => {
    await expect(buildScanPdf([])).rejects.toThrow(/at least one photo/i);
    await expect(
      buildScanPdf([
        { name: 'photo.png', data: TINY_PNG, mime: 'image/png', rotation: 45 as 90 },
      ]),
    ).rejects.toThrow(/rotation must be 0, 90, 180, or 270/);
  });
});

describe('OCR configuration', () => {
  it('publishes a unique language catalogue', () => {
    const codes = OCR_LANGUAGES.map((entry) => entry.code);
    expect(codes).toContain('eng');
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('rejects unsupported languages before touching the document', async () => {
    await expect(
      ocrPdf(input('scan.pdf', new Uint8Array()), { language: 'zzz' as OcrLanguage }),
    ).rejects.toThrow(/supported OCR languages/);
  });
});
