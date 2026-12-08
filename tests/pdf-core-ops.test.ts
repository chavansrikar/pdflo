import { Buffer } from 'node:buffer';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { cropPdf } from '@/lib/pdf/crop';
import { deletePages, extractPages } from '@/lib/pdf/pages';
import { repairPdf } from '@/lib/pdf/repair';
import { rotatePdf } from '@/lib/pdf/rotate';
import type { PdfInput } from '@/types/pdf';

/** Four pages with deliberately different sizes, so order is visible in tests. */
const PAGE_SIZES: Array<[number, number]> = [
  [595.28, 841.89], // A4
  [612, 792], // US Letter
  [400, 400], // square
  [300, 500], // small portrait
];

async function buildFixture(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);

  PAGE_SIZES.forEach(([width, height], index) => {
    const page = document.addPage([width, height]);
    page.drawText(`Fixture page ${index + 1}`, {
      x: 36,
      y: height - 60,
      size: 18,
      font,
    });
  });

  return document.save();
}

/** The last page starts at 270° so rotate tests can prove it is preserved. */
async function buildRotatedFixture(): Promise<Uint8Array> {
  const document = await PDFDocument.load(await buildFixture());
  document.getPage(3).setRotation(degrees(270));
  return document.save();
}

function input(name: string, data: Uint8Array): PdfInput {
  return { name, data };
}

describe('rotatePdf', () => {
  it('adds 90° only to the selected pages and leaves other rotations alone', async () => {
    const source = await buildRotatedFixture();
    const before = Buffer.from(source);

    const output = await rotatePdf(input('fixture.pdf', source), {
      angle: 90,
      pages: [1, 3],
    });

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(4);
    expect(document.getPages().map((page) => page.getRotation().angle)).toEqual([
      90, 0, 90, 270,
    ]);

    document.getPages().forEach((page, index) => {
      expect(page.getWidth()).toBeCloseTo(PAGE_SIZES[index]![0], 5);
      expect(page.getHeight()).toBeCloseTo(PAGE_SIZES[index]![1], 5);
    });

    // The source must not be mutated by the operation.
    expect(Buffer.from(source).equals(before)).toBe(true);
  });

  it('adds the angle to a page that is already rotated', async () => {
    const source = await buildRotatedFixture();

    const output = await rotatePdf(input('fixture.pdf', source), { angle: 180 });

    const document = await PDFDocument.load(output);
    expect(document.getPages().map((page) => page.getRotation().angle)).toEqual([
      180, 180, 180, 90,
    ]);
  });

  it('rejects an empty page selection', async () => {
    const source = await buildFixture();

    await expect(
      rotatePdf(input('fixture.pdf', source), { angle: 90, pages: [] }),
    ).rejects.toThrow(/at least one page/i);
  });
});

describe('cropPdf', () => {
  const MARGINS = { top: 20, right: 30, bottom: 40, left: 50 };

  it('reduces the media, crop, bleed, and trim boxes of every page', async () => {
    const source = await buildFixture();

    const output = await cropPdf(input('fixture.pdf', source), { margins: MARGINS });

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(4);

    document.getPages().forEach((page, index) => {
      const [originalWidth, originalHeight] = PAGE_SIZES[index]!;
      const expectedWidth = originalWidth - MARGINS.left - MARGINS.right;
      const expectedHeight = originalHeight - MARGINS.top - MARGINS.bottom;

      expect(page.getWidth()).toBeCloseTo(expectedWidth, 5);
      expect(page.getHeight()).toBeCloseTo(expectedHeight, 5);

      for (const box of [
        page.getMediaBox(),
        page.getCropBox(),
        page.getBleedBox(),
        page.getTrimBox(),
      ]) {
        expect(box.x).toBeCloseTo(MARGINS.left, 5);
        expect(box.y).toBeCloseTo(MARGINS.bottom, 5);
        expect(box.width).toBeCloseTo(expectedWidth, 5);
        expect(box.height).toBeCloseTo(expectedHeight, 5);
      }
    });
  });

  it('crops only the selected pages', async () => {
    const source = await buildFixture();

    const output = await cropPdf(input('fixture.pdf', source), {
      margins: MARGINS,
      pages: [1],
    });

    const document = await PDFDocument.load(output);
    expect(document.getPage(0).getWidth()).toBeCloseTo(
      PAGE_SIZES[0]![0] - MARGINS.left - MARGINS.right,
      5,
    );
    expect(document.getPage(0).getHeight()).toBeCloseTo(
      PAGE_SIZES[0]![1] - MARGINS.top - MARGINS.bottom,
      5,
    );

    // The untouched pages keep their original size and origin.
    for (let index = 1; index < PAGE_SIZES.length; index += 1) {
      const page = document.getPage(index);
      expect(page.getWidth()).toBeCloseTo(PAGE_SIZES[index]![0], 5);
      expect(page.getHeight()).toBeCloseTo(PAGE_SIZES[index]![1], 5);
      expect(page.getMediaBox().x).toBeCloseTo(0, 5);
      expect(page.getMediaBox().y).toBeCloseTo(0, 5);
    }
  });

  it('rejects margins that leave less than 72 × 72 points', async () => {
    const source = await buildFixture();

    await expect(
      cropPdf(input('fixture.pdf', source), {
        margins: { top: 0, right: 130, bottom: 0, left: 130 },
        pages: [4],
      }),
    ).rejects.toThrow(/72/i);
  });

  it('rejects negative or non-finite margins', async () => {
    const source = await buildFixture();

    await expect(
      cropPdf(input('fixture.pdf', source), {
        margins: { top: -1, right: 0, bottom: 0, left: 0 },
      }),
    ).rejects.toThrow(/zero or more/i);

    await expect(
      cropPdf(input('fixture.pdf', source), {
        margins: { top: Number.NaN, right: 0, bottom: 0, left: 0 },
      }),
    ).rejects.toThrow(/zero or more/i);
  });
});

describe('extractPages', () => {
  it('preserves the caller order, dedupes repeats, and keeps page sizes', async () => {
    const source = await buildFixture();

    const output = await extractPages(input('fixture.pdf', source), [3, 1, 3, 4]);

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(3);

    const expected = [PAGE_SIZES[2]!, PAGE_SIZES[0]!, PAGE_SIZES[3]!];
    document.getPages().forEach((page, index) => {
      expect(page.getWidth()).toBeCloseTo(expected[index]![0], 5);
      expect(page.getHeight()).toBeCloseTo(expected[index]![1], 5);
    });
  });

  it('rejects an empty or out-of-range selection', async () => {
    const source = await buildFixture();

    await expect(extractPages(input('fixture.pdf', source), [])).rejects.toThrow(
      /at least one page/i,
    );
    await expect(extractPages(input('fixture.pdf', source), [5])).rejects.toThrow(
      /outside this 4-page PDF/i,
    );
  });
});

describe('deletePages', () => {
  it('removes the selected pages and preserves the remaining order', async () => {
    const source = await buildFixture();

    const output = await deletePages(input('fixture.pdf', source), [2, 4, 2]);

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(2);

    const expected = [PAGE_SIZES[0]!, PAGE_SIZES[2]!];
    document.getPages().forEach((page, index) => {
      expect(page.getWidth()).toBeCloseTo(expected[index]![0], 5);
      expect(page.getHeight()).toBeCloseTo(expected[index]![1], 5);
    });
  });

  it('rejects deleting every page', async () => {
    const source = await buildFixture();

    await expect(
      deletePages(input('fixture.pdf', source), [1, 2, 3, 4]),
    ).rejects.toThrow(/keep at least one/i);
  });

  it('rejects an empty or out-of-range selection', async () => {
    const source = await buildFixture();

    await expect(deletePages(input('fixture.pdf', source), [])).rejects.toThrow(
      /at least one page/i,
    );
    await expect(deletePages(input('fixture.pdf', source), [0])).rejects.toThrow(
      /outside this 4-page PDF/i,
    );
  });
});

describe('repairPdf', () => {
  it('returns a loadable PDF with the same page count and an honest note', async () => {
    const source = await buildFixture();

    const report = await repairPdf(input('fixture.pdf', source));

    expect(report.pages).toBe(4);
    expect(report.bytes).toBeInstanceOf(Uint8Array);
    expect(report.note).toMatch(/cross-reference table/i);
    expect(report.note).toMatch(/cannot be recovered/i);

    const repaired = await PDFDocument.load(report.bytes);
    expect(repaired.getPageCount()).toBe(4);
    expect(repaired.getTitle()).toContain('repaired');

    repaired.getPages().forEach((page, index) => {
      expect(page.getWidth()).toBeCloseTo(PAGE_SIZES[index]![0], 5);
      expect(page.getHeight()).toBeCloseTo(PAGE_SIZES[index]![1], 5);
    });
  });

  it('can rebuild a file whose startxref offset is wrong', async () => {
    const source = await buildFixture();
    const text = Buffer.from(source).toString('latin1');
    const broken = text.replace(/startxref\s+\d+\s+%%EOF\s*$/, 'startxref\n999999\n%%EOF\n');
    expect(broken).not.toBe(text);

    const report = await repairPdf(
      input('broken.pdf', new Uint8Array(Buffer.from(broken, 'latin1'))),
    );

    expect(report.pages).toBe(4);
    const repaired = await PDFDocument.load(report.bytes);
    expect(repaired.getPageCount()).toBe(4);
  });

  it('rejects a file that is not a PDF', async () => {
    const notPdf = {
      name: 'notes.pdf',
      data: new TextEncoder().encode('This is a text file, not a PDF.'),
    };

    await expect(repairPdf(notPdf)).rejects.toThrow(/does not look like a PDF/i);
  });
});

describe('invalid and empty input', () => {
  const empty: PdfInput = { name: 'empty.pdf', data: new Uint8Array() };
  const notPdf: PdfInput = {
    name: 'notes.pdf',
    data: new TextEncoder().encode('This is a text file, not a PDF.'),
  };

  it('rejects empty bytes in every core operation', async () => {
    await expect(rotatePdf(empty, { angle: 90 })).rejects.toThrow();
    await expect(
      cropPdf(empty, { margins: { top: 0, right: 0, bottom: 0, left: 0 } }),
    ).rejects.toThrow();
    await expect(extractPages(empty, [1])).rejects.toThrow();
    await expect(deletePages(empty, [1])).rejects.toThrow();
    await expect(repairPdf(empty)).rejects.toThrow();
  });

  it('rejects a non-PDF payload in every core operation', async () => {
    await expect(rotatePdf(notPdf, { angle: 90 })).rejects.toThrow();
    await expect(
      cropPdf(notPdf, { margins: { top: 0, right: 0, bottom: 0, left: 0 } }),
    ).rejects.toThrow();
    await expect(extractPages(notPdf, [1])).rejects.toThrow();
    await expect(deletePages(notPdf, [1])).rejects.toThrow();
    await expect(repairPdf(notPdf)).rejects.toThrow();
  });
});

// flattenPdf is intentionally not tested here: it delegates to the pdf.js +
// canvas pipeline in render.ts, which needs a real browser DOM. It is covered
// by browser QA instead.
