import { describe, expect, it } from 'vitest';
import { ocrBlocksToEditableLines, type OcrBlock } from '@/lib/pdf/ocr';

/**
 * Geometry here follows SearchablePdfTool: `width`/`height` are the pdf.js
 * viewport (displayed) size at scale 1 — sides swap at 90/270° — and the
 * canvas is rendered with that same (rotated) viewport, so tesseract boxes
 * are in displayed pixels. The function must return lines in page user
 * space (unrotated box, bottom-left origin) for the invisible text layer.
 */
function block(
  bbox: { x0: number; y0: number; x1: number; y1: number },
  baselineY: number,
  rowHeight: number,
  text = 'Hello',
): OcrBlock {
  return {
    paragraphs: [
      {
        lines: [
          {
            text,
            bbox,
            baseline: { y0: baselineY, y1: baselineY },
            rowAttributes: { rowHeight },
          },
        ],
      },
    ],
  };
}

describe('ocrBlocksToEditableLines rotation', () => {
  it('leaves coordinates unchanged at rotation 0', () => {
    const lines = ocrBlocksToEditableLines(
      [block({ x0: 10, y0: 20, x1: 110, y1: 32 }, 30, 14)],
      { width: 200, height: 100 },
      { width: 200, height: 100, rotation: 0 },
    );

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ text: 'Hello', x: 10, y: 70, width: 100, height: 12 });
    expect(lines[0]!.fontSize).toBeCloseTo(14 * 1.07);
  });

  it('mirrors the baseline point at rotation 180', () => {
    // Displayed box is the same size as the local box at 180°. The baseline
    // point (10, 30 from the top) maps to (localW - 10, 30) in user space via
    // annotate's displayPointToLocal: left=10, bottom=100-30=70, so
    // { x: 200-10, y: 100-70 }.
    const lines = ocrBlocksToEditableLines(
      [block({ x0: 10, y0: 20, x1: 110, y1: 32 }, 30, 14)],
      { width: 200, height: 100 },
      { width: 200, height: 100, rotation: 180 },
    );

    expect(lines[0]).toMatchObject({ x: 190, y: 30, width: 100, height: 12 });
    expect(lines[0]!.fontSize).toBeCloseTo(14 * 1.07);
  });

  it('swaps axes at rotation 90', () => {
    // Local page 200x100, displayed 100x200. Baseline (10, 30 from the top):
    // left=10, bottom=200-30=170, so local = { x: 200-170, y: 10 }.
    // Corners (10,20)->(20,10) and (60,32)->(32,60), so the user-space box
    // is 12 wide (the displayed line thickness) by 50 tall (its length).
    const lines = ocrBlocksToEditableLines(
      [block({ x0: 10, y0: 20, x1: 60, y1: 32 }, 30, 12)],
      { width: 100, height: 200 },
      { width: 100, height: 200, rotation: 90 },
    );

    expect(lines[0]).toMatchObject({ x: 30, y: 10, width: 12, height: 50 });
    expect(lines[0]!.fontSize).toBeCloseTo(12 * 1.07);
  });

  it('swaps axes at rotation 270', () => {
    // Baseline (10, 30 from the top): left=10, bottom=200-30=170, so
    // local = { x: 170, y: 100-10 }.
    const lines = ocrBlocksToEditableLines(
      [block({ x0: 10, y0: 20, x1: 60, y1: 32 }, 30, 12)],
      { width: 100, height: 200 },
      { width: 100, height: 200, rotation: 270 },
    );

    expect(lines[0]).toMatchObject({ x: 170, y: 90, width: 12, height: 50 });
  });

  it('normalises rotations beyond 360 and applies canvas scaling', () => {
    // Same displayed line as the 90° case, on a 2x canvas and with a
    // 450° rotation value: results must match the 90° case exactly.
    const lines = ocrBlocksToEditableLines(
      [block({ x0: 20, y0: 40, x1: 120, y1: 64 }, 60, 24)],
      { width: 200, height: 400 },
      { width: 100, height: 200, rotation: 450 },
    );

    expect(lines[0]).toMatchObject({ x: 30, y: 10, width: 12, height: 50 });
    expect(lines[0]!.fontSize).toBeCloseTo(12 * 1.07);
  });

  it('keeps displayed reading order at rotation 180', () => {
    const blocks = [
      block({ x0: 10, y0: 60, x1: 110, y1: 72 }, 70, 14, 'second'),
      block({ x0: 10, y0: 20, x1: 110, y1: 32 }, 30, 14, 'first'),
    ];
    const lines = ocrBlocksToEditableLines(blocks, { width: 200, height: 100 }, {
      width: 200,
      height: 100,
      rotation: 180,
    });

    // In user space the first displayed line has the smaller y, so sorting
    // by transformed y descending would reverse the text. Reading order
    // must follow the display instead.
    expect(lines.map((line) => line.text)).toEqual(['first', 'second']);
    expect(lines.map((line) => line.y)).toEqual([30, 70]);
  });
});
