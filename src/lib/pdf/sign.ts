import type { PdfInput } from '@/types/pdf';
import type { PDFImage } from 'pdf-lib';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type SignaturePlacement = {
  /** One-based page number. */
  page: number;
  /** Distance from the left edge, as a fraction of page width (top-left anchor). */
  xPct: number;
  /** Distance from the top edge, as a fraction of page height (top-left anchor). */
  yPct: number;
  /** Signature width as a fraction of page width. */
  widthPct: number;
};

export type SignOptions = {
  signaturePng: Uint8Array;
  placements: SignaturePlacement[];
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function assertPng(data: Uint8Array): void {
  if (data.length < 24 || PNG_SIGNATURE.some((byte, index) => data[index] !== byte)) {
    throw new PdfError('The signature is not a valid PNG image. Draw a signature again or choose another PNG.', 'invalid');
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Draws a visible signature image onto one or more pages. This is a normal
 * page image, not a certificate-based digital signature; it does not bind the
 * signer's identity or detect later edits.
 */
export async function signPdf(input: PdfInput, options: SignOptions): Promise<Uint8Array> {
  assertPng(options.signaturePng);
  if (!Array.isArray(options.placements) || options.placements.length === 0) {
    throw new PdfError('Place the signature on at least one page before signing.', 'empty');
  }

  const document = await loadPdf(input.data);
  const pageCount = document.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  let image: PDFImage;
  try {
    image = await document.embedPng(options.signaturePng);
  } catch {
    throw new PdfError('The signature image could not be embedded. Choose a different PNG.', 'invalid');
  }

  for (const placement of options.placements) {
    if (!Number.isInteger(placement.page) || placement.page < 1 || placement.page > pageCount) {
      throw new RangeError(`Signature page ${placement.page} is outside this ${pageCount}-page PDF.`);
    }
    if (
      !Number.isFinite(placement.xPct) ||
      !Number.isFinite(placement.yPct) ||
      !Number.isFinite(placement.widthPct) ||
      placement.xPct < 0 ||
      placement.xPct > 1 ||
      placement.yPct < 0 ||
      placement.yPct > 1 ||
      placement.widthPct < 0.02 ||
      placement.widthPct > 0.8
    ) {
      throw new RangeError('Signature placement must sit inside the page with a width between 2% and 80%.');
    }

    const page = document.getPage(placement.page - 1);
    const { width: pageWidth, height: pageHeight } = page.getSize();
    const width = clamp(placement.widthPct * pageWidth, 12, pageWidth);
    const height = Math.min(pageHeight, width * (image.height / image.width));
    const x = clamp(placement.xPct * pageWidth, 0, Math.max(0, pageWidth - width));
    const top = placement.yPct * pageHeight;
    const y = clamp(pageHeight - top - height, 0, Math.max(0, pageHeight - height));

    page.drawImage(image, { x, y, width, height });
  }

  return sealPdf(document, `${safeBaseName(input.name)} — signed`);
}
