import { describe, expect, it } from 'vitest';
import { normalizeRotation, placePageInBox } from '@/lib/pdf/placement';

const box = { x: 0, y: 0, width: 100, height: 100 };

describe('normalizeRotation', () => {
  it('rounds to the nearest right angle and wraps negatives', () => {
    expect(normalizeRotation(0)).toBe(0);
    expect(normalizeRotation(89)).toBe(90);
    expect(normalizeRotation(180)).toBe(180);
    expect(normalizeRotation(271)).toBe(270);
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
  });
});

describe('placePageInBox', () => {
  it('fits a landscape page into a square box and centers it', () => {
    const placement = placePageInBox({ box, sourceWidth: 200, sourceHeight: 100 });
    expect(placement).toEqual({
      x: 0,
      y: 25,
      width: 100,
      height: 50,
      rotation: 0,
      box: { x: 0, y: 25, width: 100, height: 50 },
    });
  });

  it('stretches to fill the box exactly', () => {
    const placement = placePageInBox({
      box,
      sourceWidth: 200,
      sourceHeight: 100,
      mode: 'stretch',
    });
    expect(placement).toEqual({
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      rotation: 0,
      box: { x: 0, y: 0, width: 100, height: 100 },
    });
  });

  it('accounts for padding in both modes', () => {
    const fit = placePageInBox({ box, sourceWidth: 200, sourceHeight: 100, padding: 10 });
    expect(fit.box).toEqual({ x: 10, y: 30, width: 80, height: 40 });

    const stretch = placePageInBox({
      box,
      sourceWidth: 200,
      sourceHeight: 100,
      padding: 10,
      mode: 'stretch',
    });
    expect(stretch.box).toEqual({ x: 10, y: 10, width: 80, height: 80 });
  });

  it('swaps draw dimensions and shifts the anchor for rotated stretch', () => {
    const placement = placePageInBox({
      box: { x: 0, y: 0, width: 120, height: 80 },
      sourceWidth: 200,
      sourceHeight: 100,
      rotation: 90,
      mode: 'stretch',
    });
    // Source /Rotate 90 is clockwise; pdf-lib draws counter-clockwise, so the
    // draw angle is inverted to 270 and the anchor is the CCW-270 anchor.
    expect(placement).toMatchObject({
      x: 0,
      y: 80,
      width: 80,
      height: 120,
      rotation: 270,
      box: { x: 0, y: 0, width: 120, height: 80 },
    });
  });

  it('inverts 90/270 for the pdf-lib draw angle and keeps 0/180', () => {
    const base = {
      box: { x: 10, y: 20, width: 120, height: 80 },
      sourceWidth: 200,
      sourceHeight: 100,
      mode: 'stretch' as const,
    };
    expect(placePageInBox({ ...base, rotation: 0 }).rotation).toBe(0);
    expect(placePageInBox({ ...base, rotation: 90 }).rotation).toBe(270);
    expect(placePageInBox({ ...base, rotation: 180 }).rotation).toBe(180);
    expect(placePageInBox({ ...base, rotation: 270 }).rotation).toBe(90);
  });

  it('keeps every visible box inside the target for all rotations', () => {
    for (const rotation of [0, 90, 180, 270]) {
      const placement = placePageInBox({
        box: { x: 12, y: 12, width: 200, height: 300 },
        sourceWidth: 300,
        sourceHeight: 500,
        rotation,
        padding: 3,
      });
      expect(placement.box.x).toBeGreaterThanOrEqual(12);
      expect(placement.box.y).toBeGreaterThanOrEqual(12);
      expect(placement.box.x + placement.box.width).toBeLessThanOrEqual(212);
      expect(placement.box.y + placement.box.height).toBeLessThanOrEqual(312);
    }
  });
});
