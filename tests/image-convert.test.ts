import { describe, expect, it } from 'vitest';
import { convertedName, isSupportedImage } from '@/lib/image/convert';
import { resizeDimensions, searchQuality } from '@/lib/image/resize';
import { decodeImageFile } from '@/lib/pdf/image-client';
import { PdfError } from '@/lib/pdf/errors';

describe('convertedName', () => {
  it('replaces the last extension with the target format', () => {
    expect(convertedName('photo.jpeg', 'jpg')).toBe('photo.jpg');
    expect(convertedName('photo.PNG', 'webp')).toBe('photo.webp');
    expect(convertedName('picture.webp', 'png')).toBe('picture.png');
  });

  it('keeps extra dots in the base name', () => {
    expect(convertedName('my.photo.png', 'jpg')).toBe('my.photo.jpg');
  });

  it('uses the base name for files without an extension', () => {
    expect(convertedName('no-extension', 'webp')).toBe('no-extension.webp');
    expect(convertedName('.png', 'jpg')).toBe('image.jpg');
  });

  it('drops directory components and sanitizes illegal characters', () => {
    expect(convertedName('/tmp/photos/holiday.JPG', 'png')).toBe('holiday.png');
    expect(convertedName('C:\\pics\\IMG_01.jpeg', 'png')).toBe('IMG_01.png');
    expect(convertedName('a:b?c*.png', 'jpg')).toBe('a-b-c.jpg');
  });

  it('caps long names and never returns an empty base', () => {
    const long = `${'a'.repeat(100)}.png`;
    expect(convertedName(long, 'jpg')).toBe(`${'a'.repeat(80)}.jpg`);
    expect(convertedName('/', 'png')).toBe('image.png');
  });
});

describe('isSupportedImage', () => {
  it('accepts JPG, PNG, and WebP by MIME type', () => {
    expect(isSupportedImage({ name: 'photo.jpg', type: 'image/jpeg' })).toBe(true);
    expect(isSupportedImage({ name: 'picture.png', type: 'image/png' })).toBe(true);
    expect(isSupportedImage({ name: 'banner.webp', type: 'image/webp' })).toBe(true);
    expect(isSupportedImage({ name: 'scan.JPEG', type: 'IMAGE/JPEG' })).toBe(true);
  });

  it('accepts supported extensions when the type is missing or generic', () => {
    expect(isSupportedImage({ name: 'photo.jpeg', type: '' })).toBe(true);
    expect(isSupportedImage({ name: 'photo.png', type: 'application/octet-stream' })).toBe(true);
  });

  it('rejects other image formats, other files, and a conflicting MIME type', () => {
    expect(isSupportedImage({ name: 'photo.gif', type: 'image/gif' })).toBe(false);
    expect(isSupportedImage({ name: 'art.svg', type: 'image/svg+xml' })).toBe(false);
    expect(isSupportedImage({ name: 'evil.png', type: 'image/gif' })).toBe(false);
    expect(isSupportedImage({ name: 'paper.pdf', type: 'application/pdf' })).toBe(false);
    expect(isSupportedImage({ name: '', type: '' })).toBe(false);
    expect(isSupportedImage(null)).toBe(false);
    expect(isSupportedImage(undefined)).toBe(false);
  });
});

describe('resizeDimensions', () => {
  it('sets the width and derives the height from the aspect ratio', () => {
    expect(resizeDimensions(4000, 3000, { mode: 'width', value: 1600 })).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(resizeDimensions(3000, 4000, { mode: 'width', value: 1500 })).toEqual({
      width: 1500,
      height: 2000,
    });
  });

  it('sets the height and derives the width from the aspect ratio', () => {
    expect(resizeDimensions(4000, 3000, { mode: 'height', value: 1200 })).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(resizeDimensions(3000, 4000, { mode: 'height', value: 800 })).toEqual({
      width: 600,
      height: 800,
    });
  });

  it('scales the longest edge for landscape and portrait images', () => {
    expect(resizeDimensions(4000, 3000, { mode: 'longest', value: 1000 })).toEqual({
      width: 1000,
      height: 750,
    });
    expect(resizeDimensions(3000, 4000, { mode: 'longest', value: 1000 })).toEqual({
      width: 750,
      height: 1000,
    });
    expect(resizeDimensions(2000, 2000, { mode: 'longest', value: 500 })).toEqual({
      width: 500,
      height: 500,
    });
  });

  it('scales both sides by a percentage, including enlargements', () => {
    expect(resizeDimensions(2000, 1500, { mode: 'percent', value: 50 })).toEqual({
      width: 1000,
      height: 750,
    });
    expect(resizeDimensions(800, 600, { mode: 'percent', value: 200 })).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(resizeDimensions(800, 600, { mode: 'percent', value: 25 })).toEqual({
      width: 200,
      height: 150,
    });
  });

  it('rounds to whole pixels and clamps tiny results to at least 1px', () => {
    expect(resizeDimensions(1000, 333, { mode: 'width', value: 500 })).toEqual({
      width: 500,
      height: 167,
    });
    expect(resizeDimensions(2, 2, { mode: 'percent', value: 1 })).toEqual({
      width: 1,
      height: 1,
    });
    expect(resizeDimensions(3, 1, { mode: 'percent', value: 10 })).toEqual({
      width: 1,
      height: 1,
    });
    expect(resizeDimensions(10, 10, { mode: 'width', value: 1 })).toEqual({
      width: 1,
      height: 1,
    });
  });

  it('rejects non-positive or non-finite dimensions and values', () => {
    expect(() => resizeDimensions(0, 100, { mode: 'width', value: 50 })).toThrow(RangeError);
    expect(() => resizeDimensions(100, -1, { mode: 'width', value: 50 })).toThrow(RangeError);
    expect(() => resizeDimensions(100, 100, { mode: 'percent', value: 0 })).toThrow(RangeError);
    expect(() => resizeDimensions(100, 100, { mode: 'longest', value: -5 })).toThrow(RangeError);
    expect(() => resizeDimensions(100, 100, { mode: 'width', value: Number.NaN })).toThrow(
      RangeError,
    );
    expect(() =>
      resizeDimensions(100, 100, { mode: 'bogus' as never, value: 50 }),
    ).toThrow(RangeError);
  });
});

describe('searchQuality', () => {
  it('finds the highest fitting quality for a monotonic measure', async () => {
    // 500 bytes at quality 0.3 up to 1150 bytes at 0.95.
    const measure = async (q: number) => Math.round(200 + q * 1000);
    const result = await searchQuality(measure, 700);

    expect(result.targetMet).toBe(true);
    expect(result.bytes).toBeLessThanOrEqual(700);
    // Near the optimum (quality ~0.5), not just the minimum.
    expect(result.bytes).toBeGreaterThan(600);
    expect(result.qualityOrScale).toBeGreaterThanOrEqual(0.3);
    expect(result.qualityOrScale).toBeLessThanOrEqual(0.95);
    expect(result.value).toBe(result.qualityOrScale);
    expect(result.iterations).toBeLessThanOrEqual(8);
  });

  it('reports targetMet false at the minimum when even that exceeds the target', async () => {
    // 1300 bytes at quality 0.3 up to 1950 bytes at 0.95: nothing fits 500.
    const measure = async (q: number) => Math.round(1000 + q * 1000);
    const result = await searchQuality(measure, 500);

    expect(result.targetMet).toBe(false);
    expect(result.qualityOrScale).toBe(0.3);
    expect(result.bytes).toBe(1300);
    expect(result.iterations).toBeLessThanOrEqual(8);
  });

  it('returns the maximum quality immediately when it already fits', async () => {
    const result = await searchQuality(async (q) => Math.round(q * 100), 1000);

    expect(result.qualityOrScale).toBe(0.95);
    expect(result.bytes).toBe(95);
    expect(result.targetMet).toBe(true);
    expect(result.iterations).toBe(1);
  });

  it('searches a scale range for the PNG path', async () => {
    // 400 bytes at scale 0.2 up to 10000 bytes at scale 1.
    const measure = async (s: number) => Math.round(s * s * 10000);
    const result = await searchQuality(measure, 2500, { min: 0.2, max: 1 });

    expect(result.targetMet).toBe(true);
    expect(result.bytes).toBeLessThanOrEqual(2500);
    expect(result.qualityOrScale).toBeGreaterThanOrEqual(0.2);
    expect(result.qualityOrScale).toBeLessThanOrEqual(1);
    expect(result.iterations).toBeLessThanOrEqual(8);
  });

  it('calls measure at most 8 times and reports each probe', async () => {
    let calls = 0;
    const progress: number[] = [];
    const result = await searchQuality(
      async (q) => {
        calls += 1;
        return Math.round(200 + q * 1000);
      },
      700,
      {
        onProgress: (info) => {
          progress.push(info.iteration);
          expect(info.maxIterations).toBe(8);
          expect(info.targetBytes).toBe(700);
        },
      },
    );

    expect(calls).toBeLessThanOrEqual(8);
    expect(result.iterations).toBe(calls);
    expect(progress).toEqual(Array.from({ length: calls }, (_, i) => i + 1));
  });

  it('rejects a non-positive target', async () => {
    await expect(searchQuality(async () => 100, 0)).rejects.toThrow(RangeError);
    await expect(searchQuality(async () => 100, Number.NaN)).rejects.toThrow(RangeError);
  });
});

describe('decodeImageFile try-decode-first widening', () => {
  it('still rejects empty files before any decode attempt', async () => {
    const file = new File([], 'photo.heic', { type: 'image/heic' });
    await expect(decodeImageFile(file)).rejects.toMatchObject({ code: 'empty' });
  });

  it('fails loudly with an unsupported error when the browser cannot decode an AVIF', async () => {
    const file = new File(['not an image'], 'photo.avif', { type: 'image/avif' });
    const error = await decodeImageFile(file).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(PdfError);
    expect(error).toMatchObject({ code: 'unsupported' });
    expect((error as Error).message).toContain('could not be decoded');
  });

  it('fails loudly with an unsupported error when an SVG cannot be decoded', async () => {
    const file = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'art.svg', {
      type: 'image/svg+xml',
    });
    const error = await decodeImageFile(file).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(PdfError);
    expect(error).toMatchObject({ code: 'unsupported' });
  });
});
