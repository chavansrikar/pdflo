import { degrees, PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { cropPdf } from '@/lib/pdf/transform';
import type { PdfInput } from '@/types/pdf';

async function buildPdf(rotation: number, size: [number, number] = [400, 600]): Promise<PdfInput> {
  const document = await PDFDocument.create();
  const page = document.addPage(size);
  page.drawRectangle({ x: 20, y: 20, width: 40, height: 40 });
  if (rotation) page.setRotation(degrees(rotation));
  return { name: 'crop-fixture.pdf', data: await document.save() };
}

// Deliberately asymmetric so every edge is distinguishable in the result.
const MARGINS = { top: 10, right: 20, bottom: 30, left: 40 };

describe('cropPdf rotation-aware margins', () => {
  it.each([
    // rotation 0: visual edges are the unrotated edges.
    [0, { x: 40, y: 30, width: 340, height: 560 }],
    // 90 CW: unrotated left edge is shown at the top, top at the right,
    // right at the bottom, bottom at the left.
    [90, { x: 10, y: 40, width: 360, height: 540 }],
    // 180: every visual edge trims the opposite unrotated edge.
    [180, { x: 20, y: 10, width: 340, height: 560 }],
    // 270 CW: unrotated left edge is shown at the bottom, bottom at the
    // right, right at the top, top at the left.
    [270, { x: 30, y: 20, width: 360, height: 540 }],
  ])('maps visual margins to the CropBox at rotation %s', async (rotation, expected) => {
    const output = await cropPdf(await buildPdf(rotation), MARGINS);
    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(1);
    expect(document.getPage(0)!.getCropBox()).toEqual(expected);
    // The display rotation itself is left untouched.
    expect(document.getPage(0)!.getRotation().angle).toBe(rotation);
  });

  it('applies each page’s own rotation when pages differ', async () => {
    const document = await PDFDocument.create();
    const first = document.addPage([400, 600]);
    first.setRotation(degrees(90));
    document.addPage([400, 600]);
    const input: PdfInput = { name: 'mixed.pdf', data: await document.save() };

    const output = await cropPdf(input, MARGINS);
    const result = await PDFDocument.load(output);
    expect(result.getPage(0)!.getCropBox()).toEqual({ x: 10, y: 40, width: 360, height: 540 });
    expect(result.getPage(1)!.getCropBox()).toEqual({ x: 40, y: 30, width: 340, height: 560 });
  });

  it('rejects margins that would leave almost no page', async () => {
    await expect(cropPdf(await buildPdf(0), { top: 400, right: 0, bottom: 400, left: 0 })).rejects.toThrow(
      /almost no page/i,
    );
  });
});
