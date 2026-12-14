import { PdfError } from '@/lib/pdf/errors';
import {
  IMAGE_FORMATS,
  MAX_IMAGE_PIXELS,
  imageMime,
  type ImageFormat,
} from './convert';

/**
 * Browser-only image resizing. The source never leaves the tab: it is decoded
 * (EXIF orientation honoured, mirroring `convertImageBlob`), drawn onto an
 * off-screen canvas at the requested size, and encoded again with
 * `canvas.toBlob`. Nothing here touches the network.
 */

export type ResizeMode = 'width' | 'height' | 'longest' | 'percent';

export type ResizeSpec = {
  mode: ResizeMode;
  /** Width/height/longest edge in pixels, or a percentage for `percent`. */
  value: number;
};

export type ResizedDimensions = {
  width: number;
  height: number;
};

const DEFAULT_QUALITY = 0.92;

function assertPositiveDimension(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`The ${label} must be a number larger than 0.`);
  }
}

/**
 * Computes resized dimensions, preserving the source aspect ratio. Results
 * are rounded to whole pixels and clamped to at least 1px per side.
 */
export function resizeDimensions(
  width: number,
  height: number,
  spec: ResizeSpec,
): ResizedDimensions {
  assertPositiveDimension('image width', width);
  assertPositiveDimension('image height', height);
  assertPositiveDimension('resize value', spec.value);

  let targetWidth: number;
  let targetHeight: number;
  switch (spec.mode) {
    case 'width':
      targetWidth = spec.value;
      targetHeight = (height * spec.value) / width;
      break;
    case 'height':
      targetWidth = (width * spec.value) / height;
      targetHeight = spec.value;
      break;
    case 'longest': {
      const scale = spec.value / Math.max(width, height);
      targetWidth = width * scale;
      targetHeight = height * scale;
      break;
    }
    case 'percent': {
      const scale = spec.value / 100;
      targetWidth = width * scale;
      targetHeight = height * scale;
      break;
    }
    default:
      throw new RangeError('Choose width, height, longest edge, or percent.');
  }

  return {
    width: Math.max(1, Math.round(targetWidth)),
    height: Math.max(1, Math.round(targetHeight)),
  };
}

export type SearchQualityProgress = {
  /** 1-based count of probes evaluated so far. */
  iteration: number;
  maxIterations: number;
  qualityOrScale: number;
  bytes: number;
  targetBytes: number;
  targetMet: boolean;
};

export type ResizeToTargetBytesProgress = SearchQualityProgress;

export type SearchQualityOptions = {
  /** Lowest quality/scale tried. Default 0.3 (the lowest JPEG/WebP quality we search). */
  min?: number;
  /** Highest quality/scale tried. Default 0.95. */
  max?: number;
  /** Cap on how many times `measure` is called. Default 8. */
  maxIterations?: number;
  onProgress?: (progress: SearchQualityProgress) => void;
};

export type SearchQualityResult = {
  /** Alias of `qualityOrScale`, for callers that think in terms of a generic search value. */
  value: number;
  qualityOrScale: number;
  bytes: number;
  targetMet: boolean;
  /** Number of times `measure` was actually called. */
  iterations: number;
};

/** Bounds for the JPG/WebP quality search and the PNG scale search. */
const QUALITY_SEARCH_MIN = 0.3;
const QUALITY_SEARCH_MAX = 0.95;
const SCALE_SEARCH_MIN = 0.2;
const SCALE_SEARCH_MAX = 1;
const MAX_TARGET_SEARCH_ITERATIONS = 8;

/**
 * Binary-searches the highest value in `[min, max]` whose measured size fits
 * `targetBytes`. Pure (no DOM): `measure` supplies the size for a candidate
 * quality (JPG/WebP) or scale (PNG) and must be monotonically non-decreasing
 * — a higher value never produces a smaller file. Without that, the search
 * can miss the best fitting value.
 *
 * Probes are cached, so no value is measured twice, and at most
 * `maxIterations` probes are made (default 8, counting the `max` and `min`
 * probes). The returned value is always one that was actually measured: the
 * best fitting probe, or `min` (the smallest possible) with
 * `targetMet: false` when even `min` exceeds the target.
 */
export async function searchQuality(
  measure: (qualityOrScale: number) => Promise<number>,
  targetBytes: number,
  options: SearchQualityOptions = {},
): Promise<SearchQualityResult> {
  const min = options.min ?? QUALITY_SEARCH_MIN;
  const max = options.max ?? QUALITY_SEARCH_MAX;
  const maxIterations = options.maxIterations ?? MAX_TARGET_SEARCH_ITERATIONS;

  if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
    throw new RangeError('Choose a target size greater than zero.');
  }
  if (
    !Number.isFinite(min) ||
    !Number.isFinite(max) ||
    min < 0 ||
    max > 1 ||
    min >= max
  ) {
    throw new RangeError('Search bounds must satisfy 0 <= min < max <= 1.');
  }
  if (!Number.isInteger(maxIterations) || maxIterations < 1) {
    throw new RangeError('Search iterations must be a whole number larger than 0.');
  }

  type Probe = { value: number; bytes: number };
  const cache = new Map<number, Probe>();
  let iterations = 0;

  const finish = (probeResult: Probe): SearchQualityResult => ({
    value: probeResult.value,
    qualityOrScale: probeResult.value,
    bytes: probeResult.bytes,
    targetMet: probeResult.bytes <= targetBytes,
    iterations,
  });

  const probe = async (value: number): Promise<Probe> => {
    const hit = cache.get(value);
    if (hit) return hit;
    iterations += 1;
    const bytes = await measure(value);
    if (!Number.isFinite(bytes) || bytes < 0) {
      throw new RangeError('Measured image size must be a number of bytes larger than or equal to 0.');
    }
    const probed: Probe = { value, bytes };
    cache.set(value, probed);
    options.onProgress?.({
      iteration: iterations,
      maxIterations,
      qualityOrScale: value,
      bytes,
      targetBytes,
      targetMet: bytes <= targetBytes,
    });
    return probed;
  };

  const maxProbe = await probe(max);
  if (maxProbe.bytes <= targetBytes) return finish(maxProbe);
  // No budget left to learn whether a lower value fits.
  if (iterations >= maxIterations) return finish(maxProbe);

  const minProbe = await probe(min);
  if (minProbe.bytes > targetBytes) return finish(minProbe);

  let lo = min;
  let hi = max;
  let best = minProbe;
  while (iterations < maxIterations) {
    const mid = (lo + hi) / 2;
    if (mid <= lo || mid >= hi) break;
    const probed = await probe(mid);
    if (probed.bytes <= targetBytes) {
      best = probed;
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return finish(best);
}

type DecodedSource = {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
};

function decodeFailed(): PdfError {
  return new PdfError(
    'This image could not be decoded by your browser. If it is a HEIC or AVIF photo, export it as JPG or PNG and try again.',
    'unsupported',
  );
}

/** Same decode cascade as `convertImageBlob`: bitmap (EXIF-aware), plain bitmap, then `<img>`. */
async function decodeSource(blob: Blob): Promise<DecodedSource> {
  if (typeof createImageBitmap === 'function') {
    const attempts: (ImageBitmapOptions | undefined)[] = [
      { imageOrientation: 'from-image' },
      undefined,
    ];
    for (const options of attempts) {
      try {
        const bitmap = await createImageBitmap(blob, options);
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => bitmap.close(),
        };
      } catch {
        // Try the next decode strategy.
      }
    }
  }

  let url: string | null = null;
  try {
    url = URL.createObjectURL(blob);
    const objectUrl = url;
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(decodeFailed());
      image.src = objectUrl;
    });
    if (image.naturalWidth < 1 || image.naturalHeight < 1) throw decodeFailed();
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    if (url) URL.revokeObjectURL(url);
    throw decodeFailed();
  }
}

function normalizedQuality(quality: number): number {
  if (!Number.isFinite(quality)) return DEFAULT_QUALITY;
  return Math.min(1, Math.max(0, quality));
}

function assertOutputFormat(format: ImageFormat): void {
  if (!IMAGE_FORMATS.includes(format)) {
    throw new PdfError('Choose PNG, JPG, or WebP as the output format.', 'unsupported');
  }
}

function assertDecodedSize(width: number, height: number): void {
  if (width < 1 || height < 1) {
    throw new PdfError('This image has no pixels to resize.', 'unsupported');
  }
  if (width * height > MAX_IMAGE_PIXELS) {
    throw new PdfError(
      'This image is larger than 40 megapixels. Resize it first so your browser does not run out of memory.',
      'too-large',
    );
  }
}

function assertTargetSize(width: number, height: number): void {
  if (width * height > MAX_IMAGE_PIXELS) {
    throw new PdfError(
      'That size is larger than 40 megapixels. Choose a smaller size so your browser does not run out of memory.',
      'too-large',
    );
  }
}

/** Draws the decoded source at one output size and encodes it once. */
async function encodeDecodedImage(
  decoded: DecodedSource,
  width: number,
  height: number,
  format: ImageFormat,
  quality: number,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  try {
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new PdfError('Your browser could not prepare a drawing canvas.', 'internal');
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    if (format === 'jpg') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(decoded.source, 0, 0, width, height);

    const mime = imageMime(format);
    const encoded = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, mime, format === 'png' ? undefined : normalizedQuality(quality)),
    );
    if (!encoded) {
      throw new PdfError(
        `Your browser could not save this image as ${format.toUpperCase()}.`,
        'internal',
      );
    }
    // Engines without WebP encoding silently return PNG from toBlob.
    if (encoded.type && encoded.type !== mime) {
      throw new PdfError(
        `Your browser cannot save ${format.toUpperCase()} images. Try JPG or PNG instead.`,
        'unsupported',
      );
    }
    return encoded;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Resizes an image in the browser and re-encodes it as `format`. The aspect
 * ratio from `spec` is always preserved. Transparent pixels become white in
 * JPG (which has no alpha); PNG and WebP keep transparency. Values over 100%
 * (or a larger pixel edge) upscale.
 */
export async function resizeImageBlob(
  blob: Blob,
  spec: ResizeSpec,
  format: ImageFormat,
  quality = DEFAULT_QUALITY,
): Promise<Blob> {
  assertOutputFormat(format);

  const decoded = await decodeSource(blob);
  try {
    assertDecodedSize(decoded.width, decoded.height);

    const target = resizeDimensions(decoded.width, decoded.height, spec);
    assertTargetSize(target.width, target.height);

    return await encodeDecodedImage(decoded, target.width, target.height, format, quality);
  } finally {
    decoded.release();
  }
}

export type ResizeToTargetBytesResult = {
  blob: Blob;
  bytes: number;
  targetMet: boolean;
  qualityOrScale: number;
};

/**
 * Resizes to `spec`, then re-encodes (up to 8 probes, decoding the source
 * only once) until the output fits `targetBytes`:
 *
 * - JPG/WebP: pixel dimensions stay at `spec`; quality is binary-searched
 *   from 0.95 down to 0.3. If even quality 0.3 exceeds the target, that
 *   smallest result is returned with `targetMet: false`.
 * - PNG: PNG is lossless, so quality cannot shrink it. Instead the
 *   dimensions derived from `spec` are scaled by a factor binary-searched
 *   from 1.0 down to 0.2 (aspect ratio kept). If even 0.2 exceeds the
 *   target, that smallest result is returned with `targetMet: false`.
 *
 * `qualityOrScale` in the result is the quality (JPG/WebP) or scale factor
 * (PNG) of the returned blob, which is always one that was actually encoded.
 * `onProgress`, when given, fires after every probe with that probe's size.
 */
export async function resizeImageToTargetBytes(
  blob: Blob,
  spec: ResizeSpec,
  format: ImageFormat,
  targetBytes: number,
  onProgress?: (progress: ResizeToTargetBytesProgress) => void,
): Promise<ResizeToTargetBytesResult> {
  assertOutputFormat(format);
  if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
    throw new RangeError('Choose a target size greater than zero.');
  }

  const decoded = await decodeSource(blob);
  try {
    assertDecodedSize(decoded.width, decoded.height);

    const base = resizeDimensions(decoded.width, decoded.height, spec);
    assertTargetSize(base.width, base.height);

    const isPng = format === 'png';
    const encodedByValue = new Map<number, Blob>();
    const encodeForValue = async (qualityOrScale: number): Promise<Blob> => {
      const hit = encodedByValue.get(qualityOrScale);
      if (hit) return hit;
      const width = isPng
        ? Math.max(1, Math.round(base.width * qualityOrScale))
        : base.width;
      const height = isPng
        ? Math.max(1, Math.round(base.height * qualityOrScale))
        : base.height;
      const encoded = await encodeDecodedImage(
        decoded,
        width,
        height,
        format,
        qualityOrScale,
      );
      encodedByValue.set(qualityOrScale, encoded);
      return encoded;
    };

    const search = await searchQuality(
      async (qualityOrScale) => (await encodeForValue(qualityOrScale)).size,
      targetBytes,
      {
        min: isPng ? SCALE_SEARCH_MIN : QUALITY_SEARCH_MIN,
        max: isPng ? SCALE_SEARCH_MAX : QUALITY_SEARCH_MAX,
        maxIterations: MAX_TARGET_SEARCH_ITERATIONS,
        onProgress,
      },
    );

    const resultBlob =
      encodedByValue.get(search.qualityOrScale) ??
      (await encodeForValue(search.qualityOrScale));
    return {
      blob: resultBlob,
      bytes: resultBlob.size,
      targetMet: search.targetMet,
      qualityOrScale: search.qualityOrScale,
    };
  } finally {
    decoded.release();
  }
}
