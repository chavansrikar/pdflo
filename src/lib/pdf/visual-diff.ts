/**
 * Pure pixel-diff helpers for the visual compare mode.
 *
 * Buffers are RGBA pixel data as produced by `CanvasRenderingContext2D.getImageData`
 * (`Uint8ClampedArray`, 4 bytes per pixel: R, G, B, A). Nothing here touches
 * the DOM, canvases, or files, so it can be unit-tested in Node.
 */

export type PixelDiffOptions = {
  /**
   * Per-channel tolerance. A pixel counts as changed when any channel
   * (including alpha) differs by more than this many units (0–255).
   * The default of `0` means any difference counts.
   */
  threshold?: number;
  /** Pixel count to diff. Alias of the numeric `len` argument. */
  len?: number;
  /** Alias of `len`. */
  pixels?: number;
};

export type PixelDiffResult = {
  /** RGBA mask the same size as the compared area: red where changed, grayscale elsewhere. */
  diff: Uint8ClampedArray;
  /** Changed pixels / compared pixels (0 when nothing was compared). */
  changedRatio: number;
  /** Number of pixels in the compared area (the larger buffer, unless `len` says otherwise). */
  compared: number;
  /** Number of changed pixels, including any extra area only one buffer has. */
  changed: number;
};

/** Backwards-friendly alias. */
export type DiffPixelsResult = PixelDiffResult;

/** Default `changedRatio` at/above which two images are said to differ enough. */
export const DEFAULT_DIFFER_THRESHOLD = 0.001;

/** Rec. 601 luma, rounded — the same weights the grayscale renderer uses. */
export function pixelLuminance(r: number, g: number, b: number): number {
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
}

function resolveCompared(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  lenOrOptions?: number | PixelDiffOptions,
): { total: number; threshold: number } {
  const aPixels = Math.floor(a.length / 4);
  const bPixels = Math.floor(b.length / 4);
  const maxPixels = Math.max(aPixels, bPixels);

  let threshold = 0;
  let explicit: number | undefined;
  if (typeof lenOrOptions === 'number') {
    explicit = lenOrOptions;
  } else if (lenOrOptions && typeof lenOrOptions === 'object') {
    if (typeof lenOrOptions.threshold === 'number' && Number.isFinite(lenOrOptions.threshold)) {
      threshold = Math.max(0, lenOrOptions.threshold);
    }
    if (typeof lenOrOptions.len === 'number') explicit = lenOrOptions.len;
    else if (typeof lenOrOptions.pixels === 'number') explicit = lenOrOptions.pixels;
  }

  if (explicit === undefined || !Number.isFinite(explicit) || explicit < 0) {
    return { total: maxPixels, threshold };
  }

  const value = Math.floor(explicit);
  // Forgiving about units: a value that exactly matches a buffer's byte
  // length is read as bytes ("compare all 16 bytes"), anything else as a
  // pixel count ("compare 4 pixels"). The two agree when `len` covers the
  // whole buffer, which is the common call.
  if (value === a.length || value === b.length) {
    return { total: Math.floor(value / 4), threshold };
  }
  return { total: value, threshold };
}

/**
 * Diffs two RGBA buffers.
 *
 * The compared area defaults to the larger buffer: pixels present in both
 * are compared channel by channel, and pixels present in only one buffer
 * (different lengths / sizes) always count as changed. An explicit `len`
 * (pixel count) overrides that area; pixels beyond either buffer are
 * still changed.
 *
 * Changed pixels are solid red (`255, 0, 0, 255`). Unchanged pixels are
 * grayscale from their luminance (averaged when both sides are present
 * but within `threshold` of each other), with alpha preserved from `a`
 * (or `b` if `a` has no such pixel).
 */
export function diffPixels(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  len?: number,
): PixelDiffResult;
export function diffPixels(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  options?: PixelDiffOptions,
): PixelDiffResult;
export function diffPixels(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  lenOrOptions?: number | PixelDiffOptions,
): PixelDiffResult {
  const { total, threshold } = resolveCompared(a, b, lenOrOptions);
  const aPixels = Math.floor(a.length / 4);
  const bPixels = Math.floor(b.length / 4);

  const diff = new Uint8ClampedArray(total * 4);
  let changed = 0;

  for (let pixel = 0; pixel < total; pixel += 1) {
    const offset = pixel * 4;
    const inA = pixel < aPixels;
    const inB = pixel < bPixels;

    let isChanged: boolean;
    if (!inA || !inB) {
      isChanged = true;
    } else {
      isChanged =
        Math.abs(a[offset]! - b[offset]!) > threshold ||
        Math.abs(a[offset + 1]! - b[offset + 1]!) > threshold ||
        Math.abs(a[offset + 2]! - b[offset + 2]!) > threshold ||
        Math.abs(a[offset + 3]! - b[offset + 3]!) > threshold;
    }

    if (isChanged) {
      changed += 1;
      diff[offset] = 255;
      diff[offset + 1] = 0;
      diff[offset + 2] = 0;
      diff[offset + 3] = 255;
    } else {
      const source = inA ? a : b;
      let luma = pixelLuminance(source[offset]!, source[offset + 1]!, source[offset + 2]!);
      if (inA && inB) {
        const otherLuma = pixelLuminance(b[offset]!, b[offset + 1]!, b[offset + 2]!);
        luma = Math.round((luma + otherLuma) / 2);
      }
      diff[offset] = luma;
      diff[offset + 1] = luma;
      diff[offset + 2] = luma;
      diff[offset + 3] = source[offset + 3]!;
    }
  }

  return {
    diff,
    changedRatio: total > 0 ? changed / total : 0,
    compared: total,
    changed,
  };
}

function isPixelBuffer(value: unknown): value is Uint8ClampedArray {
  return ArrayBuffer.isView(value);
}

function ratioThreshold(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/**
 * Whether two images differ by at least `threshold` of their pixels
 * (default 0.1%). Accepts a {@link PixelDiffResult}, a bare
 * `changedRatio`, or the two RGBA buffers themselves (in which case the
 * third argument is the ratio threshold).
 */
export function imagesDifferEnough(
  resultOrRatio: Pick<PixelDiffResult, 'changedRatio'> | number,
  threshold?: number,
): boolean;
export function imagesDifferEnough(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  threshold?: number,
): boolean;
export function imagesDifferEnough(
  first: Pick<PixelDiffResult, 'changedRatio'> | number | Uint8ClampedArray,
  second?: number | Uint8ClampedArray,
  third?: number,
): boolean {
  if (isPixelBuffer(first)) {
    const other = (second ?? new Uint8ClampedArray(0)) as Uint8ClampedArray;
    const limit = ratioThreshold(third, DEFAULT_DIFFER_THRESHOLD);
    return diffPixels(first, other).changedRatio >= limit;
  }
  if (typeof first === 'number') {
    return first >= ratioThreshold(second, DEFAULT_DIFFER_THRESHOLD);
  }
  if (first && typeof first === 'object' && typeof first.changedRatio === 'number') {
    return first.changedRatio >= ratioThreshold(second, DEFAULT_DIFFER_THRESHOLD);
  }
  return false;
}
