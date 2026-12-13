import type { PDFDocumentProxy } from 'pdfjs-dist';
import { PDFDocument } from 'pdf-lib';
import type { NamedBytes, PdfInput, ProgressCallback } from '@/types/pdf';
import { padNumber, safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { yieldToBrowser } from './progress';

type PdfJsModule = typeof import('pdfjs-dist');

let pdfjsPromise: Promise<PdfJsModule> | null = null;

async function getPdfjs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((module) => {
      module.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      return module;
    });
  }
  return pdfjsPromise;
}

async function openDocument(data: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = await getPdfjs();
  try {
    // pdf.js may transfer this buffer to its worker, so hand it a copy.
    return await pdfjs.getDocument({
      data: new Uint8Array(data),
      useSystemFonts: true,
      verbosity: 0,
    }).promise;
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'PasswordException') {
      throw new PdfError(
        'This PDF is password-protected. Remove the password with the app that created it, then try again.',
        'encrypted',
      );
    }
    throw new PdfError('This PDF could not be rendered. It may be damaged.', 'invalid');
  }
}

function createCanvas(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(width));
  canvas.height = Math.max(1, Math.floor(height));
  const context = canvas.getContext('2d');
  if (!context) throw new PdfError('Your browser could not create a canvas for rendering.', 'internal');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', Math.min(0.98, Math.max(0.3, quality))),
  );
  if (!blob) throw new PdfError('The rendered page could not be encoded as an image.', 'internal');
  return new Uint8Array(await blob.arrayBuffer());
}

async function renderPage(page: Awaited<ReturnType<PDFDocumentProxy['getPage']>>, scale: number) {
  const viewport = page.getViewport({ scale });
  const { canvas } = createCanvas(viewport.width, viewport.height);
  await page.render({ canvas, viewport, background: '#ffffff' }).promise;
  return { canvas, viewport };
}

export type PdfToImagesOptions = {
  /** One-based page numbers. Empty or omitted means every page. */
  pages?: number[];
  dpi: number;
  format: 'png' | 'jpeg' | 'webp';
  quality?: number;
};

/**
 * Renders selected PDF pages to PNG/JPEG bytes. Runs entirely in the browser
 * via pdf.js and a canvas.
 */
export async function renderPdfToImages(
  input: PdfInput,
  options: PdfToImagesOptions,
  onProgress?: ProgressCallback,
): Promise<NamedBytes[]> {
  const document = await openDocument(input.data);
  const total = document.numPages;
  if (!total) throw new PdfError('This PDF has no pages.', 'empty');

  let pageNumbers = options.pages?.length
    ? [...new Set(options.pages)].sort((a, b) => a - b)
    : Array.from({ length: total }, (_, index) => index + 1);

  if (pageNumbers.some((page) => !Number.isInteger(page) || page < 1 || page > total)) {
    await document.loadingTask.destroy();
    throw new RangeError(`Pages must be between 1 and ${total}.`);
  }
  if (pageNumbers.length > 300) {
    await document.loadingTask.destroy();
    throw new RangeError('Export 300 pages or fewer at a time.');
  }
  if (pageNumbers.length === 0) {
    await document.loadingTask.destroy();
    throw new RangeError('Choose at least one page to export.');
  }

  const dpi = Math.min(400, Math.max(48, Math.round(options.dpi)));
  const extension = options.format === 'png' ? 'png' : options.format === 'webp' ? 'webp' : 'jpg';
  const mime =
    options.format === 'png'
      ? 'image/png'
      : options.format === 'webp'
        ? 'image/webp'
        : 'image/jpeg';
  const base = safeBaseName(input.name);
  const outputs: NamedBytes[] = [];

  try {
    for (let index = 0; index < pageNumbers.length; index += 1) {
      const pageNumber = pageNumbers[index]!;
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const maxScale = Math.min(
        6000 / Math.max(viewport.width, viewport.height),
        Math.sqrt(40_000_000 / (viewport.width * viewport.height)),
      );
      const scale = Math.min(dpi / 72, Math.max(0.1, maxScale));

      const { canvas } = await renderPage(page, scale);
      let blob: Blob | null;
      if (mime === 'image/png') {
        blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      } else {
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(
            resolve,
            mime,
            Math.min(0.98, Math.max(0.3, options.quality ?? 0.9)),
          ),
        );
      }
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      if (!blob) throw new PdfError('A page could not be encoded as an image.', 'internal');
      outputs.push({
        name: `${base}-${padNumber(pageNumber, total)}.${extension}`,
        data: new Uint8Array(await blob.arrayBuffer()),
      });
      onProgress?.(index + 1, pageNumbers.length);
      await yieldToBrowser();
    }
  } finally {
    await document.loadingTask.destroy();
  }

  return outputs;
}

export type CompressionLevel = {
  dpi: number;
  quality: number;
};

/**
 * Re-renders each page as a JPEG and rebuilds the PDF. Effective on scans and
 * image-heavy files; text becomes non-selectable by design.
 */
export async function compressPdf(
  input: PdfInput,
  level: CompressionLevel,
  onProgress?: ProgressCallback,
): Promise<Uint8Array> {
  const document = await openDocument(input.data);
  const total = document.numPages;
  if (!total) {
    await document.loadingTask.destroy();
    throw new PdfError('This PDF has no pages.', 'empty');
  }
  if (total > 250) {
    await document.loadingTask.destroy();
    throw new RangeError('Compress 250 pages or fewer at a time. Split the PDF first.');
  }

  const dpi = Math.min(220, Math.max(60, Math.round(level.dpi)));
  const output = await PDFDocument.create();

  try {
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const maxScale = Math.min(
        4200 / Math.max(baseViewport.width, baseViewport.height),
        Math.sqrt(24_000_000 / (baseViewport.width * baseViewport.height)),
      );
      const scale = Math.min(dpi / 72, Math.max(0.1, maxScale));

      const { canvas } = await renderPage(page, scale);
      const jpeg = await canvasToJpegBytes(canvas, level.quality);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      const embedded = await output.embedJpg(jpeg);
      const outputPage = output.addPage([baseViewport.width, baseViewport.height]);
      outputPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
      onProgress?.(pageNumber, total);
      await yieldToBrowser();
    }
  } finally {
    await document.loadingTask.destroy();
  }

  output.setTitle(`${safeBaseName(input.name)} — compressed`);
  output.setAuthor('PDFNest');
  output.setCreator('PDFNest — private PDF tools');
  output.setProducer('PDFNest (pdf.js + pdf-lib)');
  output.setModificationDate(new Date());
  return output.save({ useObjectStreams: true });
}

export type CompressToTargetSizeResult = {
  bytes: Uint8Array;
  targetMet: boolean;
  quality: number;
  dpi: number;
};

/**
 * Quality ladder for target-size compression, best quality first. Note that
 * `compressPdf` clamps DPI to at most 220 and the JPEG encoder clamps quality
 * to at least 0.3, so the first and last rungs are slightly less extreme in
 * practice than the nominal values below.
 */
export const COMPRESS_TARGET_LADDER: readonly CompressionLevel[] = [
  { dpi: 250, quality: 0.82 },
  { dpi: 200, quality: 0.7 },
  { dpi: 170, quality: 0.58 },
  { dpi: 140, quality: 0.45 },
  { dpi: 115, quality: 0.34 },
  { dpi: 95, quality: 0.25 },
  { dpi: 80, quality: 0.18 },
];

/**
 * Compresses until the output is at or under `targetBytes`, walking
 * {@link COMPRESS_TARGET_LADDER} from best to smallest quality and stopping
 * at the first rung that fits. If no rung fits, the smallest (last) result is
 * returned with `targetMet: false`.
 *
 * v1 caveat: each rung re-renders every page via `compressPdf` — renders are
 * not cached across rungs — so a target that needs several rungs takes
 * proportionally longer. The 250-page cap is inherited from `compressPdf`.
 */
export async function compressPdfToTargetSize(
  input: PdfInput,
  targetBytes: number,
  onProgress?: ProgressCallback,
): Promise<CompressToTargetSizeResult> {
  if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
    throw new RangeError('Choose a target size greater than zero.');
  }

  let smallest: CompressToTargetSizeResult | null = null;
  for (const level of COMPRESS_TARGET_LADDER) {
    const bytes = await compressPdf(input, level, onProgress);
    smallest = { bytes, targetMet: false, quality: level.quality, dpi: level.dpi };
    if (bytes.byteLength <= targetBytes) {
      return { bytes, targetMet: true, quality: level.quality, dpi: level.dpi };
    }
  }

  // The ladder is non-empty, so `smallest` is always set here.
  return smallest!;
}


/**
 * Rebuilds each page as a grayscale JPEG. Like compression, this rasterises
 * the page, so selectable text and vector sharpness are lost by design.
 */
export async function grayscalePdf(
  input: PdfInput,
  onProgress?: ProgressCallback,
): Promise<Uint8Array> {
  const document = await openDocument(input.data);
  const total = document.numPages;
  if (!total) {
    await document.loadingTask.destroy();
    throw new PdfError('This PDF has no pages.', 'empty');
  }
  if (total > 250) {
    await document.loadingTask.destroy();
    throw new RangeError('Convert 250 pages or fewer at a time. Split the PDF first.');
  }

  const output = await PDFDocument.create();
  try {
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const maxScale = Math.min(
        4200 / Math.max(baseViewport.width, baseViewport.height),
        Math.sqrt(24_000_000 / (baseViewport.width * baseViewport.height)),
      );
      const scale = Math.min(150 / 72, Math.max(0.1, maxScale));
      const { canvas } = await renderPage(page, scale);

      const context = canvas.getContext('2d');
      if (!context) throw new PdfError('Your browser could not read the rendered page.', 'internal');
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = image.data;
      for (let index = 0; index < pixels.length; index += 4) {
        const luma = Math.round(
          0.299 * pixels[index]! + 0.587 * pixels[index + 1]! + 0.114 * pixels[index + 2]!,
        );
        pixels[index] = luma;
        pixels[index + 1] = luma;
        pixels[index + 2] = luma;
      }
      context.putImageData(image, 0, 0);

      const jpeg = await canvasToJpegBytes(canvas, 0.8);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      const embedded = await output.embedJpg(jpeg);
      const outputPage = output.addPage([baseViewport.width, baseViewport.height]);
      outputPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
      onProgress?.(pageNumber, total);
      await yieldToBrowser();
    }
  } finally {
    await document.loadingTask.destroy();
  }

  output.setTitle(`${safeBaseName(input.name)} — grayscale`);
  output.setAuthor('PDFNest');
  output.setCreator('PDFNest — private PDF tools');
  output.setProducer('PDFNest (pdf.js + pdf-lib)');
  output.setModificationDate(new Date());
  return output.save({ useObjectStreams: true });
}

export { openDocument as openPdfDocument, createCanvas, canvasToJpegBytes, renderPage as renderPdfPage };

