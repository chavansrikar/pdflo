import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { canvasToJpegBytes, openPdfDocument, renderPdfPage } from '@/lib/pdf/render';
import { buildPptxFromImages, type PptxSlideImage } from './pptx-writer';

export type PdfToPptxOptions = {
  dpi?: number;
  onProgress?: (done: number, total: number) => void;
};

const MAX_PPTX_PAGES = 300;

async function loadTemplate(): Promise<Uint8Array> {
  if (typeof fetch !== 'function') {
    throw new PdfError('This browser cannot load the slide template.', 'internal');
  }

  const response = await fetch('/templates/sheaf-16x9.pptx');
  if (!response.ok) {
    throw new PdfError(
      'The slide template could not be loaded. Reload the page and try again.',
      'internal',
    );
  }
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Renders each PDF page and places it on a 16:9 slide. Pages become images, so
 * the deck is faithful visually but its text is not editable or searchable.
 */
export async function pdfToPptx(
  input: PdfInput,
  options?: PdfToPptxOptions,
): Promise<Uint8Array> {
  const document = await openPdfDocument(input.data);
  const total = document.numPages;

  if (!total) {
    await document.loadingTask.destroy();
    throw new PdfError('This PDF has no pages.', 'empty');
  }
  if (total > MAX_PPTX_PAGES) {
    await document.loadingTask.destroy();
    throw new RangeError(
      `Convert ${MAX_PPTX_PAGES} pages or fewer at a time. Split the PDF first.`,
    );
  }

  const dpi = Math.min(220, Math.max(96, Math.round(options?.dpi ?? 150)));
  const slides: PptxSlideImage[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const maxScale = Math.min(
        6000 / Math.max(viewport.width, viewport.height),
        Math.sqrt(40_000_000 / (viewport.width * viewport.height)),
      );
      const scale = Math.min(dpi / 72, Math.max(0.1, maxScale));

      const { canvas } = await renderPdfPage(page, scale);
      const jpeg = await canvasToJpegBytes(canvas, 0.88);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      slides.push({ data: jpeg, mime: 'image/jpeg' });
      options?.onProgress?.(pageNumber, total);
    }
  } finally {
    await document.loadingTask.destroy();
  }

  const template = await loadTemplate();
  return buildPptxFromImages(slides, template);
}
