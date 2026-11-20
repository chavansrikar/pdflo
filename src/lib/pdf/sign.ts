import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { loadPdf, sealPdf } from './io';
import { PdfError } from './errors';

export type SignaturePlacement =
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'top-left'
  | 'top-center'
  | 'top-right';

export type SignaturePages = 'first' | 'last' | 'all';

export type SignOptions = {
  /** Transparent PNG data URL drawn by the user. */
  imageDataUrl: string;
  pages: SignaturePages;
  placement: SignaturePlacement;
  /** Width as a fraction of the page width (0.1–0.6). */
  widthRatio: number;
  margin: number;
};

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const match = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  if (!match) throw new RangeError('Draw a signature before signing.');
  const binary = atob(match[1]!);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Places a transparent signature image on one or more pages. */
export async function signPdf(input: PdfInput, options: SignOptions): Promise<Uint8Array> {
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');

  const png = await document.embedPng(dataUrlToBytes(options.imageDataUrl));
  const margin = Math.min(160, Math.max(8, Math.round(options.margin)));
  const widthRatio = Math.min(0.6, Math.max(0.08, options.widthRatio));

  let targets = pages;
  if (options.pages === 'first') targets = pages.slice(0, 1);
  if (options.pages === 'last') targets = pages.slice(-1);

  for (const page of targets) {
    const { width, height } = page.getSize();
    const drawWidth = Math.min(width * widthRatio, 320);
    const drawHeight = (png.height / png.width) * drawWidth;
    const maxHeight = height * 0.3;
    const finalWidth = drawHeight > maxHeight ? (maxHeight * png.width) / png.height : drawWidth;
    const finalHeight = (png.height / png.width) * finalWidth;

    let x = margin;
    if (options.placement.endsWith('center')) x = (width - finalWidth) / 2;
    if (options.placement.endsWith('right')) x = width - margin - finalWidth;

    const y = options.placement.startsWith('top')
      ? height - margin - finalHeight
      : margin;

    page.drawImage(png, {
      x: Math.max(0, x),
      y: Math.max(0, y),
      width: finalWidth,
      height: finalHeight,
    });
  }

  return sealPdf(document, `${safeBaseName(input.name)} — signed`);
}
