import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { NamedBytes, PdfInput, ProgressCallback } from '@/types/pdf';
import { padNumber, safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { yieldToBrowser } from './progress';
import './promise-try-polyfill';

type PdfJsModule = typeof import('pdfjs-dist');
type PageProxy = PDFPageProxy;

type ImageObject = {
  width?: number;
  height?: number;
  kind?: number;
  data?: Uint8ClampedArray | Uint8Array;
  bitmap?: ImageBitmap;
};

export type ExtractImagesOptions = {
  /** One-based page numbers. Omit for every page. */
  pages?: number[];
  format: 'png' | 'jpeg';
  /** JPEG quality, 0.5–0.95. Ignored for PNG. */
  quality?: number;
  /** DPI used only when a page has no extractable embedded image. */
  fallbackDpi?: number;
};

const MAX_PAGES = 100;
const MAX_IMAGES_PER_PAGE = 40;
const MAX_PIXELS = 24_000_000;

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

async function openDocument(data: Uint8Array): Promise<{ document: PDFDocumentProxy; pdfjs: PdfJsModule }> {
  const pdfjs = await getPdfjs();
  try {
    // pdf.js can transfer the buffer to its worker, so hand it a copy.
    const task = pdfjs.getDocument({ data: new Uint8Array(data), useSystemFonts: true, verbosity: 0 });
    return { document: await task.promise, pdfjs };
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'PasswordException') {
      throw new PdfError(
        'This PDF is password-protected. Remove the password with the app that created it, then try again.',
        'encrypted',
      );
    }
    throw new PdfError('This PDF could not be read. It may be damaged.', 'invalid');
  }
}

type ObjectPool = { has(id: string): boolean; get(id: string, callback?: Function, onError?: Function): unknown };

function resolveObject(pool: ObjectPool, id: string): Promise<ImageObject | null> {
  try {
    if (pool.has(id)) return Promise.resolve((pool.get(id) as ImageObject) ?? null);
    return new Promise<ImageObject | null>((resolve) => {
      pool.get(
        id,
        (data: ImageObject) => resolve(data ?? null),
        () => resolve(null),
      );
    });
  } catch {
    return Promise.resolve(null);
  }
}

/** Convert a pdf.js image object to PNG or JPEG bytes using a canvas. */
async function encodeImage(
  image: ImageObject,
  format: 'png' | 'jpeg',
  quality: number,
): Promise<Uint8Array | null> {
  const width = Math.floor(image.width ?? 0);
  const height = Math.floor(image.height ?? 0);
  if (!width || !height || width * height > MAX_PIXELS) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return null;

  try {
    if (format === 'jpeg') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
    }

    if (image.bitmap) {
      context.drawImage(image.bitmap, 0, 0);
    } else if (image.data) {
      const source = image.data;
      if (image.kind === 3) {
        // RGBA, 4 bytes per pixel.
        if (source.length < width * height * 4) return null;
        const rgba = new Uint8ClampedArray(width * height * 4);
        rgba.set(source.subarray(0, rgba.length));
        context.putImageData(new ImageData(rgba, width, height), 0, 0);
      } else if (image.kind === 2) {
        // RGB, 3 bytes per pixel.
        if (source.length < width * height * 3) return null;
        const rgba = new Uint8ClampedArray(width * height * 4);
        for (let pixel = 0; pixel < width * height; pixel += 1) {
          rgba[pixel * 4] = source[pixel * 3]!;
          rgba[pixel * 4 + 1] = source[pixel * 3 + 1]!;
          rgba[pixel * 4 + 2] = source[pixel * 3 + 2]!;
          rgba[pixel * 4 + 3] = 255;
        }
        context.putImageData(new ImageData(rgba, width, height), 0, 0);
      } else if (image.kind === 1) {
        // Packed 1-bit grayscale, most significant bit first.
        const rgba = new Uint8ClampedArray(width * height * 4);
        for (let pixel = 0; pixel < width * height; pixel += 1) {
          const byte = source[pixel >> 3] ?? 0;
          const value = (byte >> (7 - (pixel & 7))) & 1 ? 0 : 255;
          rgba[pixel * 4] = value;
          rgba[pixel * 4 + 1] = value;
          rgba[pixel * 4 + 2] = value;
          rgba[pixel * 4 + 3] = 255;
        }
        context.putImageData(new ImageData(rgba, width, height), 0, 0);
      } else {
        return null;
      }
    } else {
      return null;
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(
        resolve,
        format === 'png' ? 'image/png' : 'image/jpeg',
        format === 'jpeg' ? Math.min(0.95, Math.max(0.5, quality)) : undefined,
      ),
    );
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  } catch {
    return null;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function renderPageFallback(page: PageProxy, dpi: number): Promise<Uint8Array | null> {
  const viewport = page.getViewport({ scale: 1 });
  const scale = Math.min(
    4000 / Math.max(viewport.width, viewport.height),
    Math.sqrt(MAX_PIXELS / Math.max(1, viewport.width * viewport.height)),
    Math.max(0.2, dpi / 72),
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width * scale));
  canvas.height = Math.max(1, Math.floor(viewport.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return null;
  try {
    await page.render({ canvas, viewport: page.getViewport({ scale }), background: '#ffffff' }).promise;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  } catch {
    return null;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Best-effort extraction of embedded image XObjects. Tiled, masked, and CMYK
 * images may be reassembled into several files or skipped; pages with no
 * extractable image are rendered instead so the results are still useful.
 * Everything runs in the browser with pdf.js and a canvas.
 */
export async function extractEmbeddedImages(
  input: PdfInput,
  options: ExtractImagesOptions,
  onProgress?: ProgressCallback,
): Promise<NamedBytes[]> {
  const { document, pdfjs } = await openDocument(input.data);
  const total = document.numPages;
  if (!total) {
    await document.loadingTask.destroy();
    throw new PdfError('This PDF has no pages.', 'empty');
  }

  const pageNumbers = options.pages?.length
    ? [...new Set(options.pages.filter((page) => Number.isInteger(page) && page >= 1 && page <= total))]
    : Array.from({ length: total }, (_, index) => index + 1);
  if (!pageNumbers.length) {
    await document.loadingTask.destroy();
    throw new RangeError(`Choose pages between 1 and ${total}.`);
  }
  if (pageNumbers.length > MAX_PAGES) {
    await document.loadingTask.destroy();
    throw new RangeError(`Extract images from ${MAX_PAGES} pages or fewer at a time.`);
  }

  const base = safeBaseName(input.name);
  const outputs: NamedBytes[] = [];
  const extension = options.format === 'png' ? 'png' : 'jpg';

  try {
    for (let index = 0; index < pageNumbers.length; index += 1) {
      const pageNumber = pageNumbers[index]!;
      const page = await document.getPage(pageNumber);
      const operatorList = await page.getOperatorList();
      const ids = new Set<string>();
      const sharedIds = new Set<string>();
      const inline: ImageObject[] = [];

      for (let at = 0; at < operatorList.fnArray.length; at += 1) {
        const fn = operatorList.fnArray[at]!;
        const args = operatorList.argsArray[at] ?? [];
        const addId = (candidate: unknown): void => {
          if (typeof candidate !== 'string' || !candidate) return;
          if (candidate.startsWith('g_')) sharedIds.add(candidate);
          else ids.add(candidate);
        };
        if (fn === pdfjs.OPS.dependency) {
          for (const dependency of args as unknown[]) addId(dependency);
        } else if (fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintImageXObjectRepeat) {
          addId(args[0]);
        } else if (fn === pdfjs.OPS.paintInlineImageXObject || fn === pdfjs.OPS.paintInlineImageXObjectGroup) {
          if (args[0] && typeof args[0] === 'object') inline.push(args[0] as ImageObject);
        }
      }

      const resolved = await Promise.all([
        ...[...ids].map((id) => resolveObject(page.objs, id)),
        ...[...sharedIds].map((id) => resolveObject(page.commonObjs, id)),
      ]);
      const images = [...resolved.filter((image): image is ImageObject => Boolean(image)), ...inline];
      let extracted = 0;

      for (const image of images.slice(0, MAX_IMAGES_PER_PAGE)) {
        const bytes = await encodeImage(image, options.format, options.quality ?? 0.9);
        if (!bytes) continue;
        extracted += 1;
        outputs.push({
          name: `${base}-p${padNumber(pageNumber, total)}-img${padNumber(extracted, Math.min(images.length, MAX_IMAGES_PER_PAGE))}.${extension}`,
          data: bytes,
        });
      }

      if (!extracted) {
        const fallback = await renderPageFallback(page, options.fallbackDpi ?? 150);
        if (fallback) {
          outputs.push({ name: `${base}-p${padNumber(pageNumber, total)}-page.png`, data: fallback });
        }
      }

      page.cleanup();
      onProgress?.(index + 1, pageNumbers.length);
      await yieldToBrowser();
    }
  } finally {
    await document.loadingTask.destroy();
  }

  if (!outputs.length) {
    throw new PdfError(
      'No images could be extracted from these pages. Try PDF to JPG to export the rendered pages instead.',
      'unsupported',
    );
  }
  return outputs;
}
