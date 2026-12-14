import { describe, expect, it } from 'vitest';
import {
  INVERT_DPI,
  INVERT_JPEG_QUALITY,
  INVERT_MAX_DIMENSION_PX,
  INVERT_MAX_PAGES,
  INVERT_MAX_PIXELS,
  invertPdf,
  invertPixels,
} from '@/lib/pdf/invert';
import { PdfError } from '@/lib/pdf/errors';

/**
 * The full `invertPdf` render path is browser-only (pdf.js + canvas + DOM),
 * so it is not exercised here. These tests cover the pure per-pixel helper
 * used by the fallback loop, the caps mirrored from `grayscalePdf`, and the
 * validation in `invertPdf` that throws before any rendering starts.
 */

describe('invertPixels', () => {
  it('inverts black, mid-grey, and white per channel (0→255, 128→127, 255→0)', () => {
    const data = new Uint8ClampedArray([
      0, 0, 0, 255,
      128, 128, 128, 255,
      255, 255, 255, 255,
    ]);

    invertPixels(data);

    expect([...data]).toEqual([
      255, 255, 255, 255,
      127, 127, 127, 255,
      0, 0, 0, 255,
    ]);
  });

  it('inverts each colour channel independently', () => {
    const data = new Uint8ClampedArray([10, 100, 200, 255]);

    invertPixels(data);

    expect([...data]).toEqual([245, 155, 55, 255]);
  });

  it('preserves alpha for transparent, translucent, and opaque pixels', () => {
    const data = new Uint8ClampedArray([
      10, 20, 30, 0,
      10, 20, 30, 128,
      10, 20, 30, 255,
    ]);

    invertPixels(data);

    expect([...data]).toEqual([
      245, 235, 225, 0,
      245, 235, 225, 128,
      245, 235, 225, 255,
    ]);
  });

  it('mutates and returns the same buffer', () => {
    const data = new Uint8ClampedArray([0, 128, 255, 200]);

    const result = invertPixels(data);

    expect(result).toBe(data);
    expect([...data]).toEqual([255, 127, 0, 200]);
  });

  it('round-trips: inverting twice restores the original pixels', () => {
    const data = new Uint8ClampedArray([
      3, 77, 250, 41,
      255, 0, 128, 255,
    ]);
    const original = [...data];

    invertPixels(invertPixels(data));

    expect([...data]).toEqual(original);
  });

  it('handles an empty buffer without throwing', () => {
    const data = new Uint8ClampedArray(0);

    expect(invertPixels(data)).toBe(data);
    expect(data.length).toBe(0);
  });

  it('leaves a trailing partial pixel untouched', () => {
    const data = new Uint8ClampedArray([10, 20, 30, 255, 99]);

    invertPixels(data);

    expect([...data]).toEqual([245, 235, 225, 255, 99]);
  });
});

describe('invert caps (grayscale parity)', () => {
  it('mirrors the grayscalePdf caps: 250 pages, 4200px/24MP, 150 DPI, JPEG 0.8', () => {
    expect(INVERT_MAX_PAGES).toBe(250);
    expect(INVERT_MAX_DIMENSION_PX).toBe(4200);
    expect(INVERT_MAX_PIXELS).toBe(24_000_000);
    expect(INVERT_DPI).toBe(150);
    expect(INVERT_JPEG_QUALITY).toBe(0.8);
  });
});

describe('invertPdf validation (before rendering)', () => {
  it('rejects empty input with a PdfError before touching pdf.js/canvas', async () => {
    const promise = invertPdf({ name: 'empty.pdf', data: new Uint8Array(0) });

    await expect(promise).rejects.toBeInstanceOf(PdfError);
    await expect(promise).rejects.toMatchObject({ code: 'empty' });
  });

  it('rejects missing data the same way', async () => {
    const input = { name: 'missing.pdf', data: undefined } as unknown as {
      name: string;
      data: Uint8Array;
    };

    await expect(invertPdf(input)).rejects.toMatchObject({ code: 'empty' });
  });
});
