import { describe, expect, it } from 'vitest';
import type { PDFPage } from 'pdf-lib';
import {
  pctBoxToRect,
  pctToPoint,
  visiblePageBox,
  type PagePlacementBox,
} from '@/lib/pdf/annotate';

const base: PagePlacementBox = {
  x: 10,
  y: 20,
  width: 100,
  height: 200,
  rotation: 0,
};

describe('annotation page geometry', () => {
  it('maps percentage points on an unrotated page', () => {
    expect(pctToPoint(0, 0, base)).toEqual({ x: 10, y: 220 });
    expect(pctToPoint(1, 1, base)).toEqual({ x: 110, y: 20 });
    expect(pctToPoint(0.5, 0.5, base)).toEqual({ x: 60, y: 120 });
  });

  it('undoes 90-degree rotation using the displayed orientation', () => {
    const box = { ...base, rotation: 90 as const };
    expect(pctToPoint(0, 0, box)).toEqual({ x: 10, y: 20 });
    expect(pctToPoint(1, 0, box)).toEqual({ x: 10, y: 220 });
    expect(pctToPoint(0, 1, box)).toEqual({ x: 110, y: 20 });
    expect(pctToPoint(1, 1, box)).toEqual({ x: 110, y: 220 });
  });

  it('undoes 180- and 270-degree rotation', () => {
    const half = { ...base, rotation: 180 as const };
    expect(pctToPoint(0, 0, half)).toEqual({ x: 110, y: 20 });
    expect(pctToPoint(1, 0, half)).toEqual({ x: 10, y: 20 });

    const quarter = { ...base, rotation: 270 as const };
    expect(pctToPoint(0, 0, quarter)).toEqual({ x: 110, y: 220 });
    expect(pctToPoint(1, 1, quarter)).toEqual({ x: 10, y: 20 });
  });

  it('maps boxes into the crop box at any rotation', () => {
    expect(pctBoxToRect(0.25, 0.25, 0.5, 0.5, base)).toEqual({
      x: 35,
      y: 70,
      width: 50,
      height: 100,
    });

    const quarter = { ...base, rotation: 90 as const };
    expect(pctBoxToRect(0, 0, 1, 1, quarter)).toEqual({
      x: 10,
      y: 20,
      width: 100,
      height: 200,
    });
    // The left half of the rotated view is the bottom half of the crop box.
    expect(pctBoxToRect(0, 0, 0.5, 1, quarter)).toEqual({
      x: 10,
      y: 20,
      width: 100,
      height: 100,
    });
  });

  it('reads the visible crop box and normalises rotation', () => {
    const page = {
      getCropBox: () => ({ x: 5, y: 6, width: 100, height: 200 }),
      getRotation: () => ({ angle: 450 }),
    } as unknown as PDFPage;

    expect(visiblePageBox(page)).toEqual({
      x: 5,
      y: 6,
      width: 100,
      height: 200,
      rotation: 90,
    });
  });
});
