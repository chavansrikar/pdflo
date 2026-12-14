import type { PdfInput, ProgressCallback } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdfLib } from './pdf-lib-lazy';
import { yieldToBrowser } from './progress';
import { sealPdf } from './io';
import {
  canvasToJpegBytes,
  createCanvas,
  openPdfDocument,
  renderPdfPage,
} from './render';

/**
 * Caps mirrored from `grayscalePdf`/`invertPdf` in `./render`: deskew at most
 * 250 pages, never render wider/taller than 4200 px or more than 24 megapixels
 * per page, and clamp the render scale to 200 DPI.
 */
export const DESKEW_MAX_PAGES = 250;
export const DESKEW_MAX_DIMENSION_PX = 4200;
export const DESKEW_MAX_PIXELS = 24_000_000;
export const DESKEW_DPI = 200;
export const DESKEW_JPEG_QUALITY = 0.9;
/** Longest edge of the downscaled copy used only to *measure* skew. */
export const DESKEW_SCORE_MAX_DIMENSION_PX = 700;

export type AngleScore = {
  /** Correction angle in degrees: rotate the page by this much to straighten it. */
  angle: number;
  /** Variance of the row projection profile; higher means better aligned. */
  score: number;
};

/**
 * Resolves the per-pixel channel count for `gray`. A buffer of exactly
 * `w * h` is single-channel grayscale; `w * h * 4` is treated as RGBA and
 * `w * h * 3` as RGB (both reduced to luma). Anything else falls back to
 * single-channel and reads are bounds-checked.
 */
function channelCount(gray: Uint8ClampedArray, w: number, h: number): number {
  const pixels = w * h;
  if (pixels <= 0) return 1;
  const channels = gray.length / pixels;
  if (channels === 1 || channels === 3 || channels === 4) return channels;
  return 1;
}

function lumaAt(gray: Uint8ClampedArray, pixelIndex: number, channels: number): number {
  const offset = pixelIndex * channels;
  if (channels === 1) return gray[offset] ?? 255;
  const r = gray[offset] ?? 0;
  const g = gray[offset + 1] ?? 0;
  const b = gray[offset + 2] ?? 0;
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
}

/**
 * Otsu threshold over the luma histogram. Returns 0 for a flat image (every
 * between-class variance is 0), so a blank white page binarizes to "nothing
 * dark" instead of everything dark.
 */
function otsuThreshold(gray: Uint8ClampedArray, w: number, h: number, channels: number): number {
  const histogram = new Float64Array(256);
  const total = w * h;
  for (let pixel = 0; pixel < total; pixel += 1) {
    histogram[Math.round(lumaAt(gray, pixel, channels))]! += 1;
  }
  let sum = 0;
  for (let value = 0; value < 256; value += 1) sum += value * histogram[value]!;

  let sumBackground = 0;
  let weightBackground = 0;
  let bestVariance = -1;
  let threshold = 0;
  for (let value = 0; value < 256; value += 1) {
    weightBackground += histogram[value]!;
    if (weightBackground === 0) continue;
    const weightForeground = total - weightBackground;
    if (weightForeground === 0) break;
    sumBackground += value * histogram[value]!;
    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sum - sumBackground) / weightForeground;
    const variance =
      weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;
    if (variance > bestVariance) {
      bestVariance = variance;
      threshold = value;
    }
  }
  return threshold;
}

/**
 * Scores candidate correction angles with a projection-profile variance.
 *
 * For each trial angle the (binarized) image is sampled through the inverse
 * rotation — nearest neighbor, no canvas — and ink pixels are counted per
 * destination row. When the trial angle straightens the text, ink piles into
 * a few rows and the profile variance peaks; a still-tilted page smears ink
 * across rows and scores low.
 *
 * Sign convention: `angle` is the correction to *apply*. A page whose lines
 * slope down to the right (visually rotated +3°) scores best at `angle ≈ -3`.
 * Out-of-frame samples count as white (no ink).
 */
export function scoreAngles(
  gray: Uint8ClampedArray,
  w: number,
  h: number,
  angles: readonly number[],
): AngleScore[] {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) {
    throw new RangeError('Image width and height must be positive.');
  }
  if (!gray || gray.length < w * h) {
    throw new RangeError('Grayscale buffer is smaller than width × height.');
  }
  const channels = channelCount(gray, w, h);
  const threshold = otsuThreshold(gray, w, h, channels);
  const centerX = (w - 1) / 2;
  const centerY = (h - 1) / 2;

  return angles.map((angle) => {
    const radians = (angle * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const profile = new Float64Array(h);

    for (let destY = 0; destY < h; destY += 1) {
      const dy = destY - centerY;
      // Destination row offset rotated back into source coordinates; the
      // per-column walk then only adds the cos/sin column terms.
      const rowX = centerX + sin * dy;
      const rowY = centerY + cos * dy;
      let ink = 0;
      for (let destX = 0; destX < w; destX += 1) {
        const dx = destX - centerX;
        const srcX = Math.round(rowX + cos * dx);
        if (srcX < 0 || srcX >= w) continue;
        const srcY = Math.round(rowY - sin * dx);
        if (srcY < 0 || srcY >= h) continue;
        const luma = lumaAt(gray, srcY * w + srcX, channels);
        if (luma <= threshold) ink += 1;
      }
      profile[destY] = ink;
    }

    let total = 0;
    for (const count of profile) total += count;
    const mean = total / h;
    let squaredDeviation = 0;
    for (const count of profile) squaredDeviation += (count - mean) ** 2;
    return { angle, score: squaredDeviation / h };
  });
}

/**
 * Picks the highest-scoring angle, preferring the smallest correction on
 * ties (so a blank page, where every score is 0, reports 0° instead of the
 * first trial angle).
 */
function pickBest(scores: readonly AngleScore[]): AngleScore {
  let best = scores[0]!;
  for (const candidate of scores) {
    const clearlyBetter = candidate.score > best.score + 1e-9;
    const tieButStraighter =
      Math.abs(candidate.score - best.score) <= 1e-9 &&
      Math.abs(candidate.angle) < Math.abs(best.angle);
    if (clearlyBetter || tieButStraighter) best = candidate;
  }
  return best;
}

/**
 * Finds the correction angle (degrees, range ±`maxAngle`, default ±10°) that
 * best straightens `gray`: a coarse 0.5° sweep followed by a 0.1° refinement
 * around the winner. Returns `{ angle: 0, score: 0 }` for a blank image.
 */
export function bestDeskewAngle(
  gray: Uint8ClampedArray,
  w: number,
  h: number,
  maxAngle = 10,
): AngleScore {
  const limit = Number.isFinite(maxAngle)
    ? Math.min(45, Math.max(0, Math.round(maxAngle * 10) / 10))
    : 10;
  if (limit === 0) return scoreAngles(gray, w, h, [0])[0]!;

  const coarseStep = 0.5;
  const coarseCount = Math.round(limit / coarseStep);
  const coarseAngles: number[] = [];
  for (let index = -coarseCount; index <= coarseCount; index += 1) {
    coarseAngles.push(index * coarseStep);
  }
  const coarseBest = pickBest(scoreAngles(gray, w, h, coarseAngles));

  const fineStep = 0.1;
  const from = Math.max(-limit, coarseBest.angle - coarseStep);
  const to = Math.min(limit, coarseBest.angle + coarseStep);
  const fineAngles: number[] = [];
  const startIndex = Math.ceil(from / fineStep - 1e-9);
  const endIndex = Math.floor(to / fineStep + 1e-9);
  for (let index = startIndex; index <= endIndex; index += 1) {
    fineAngles.push(Math.round(index * fineStep * 10) / 10);
  }
  const fineBest = pickBest(scoreAngles(gray, w, h, fineAngles));

  // A blank (or uniformly scored) page must not be rotated to ±maxAngle by a
  // tie-break accident: only accept a non-zero correction when it strictly
  // beats doing nothing.
  if (fineBest.score <= 0) return { angle: 0, score: fineBest.score };
  const zeroScore = fineBest.angle === 0 ? fineBest.score : scoreAngles(gray, w, h, [0])[0]!.score;
  if (fineBest.score <= zeroScore + 1e-9 && Math.abs(fineBest.angle) > 0) {
    // pickBest already prefers 0° on exact ties, so reaching here means the
    // winner only matched 0° within tolerance after refinement rounding.
    return { angle: 0, score: zeroScore };
  }
  return fineBest;
}

export type DeskewOptions = {
  /** Largest correction to consider, in degrees (clamped 0–45, default 10). */
  maxAngle?: number;
  /** Render resolution for the rebuilt pages (clamped 60–220, default 200). */
  dpi?: number;
  /** JPEG quality for rebuilt pages (clamped 0.3–0.98, default 0.9). */
  quality?: number;
};

export type DeskewPageAngle = {
  /** One-based page number. */
  page: number;
  /** Correction applied to this page, in degrees. */
  angle: number;
  /** Projection-profile variance score at the chosen angle. */
  score: number;
};

export type DeskewResult = {
  bytes: Uint8Array;
  angles: DeskewPageAngle[];
};

export type RebuiltJpegPage = {
  jpeg: Uint8Array;
  /** Output page width in PDF points (1/72"). */
  w: number;
  /** Output page height in PDF points (1/72"). */
  h: number;
};

/**
 * Rebuilds a PDF from already-rotated JPEG pages, one image per page sized to
 * fill its page. This is the shared tail of the deskew pipeline (and is
 * usable on its own): the output is image-only, so text is not selectable.
 *
 * `input` supplies the base name used in the document title.
 */
export async function rebuildWithJpegs(
  pages: readonly RebuiltJpegPage[],
  input: PdfInput,
): Promise<Uint8Array> {
  if (!pages.length) {
    throw new RangeError('There are no pages to rebuild.');
  }
  const { PDFDocument } = await loadPdfLib();
  const output = await PDFDocument.create();
  for (const page of pages) {
    if (!page.jpeg?.byteLength) {
      throw new RangeError('A rebuilt page is missing its image data.');
    }
    if (!Number.isFinite(page.w) || !Number.isFinite(page.h) || page.w <= 0 || page.h <= 0) {
      throw new RangeError('Rebuilt page sizes must be positive.');
    }
    const embedded = await output.embedJpg(page.jpeg);
    const outputPage = output.addPage([page.w, page.h]);
    outputPage.drawImage(embedded, { x: 0, y: 0, width: page.w, height: page.h });
  }
  return sealPdf(output, `${safeBaseName(input.name)} — deskewed`);
}

/**
 * Extracts a single-channel luma buffer from a downscaled copy of `source`,
 * sized for scoring. Returns the buffer plus its dimensions.
 */
function scoringGray(source: HTMLCanvasElement): { gray: Uint8ClampedArray; w: number; h: number } {
  const longest = Math.max(source.width, source.height);
  const scale = longest > DESKEW_SCORE_MAX_DIMENSION_PX
    ? DESKEW_SCORE_MAX_DIMENSION_PX / longest
    : 1;
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const { canvas, context } = createCanvas(w, h);
  context.drawImage(source, 0, 0, w, h);
  const image = context.getImageData(0, 0, w, h);
  const gray = new Uint8ClampedArray(w * h);
  const pixels = image.data;
  for (let pixel = 0; pixel < w * h; pixel += 1) {
    const offset = pixel * 4;
    gray[pixel] = Math.round(
      0.299 * pixels[offset]! + 0.587 * pixels[offset + 1]! + 0.114 * pixels[offset + 2]!,
    );
  }
  canvas.width = 0;
  canvas.height = 0;
  return { gray, w, h };
}

/**
 * Straightens skewed scan pages: each page is rendered, measured with the
 * projection-profile scorer on a downscaled copy, rotated by the detected
 * correction on a canvas sized to the rotated bounding box (so no content
 * is cropped — the page gains white margin where the rotation reaches), and
 * rebuilt as a JPEG page via {@link rebuildWithJpegs}.
 *
 * Honest trade-off: the output is rebuilt as images. Text stops being
 * selectable/searchable and vector sharpness is lost, exactly like the
 * flatten/compress tools. Pages that measure as already straight are still
 * rebuilt (re-encoded, unrotated) so page count and order are preserved.
 *
 * Browser-only: rendering needs pdf.js, a canvas, and the DOM.
 */
export async function deskewPdf(
  input: PdfInput,
  options?: DeskewOptions,
  onProgress?: ProgressCallback,
): Promise<DeskewResult> {
  // Throw before touching pdf.js/canvas so empty inputs fail cleanly (and
  // are testable in Node, where the render path is unavailable).
  if (!input.data || input.data.byteLength === 0) {
    throw new PdfError('This PDF is empty.', 'empty');
  }

  const maxAngle = options?.maxAngle ?? 10;
  const dpi = Math.min(220, Math.max(60, Math.round(options?.dpi ?? DESKEW_DPI)));
  const quality = Math.min(0.98, Math.max(0.3, options?.quality ?? DESKEW_JPEG_QUALITY));

  const document = await openPdfDocument(input.data);
  const total = document.numPages;
  if (!total) {
    await document.loadingTask.destroy();
    throw new PdfError('This PDF has no pages.', 'empty');
  }
  if (total > DESKEW_MAX_PAGES) {
    await document.loadingTask.destroy();
    throw new RangeError('Deskew 250 pages or fewer at a time. Split the PDF first.');
  }

  const rebuilt: RebuiltJpegPage[] = [];
  const angles: DeskewPageAngle[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const maxScale = Math.min(
        DESKEW_MAX_DIMENSION_PX / Math.max(baseViewport.width, baseViewport.height),
        Math.sqrt(DESKEW_MAX_PIXELS / (baseViewport.width * baseViewport.height)),
      );
      const scale = Math.min(dpi / 72, Math.max(0.1, maxScale));
      const { canvas } = await renderPdfPage(page, scale);

      const { gray, w: scoreW, h: scoreH } = scoringGray(canvas);
      const best = bestDeskewAngle(gray, scoreW, scoreH, maxAngle);
      angles.push({ page: pageNumber, angle: best.angle, score: best.score });

      const radians = (best.angle * Math.PI) / 180;
      const cos = Math.abs(Math.cos(radians));
      const sin = Math.abs(Math.sin(radians));
      const rotatedW = Math.max(1, Math.ceil(canvas.width * cos + canvas.height * sin));
      const rotatedH = Math.max(1, Math.ceil(canvas.width * sin + canvas.height * cos));
      const { canvas: rotated, context } = createCanvas(rotatedW, rotatedH);
      context.translate(rotatedW / 2, rotatedH / 2);
      context.rotate(radians);
      context.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
      const jpeg = await canvasToJpegBytes(rotated, quality);
      rotated.width = 0;
      rotated.height = 0;
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      // Canvas pixels map back to points at the render scale (the scale-1
      // viewport is in points), so a straightened page keeps its original
      // physical size plus the margin its rotation bounding box needs.
      rebuilt.push({
        jpeg,
        w: rotatedW / scale,
        h: rotatedH / scale,
      });
      onProgress?.(pageNumber, total);
      await yieldToBrowser();
    }
  } finally {
    await document.loadingTask.destroy();
  }

  const bytes = await rebuildWithJpegs(rebuilt, input);
  return { bytes, angles };
}
