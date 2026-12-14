import { describe, expect, it } from 'vitest';
import { diffPixels, imagesDifferEnough, pixelLuminance } from '@/lib/pdf/visual-diff';

function rgba(...pixels: Array<[number, number, number, number]>): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels.length * 4);
  pixels.forEach((pixel, index) => out.set(pixel, index * 4));
  return out;
}

const WHITE: [number, number, number, number] = [255, 255, 255, 255];
const BLACK: [number, number, number, number] = [0, 0, 0, 255];

describe('diffPixels', () => {
  it('reports a changedRatio of 0 for identical buffers', () => {
    const a = rgba(WHITE, BLACK, [10, 20, 30, 255]);
    const result = diffPixels(a, new Uint8ClampedArray(a));

    expect(result.changedRatio).toBe(0);
    expect(result.changed).toBe(0);
    expect(result.compared).toBe(3);
    expect(result.diff).toHaveLength(12);
    // Unchanged pixels render as grayscale luminance, never red.
    expect(Array.from(result.diff.slice(0, 4))).toEqual([255, 255, 255, 255]);
    expect(Array.from(result.diff.slice(4, 8))).toEqual([0, 0, 0, 255]);
    const third = Array.from(result.diff.slice(8, 12));
    expect(third[0]).toBe(third[1]);
    expect(third[1]).toBe(third[2]);
    expect(third[0]).toBe(pixelLuminance(10, 20, 30));
  });

  it('flags one differing pixel, with a red mask at that pixel only', () => {
    const a = rgba(WHITE, WHITE, WHITE, WHITE);
    const b = rgba(WHITE, BLACK, WHITE, WHITE);

    const result = diffPixels(a, b);

    expect(result.changedRatio).toBeGreaterThan(0);
    expect(result.changedRatio).toBe(0.25);
    expect(result.changed).toBe(1);
    expect(result.compared).toBe(4);
    expect(Array.from(result.diff.slice(4, 8))).toEqual([255, 0, 0, 255]);
    expect(Array.from(result.diff.slice(0, 4))).toEqual([255, 255, 255, 255]);
    expect(Array.from(result.diff.slice(8, 12))).toEqual([255, 255, 255, 255]);
  });

  it('counts extra area in the longer buffer as changed', () => {
    const a = rgba(WHITE, WHITE, WHITE, WHITE);
    const b = rgba(WHITE, WHITE);

    const result = diffPixels(a, b);

    // Compared over the larger buffer; the two pixels only `a` has are changed.
    expect(result.compared).toBe(4);
    expect(result.changed).toBe(2);
    expect(result.changedRatio).toBe(0.5);
    expect(result.diff).toHaveLength(16);
    expect(Array.from(result.diff.slice(8, 12))).toEqual([255, 0, 0, 255]);
    expect(Array.from(result.diff.slice(12, 16))).toEqual([255, 0, 0, 255]);
    expect(Array.from(result.diff.slice(0, 4))).toEqual([255, 255, 255, 255]);
  });

  it('counts extra area in the other direction too', () => {
    const result = diffPixels(rgba(WHITE), rgba(WHITE, WHITE, WHITE));

    expect(result.compared).toBe(3);
    expect(result.changed).toBe(2);
    expect(result.changedRatio).toBeCloseTo(2 / 3);
  });

  it('honours an explicit pixel-count len', () => {
    const a = rgba(WHITE, WHITE, WHITE);
    const b = rgba(WHITE, BLACK, WHITE);

    const result = diffPixels(a, b, 2);

    expect(result.compared).toBe(2);
    expect(result.changed).toBe(1);
    expect(result.changedRatio).toBe(0.5);
    expect(result.diff).toHaveLength(8);
  });

  it('handles empty buffers', () => {
    const result = diffPixels(new Uint8ClampedArray(0), new Uint8ClampedArray(0));

    expect(result).toMatchObject({ changedRatio: 0, compared: 0, changed: 0 });
    expect(result.diff).toHaveLength(0);
  });

  it('respects a per-channel threshold', () => {
    const a = rgba([100, 100, 100, 255]);
    const b = rgba([104, 100, 100, 255]);

    expect(diffPixels(a, b).changedRatio).toBe(1);
    expect(diffPixels(a, b, { threshold: 8 }).changedRatio).toBe(0);
  });
});

describe('imagesDifferEnough', () => {
  it('is false for identical images and true for clearly different ones', () => {
    const a = rgba(WHITE, WHITE);
    expect(imagesDifferEnough(diffPixels(a, a))).toBe(false);
    expect(imagesDifferEnough(diffPixels(a, rgba(BLACK, BLACK)))).toBe(true);
    expect(imagesDifferEnough(a, rgba(BLACK, BLACK))).toBe(true);
    expect(imagesDifferEnough(0)).toBe(false);
    expect(imagesDifferEnough(0.5)).toBe(true);
  });

  it('honours a custom ratio threshold', () => {
    const result = diffPixels(rgba(WHITE, WHITE, WHITE, WHITE), rgba(BLACK, WHITE, WHITE, WHITE));
    expect(result.changedRatio).toBe(0.25);
    expect(imagesDifferEnough(result, 0.1)).toBe(true);
    expect(imagesDifferEnough(result, 0.5)).toBe(false);
  });
});
