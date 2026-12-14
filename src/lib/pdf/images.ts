import type { PDFImage } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { sealPdf } from './io';
import { yieldToBrowser } from './progress';

export type ImageMime = 'image/jpeg' | 'image/png';

export type ImageInput = PdfInput & {
  mime: ImageMime;
};

export type ImagesToPdfOptions = {
  pageSize: 'fit' | 'a4' | 'letter';
  orientation: 'auto' | 'portrait' | 'landscape';
  margin: number;
};

const A4: [number, number] = [595.28, 841.89];
const LETTER: [number, number] = [612, 792];
const MAX_PAGE_POINTS = 14400;

function assertImageSignature(data: Uint8Array, mime: ImageMime, name: string): void {
  const jpeg = data[0] === 0xff && data[1] === 0xd8;
  const png = data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47;
  if ((mime === 'image/jpeg' && !jpeg) || (mime === 'image/png' && !png)) {
    throw new PdfError(`“${name}” does not look like a valid ${mime === 'image/png' ? 'PNG' : 'JPEG'}.`, 'invalid');
  }
}

/**
 * Embeds images as pages. JPEG and PNG data is stored as-is, so there is no
 * additional quality loss. WebP and other formats should be converted to JPEG
 * in the browser before calling this.
 */
export async function imagesToPdf(images: ImageInput[], options: ImagesToPdfOptions): Promise<Uint8Array> {
  if (!images.length) throw new RangeError('Add at least one image.');
  if (images.length > 100) throw new RangeError('Create PDFs from 100 images or fewer at a time.');

  const margin = Math.min(144, Math.max(0, Math.round(options.margin)));
  const { PDFDocument } = await loadPdfLib();
  const document = await PDFDocument.create();

  for (const image of images) {
    await yieldToBrowser();
    if (!image.mime || (image.mime !== 'image/jpeg' && image.mime !== 'image/png')) {
      throw new PdfError(`“${image.name}” is not a JPEG or PNG image.`, 'unsupported');
    }
    assertImageSignature(image.data, image.mime, image.name);

    let embedded: PDFImage;
    try {
      embedded = image.mime === 'image/png' ? await document.embedPng(image.data) : await document.embedJpg(image.data);
    } catch {
      throw new PdfError(`“${image.name}” could not be embedded. It may be damaged.`, 'invalid');
    }

    if (embedded.width * embedded.height > 100_000_000) {
      throw new PdfError(`“${image.name}” has too many pixels to process safely. Resize it first.`, 'too-large');
    }

    let pageWidth: number;
    let pageHeight: number;

    if (options.pageSize === 'fit') {
      pageWidth = Math.min(MAX_PAGE_POINTS, embedded.width * 0.75 + margin * 2);
      pageHeight = Math.min(MAX_PAGE_POINTS, embedded.height * 0.75 + margin * 2);
    } else {
      const [portraitWidth, portraitHeight] = options.pageSize === 'a4' ? A4 : LETTER;
      const landscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && embedded.width > embedded.height);
      pageWidth = landscape ? portraitHeight : portraitWidth;
      pageHeight = landscape ? portraitWidth : portraitHeight;
    }

    const page = document.addPage([pageWidth, pageHeight]);
    const availableWidth = pageWidth - margin * 2;
    const availableHeight = pageHeight - margin * 2;
    if (availableWidth <= 0 || availableHeight <= 0) {
      throw new RangeError('The margin is larger than the page. Choose a smaller margin.');
    }

    const scale = Math.min(availableWidth / embedded.width, availableHeight / embedded.height);
    const drawWidth = embedded.width * scale;
    const drawHeight = embedded.height * scale;

    page.drawImage(embedded, {
      x: (pageWidth - drawWidth) / 2,
      y: (pageHeight - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    });
  }

  const title =
    images.length === 1 ? `${safeBaseName(images[0]!.name)}.pdf` : `Images to PDF (${images.length} pages)`;
  return sealPdf(document, title);
}
