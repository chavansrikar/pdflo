import type { PdfInput } from '@/types/pdf';
import { compressPdf } from './render';

export type FlattenOptions = { dpi?: number; quality?: number };

/**
 * Rasterizes every page and rebuilds the PDF. This flattens form fields,
 * annotations, and links into the page image, but text stops being selectable.
 * The rendering pipeline is browser-only (pdf.js + canvas).
 */
export async function flattenPdf(
  input: PdfInput,
  options?: FlattenOptions,
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  const dpi = options?.dpi ?? 150;
  const quality = options?.quality ?? 0.85;

  if (!Number.isFinite(dpi) || dpi <= 0) {
    throw new RangeError('Choose a DPI of 1 or more.');
  }
  if (!Number.isFinite(quality) || quality <= 0 || quality > 1) {
    throw new RangeError('Choose a JPEG quality between 0 and 1.');
  }

  return compressPdf(input, { dpi, quality }, onProgress);
}
