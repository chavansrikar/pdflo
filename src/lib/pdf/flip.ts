import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { MAX_TOTAL_PAGES, PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type FlipAxis = 'horizontal' | 'vertical' | 'both';

export type FlipOptions = {
  axis: FlipAxis;
};

const FLIP_AXES: readonly FlipAxis[] = ['horizontal', 'vertical', 'both'];

/**
 * Mirrors every page of a PDF and returns a new same-size PDF.
 *
 * Flipping is mirroring, not rotating: a horizontal flip swaps left and
 * right, a vertical flip swaps top and bottom, and `both` does both (which
 * looks like a 180° turn, but text is still mirrored rather than rotated).
 *
 * Each source page is embedded as vector PDF content (`embedPdf`) and drawn
 * onto a new page of exactly the same size with a negative `xScale` and/or
 * `yScale`. `width`/`height` must not be passed to `drawPage` here: pdf-lib
 * gives those precedence over the scales, which would silently cancel the
 * flip. Text stays selectable, but because pages are re-laid-out as embedded
 * content, editing tools may treat the flipped text specially.
 */
export async function flipPdf(input: PdfInput, options: FlipOptions): Promise<Uint8Array> {
  if (!FLIP_AXES.includes(options.axis)) {
    throw new RangeError('Choose horizontal, vertical, or both.');
  }
  if (!input.data?.length) {
    throw new PdfError('That file is empty. Choose a PDF with at least one page.', 'empty');
  }

  const source = await loadPdf(input.data);
  const pages = source.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');
  if (pages.length > MAX_TOTAL_PAGES) {
    throw new RangeError(`This tool handles up to ${MAX_TOTAL_PAGES} pages at once.`);
  }

  const { PDFDocument, degrees } = await loadPdfLib();
  const flipHorizontal = options.axis === 'horizontal' || options.axis === 'both';
  const flipVertical = options.axis === 'vertical' || options.axis === 'both';

  const output = await PDFDocument.create();

  // Blank pages have no content stream to embed, and pdf-lib throws when it
  // flushes one, so embed only pages that actually draw something. Blank
  // pages still get a same-size page in the output below.
  const embeddableIndices = pages
    .map((page, index) => (page.node.Contents() ? index : -1))
    .filter((index) => index >= 0);
  if (!embeddableIndices.length) {
    throw new PdfError('This PDF has no pages with content to flip.', 'empty');
  }
  const embedded = await output.embedPdf(source, embeddableIndices);
  const embeddedByIndex = new Map(embeddableIndices.map((index, at) => [index, embedded[at]!]));

  for (let index = 0; index < pages.length; index += 1) {
    const sourcePage = pages[index]!;
    const { width, height } = sourcePage.getSize();
    const outputPage = output.addPage([width, height]);

    // Keep the source page's display rotation on the output page. On a page
    // rotated 90° or 270°, the viewer's left/right runs along the embedded
    // page's bottom/top, so the displayed flip axes swap in embedded space.
    const angle = ((sourcePage.getRotation().angle % 360) + 360) % 360;
    const normalized = Math.round(angle / 90) * 90;
    const swapped = normalized === 90 || normalized === 270;
    if (angle) outputPage.setRotation(degrees(angle));

    const embeddedPage = embeddedByIndex.get(index);
    if (!embeddedPage) continue;

    const flipX = swapped ? flipVertical : flipHorizontal;
    const flipY = swapped ? flipHorizontal : flipVertical;
    outputPage.drawPage(embeddedPage, {
      x: flipX ? width : 0,
      y: flipY ? height : 0,
      xScale: (flipX ? -1 : 1) * (width / embeddedPage.width),
      yScale: (flipY ? -1 : 1) * (height / embeddedPage.height),
    });
  }

  return sealPdf(output, `${safeBaseName(input.name)} — flipped`);
}
