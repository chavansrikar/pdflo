import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { loadPdf, pruneUnreachableObjects, sanitizeWinAnsiText, sealPdf } from './io';
import { parseHexColor } from './color';
import { MAX_TOTAL_PAGES, PdfError } from './errors';
import { visiblePageBox, type PagePlacementBox } from './annotate';

export type PageSelection = number[] | 'all';

function validateSelection(selection: PageSelection, pageCount: number): number[] {
  if (selection === 'all') {
    return Array.from({ length: pageCount }, (_, index) => index);
  }
  if (!selection.length) throw new RangeError('Choose at least one page.');
  const seen = new Set<number>();
  for (const page of selection) {
    if (!Number.isInteger(page) || page < 0 || page >= pageCount) {
      throw new RangeError(`Page ${page + 1} is outside this ${pageCount}-page PDF.`);
    }
    seen.add(page);
  }
  return [...seen];
}

/** Rotates all pages or a selected subset. Rotation is added to existing rotation. */
export async function rotatePdf(
  input: PdfInput,
  selection: PageSelection,
  rotation: 90 | 180 | 270,
): Promise<Uint8Array> {
  if (![90, 180, 270].includes(rotation)) {
    throw new RangeError('Choose a rotation of 90, 180, or 270 degrees.');
  }
  const { degrees } = await loadPdfLib();
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');
  if (pages.length > MAX_TOTAL_PAGES) {
    throw new RangeError(`This tool handles up to ${MAX_TOTAL_PAGES} pages at once.`);
  }

  const targets = validateSelection(selection, pages.length);
  for (const index of targets) {
    const page = pages[index]!;
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + rotation) % 360));
  }

  return sealPdf(document, `${safeBaseName(input.name)} — rotated`);
}

/** Builds a new PDF from an ordered list of pages (zero-based). Duplicates are removed. */
export async function extractPdfPages(input: PdfInput, pages: number[]): Promise<Uint8Array> {
  if (pages.length > MAX_TOTAL_PAGES) {
    throw new RangeError(`Extract ${MAX_TOTAL_PAGES} pages or fewer at a time.`);
  }
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');
  const selection = validateSelection(pages, pageCount);

  const { PDFDocument } = await loadPdfLib();
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, selection);
  for (const page of copied) output.addPage(page);
  return sealPdf(output, `${safeBaseName(input.name)} — extracted pages`);
}

/** Removes a set of pages and rebuilds the document. */
export async function deletePdfPages(input: PdfInput, pages: number[]): Promise<Uint8Array> {
  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');
  const remove = new Set(validateSelection(pages, pageCount));
  const keep = Array.from({ length: pageCount }, (_, index) => index).filter(
    (index) => !remove.has(index),
  );
  if (!keep.length) throw new RangeError('Keep at least one page in the PDF.');
  if (keep.length > MAX_TOTAL_PAGES) {
    throw new RangeError(`This tool handles up to ${MAX_TOTAL_PAGES} pages at once.`);
  }

  const { PDFDocument } = await loadPdfLib();
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, keep);
  for (const page of copied) output.addPage(page);
  return sealPdf(output, `${safeBaseName(input.name)} — pages removed`);
}

export type CropMargins = {
  /** Points trimmed from each side. */
  top: number;
  right: number;
  bottom: number;
  left: number;
};

function normalizeMargin(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(400, Math.max(0, Math.round(value * 10) / 10));
}

/**
 * Trims the visible page area with a CropBox. Page content is not re-encoded.
 * Rotation is accounted for so the visual margins match the inputs.
 */
export async function cropPdf(input: PdfInput, margins: CropMargins): Promise<Uint8Array> {
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');
  if (pages.length > MAX_TOTAL_PAGES) {
    throw new RangeError(`This tool handles up to ${MAX_TOTAL_PAGES} pages at once.`);
  }

  const top = normalizeMargin(margins.top);
  const right = normalizeMargin(margins.right);
  const bottom = normalizeMargin(margins.bottom);
  const left = normalizeMargin(margins.left);

  if (!top && !right && !bottom && !left) {
    throw new RangeError('Enter at least one margin to crop.');
  }

  for (const page of pages) {
    const box = page.getCropBox();
    const rotation = ((Math.round(page.getRotation().angle / 90) * 90) % 360 + 360) % 360;

    // PDF `/Rotate` is clockwise. The CropBox lives in unrotated user space,
    // so each *visual* margin trims a different unrotated edge:
    //
    //   rotation   unrotated left  right   top     bottom
    //   0          visual left     right   top     bottom
    //   90 (CW)    visual top      bottom  right   left
    //   180        visual right    left    bottom  top
    //   270 (CW)   visual bottom   top     left    right
    //
    // e.g. at 90 CW the unrotated top edge is displayed on the right, so the
    // visual right margin trims the unrotated top; at 270 CW it is displayed
    // on the left. (Same convention as `displayPointToLocal` in annotate.ts.)
    let newLeft: number;
    let newRight: number;
    let newTop: number;
    let newBottom: number;
    switch (rotation) {
      case 90:
        newLeft = top;
        newRight = bottom;
        newTop = right;
        newBottom = left;
        break;
      case 180:
        newLeft = right;
        newRight = left;
        newTop = bottom;
        newBottom = top;
        break;
      case 270:
        newLeft = bottom;
        newRight = top;
        newTop = left;
        newBottom = right;
        break;
      default:
        newLeft = left;
        newRight = right;
        newTop = top;
        newBottom = bottom;
        break;
    }

    const horizontal = newLeft + newRight;
    const vertical = newTop + newBottom;

    if (horizontal >= box.width - 18 || vertical >= box.height - 18) {
      throw new RangeError(
        'Those margins leave almost no page behind. Use smaller values or a different page size.',
      );
    }

    page.setCropBox(
      box.x + newLeft,
      box.y + newBottom,
      box.width - newLeft - newRight,
      box.height - newTop - newBottom,
    );
  }

  return sealPdf(document, `${safeBaseName(input.name)} — cropped`);
}

export type HeaderFooterSlot = {
  enabled: boolean;
  text: string;
  position: 'left' | 'center' | 'right';
};

export type HeaderFooterOptions = {
  header: HeaderFooterSlot;
  footer: HeaderFooterSlot;
  fontSize: number;
  margin: number;
  color: string;
  skipFirst: boolean;
  startAt: number;
};

/** Replaces {page}, {pages}, {date}, and {title} tokens in header/footer text. */
export function applyHeaderFooterTokens(
  template: string,
  values: { page: number; pages: number; title: string },
  date = new Date(),
): string {
  return template
    .replace(/\{page\}/gi, String(values.page))
    .replace(/\{pages\}/gi, String(values.pages))
    .replace(/\{title\}/gi, values.title)
    .replace(/\{date\}/gi, date.toLocaleDateString());
}

export async function addHeaderFooter(
  input: PdfInput,
  options: HeaderFooterOptions,
): Promise<Uint8Array> {
  const rawHeaderText = options.header.enabled ? options.header.text.trim() : '';
  const rawFooterText = options.footer.enabled ? options.footer.text.trim() : '';
  if (!rawHeaderText && !rawFooterText) {
    throw new RangeError('Turn on a header or footer and enter some text.');
  }
  if ((rawHeaderText + rawFooterText).length > 400) {
    throw new RangeError('Keep header and footer text under 400 characters total.');
  }
  // Built-in Helvetica is WinAnsi: replace unsupported characters in the
  // templates up front, and fail specifically if nothing renderable remains.
  // Token values ({title}, {date}) are sanitized again per page below.
  const headerText = rawHeaderText
    ? sanitizeWinAnsiText(rawHeaderText, 'Header text')
    : '';
  const footerText = rawFooterText
    ? sanitizeWinAnsiText(rawFooterText, 'Footer text')
    : '';

  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');

  const { StandardFonts, degrees } = await loadPdfLib();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const color = parseHexColor(options.color, '#3F463F');
  const fontSize = Math.min(36, Math.max(6, Math.round(options.fontSize)));
  const margin = Math.min(160, Math.max(0, Math.round(options.margin)));
  const startAt = Math.min(9999, Math.max(1, Math.round(options.startAt)));
  const title = input.name.replace(/\.pdf$/i, '').slice(0, 80);
  const now = new Date();

  // Display-space helpers (copied pattern from annotate.ts): lay the
  // header/footer out as displayed, then map the baseline point back into
  // page user space so margins follow the visible crop box + rotation.
  const clampHF = (value: number, min: number, max: number): number =>
    Math.min(max, Math.max(min, value));
  const displaySizeHF = (box: PagePlacementBox): { width: number; height: number } =>
    box.rotation % 180 === 0
      ? { width: box.width, height: box.height }
      : { width: box.height, height: box.width };
  const displayPointToLocalHF = (
    xDisplay: number,
    yDisplay: number,
    box: PagePlacementBox,
  ): { x: number; y: number } => {
    const display = displaySizeHF(box);
    const left = clampHF(xDisplay, 0, display.width);
    const bottom = clampHF(display.height - yDisplay, 0, display.height);
    switch (box.rotation) {
      case 90:
        return { x: box.width - bottom, y: left };
      case 180:
        return { x: box.width - left, y: box.height - bottom };
      case 270:
        return { x: bottom, y: box.height - left };
      default:
        return { x: left, y: bottom };
    }
  };

  pages.forEach((page, index) => {
    if (options.skipFirst && index === 0) return;
    const box = visiblePageBox(page);
    const display = displaySizeHF(box);
    const pageNumber = startAt + index;

    const draw = (text: string, slot: 'header' | 'footer', position: 'left' | 'center' | 'right') => {
      const label = sanitizeWinAnsiText(
        applyHeaderFooterTokens(text, { page: pageNumber, pages: pages.length, title }, now),
        slot === 'header' ? 'Header text' : 'Footer text',
      );
      if (!label.trim()) return;
      const textWidth = font.widthOfTextAtSize(label, fontSize);
      const textHeight = font.heightAtSize(fontSize, { descender: false });
      let xDisplay = margin;
      if (position === 'center') xDisplay = (display.width - textWidth) / 2;
      if (position === 'right') xDisplay = display.width - margin - textWidth;
      xDisplay = clampHF(xDisplay, 0, Math.max(0, display.width - textWidth));
      // Display y is measured from the top (header baseline sits margin +
      // text height below the top; footer baseline sits margin above the
      // bottom edge).
      const yDisplay = clampHF(
        slot === 'header' ? margin + textHeight : display.height - margin,
        0,
        display.height,
      );
      const local = displayPointToLocalHF(xDisplay, yDisplay, box);
      page.drawText(label, {
        x: box.x + local.x,
        y: box.y + local.y,
        size: fontSize,
        font,
        color,
        rotate: degrees(box.rotation),
      });
    };

    if (headerText) draw(headerText, 'header', options.header.position);
    if (footerText) draw(footerText, 'footer', options.footer.position);
  });

  return sealPdf(document, `${safeBaseName(input.name)} — header and footer`);
}

export type SanitizeOptions = {
  annotations: boolean;
  attachments: boolean;
  outlines: boolean;
  forms: boolean;
};

/**
 * Removes metadata and optional hidden extras. This is a privacy tool: the
 * visible page content is preserved, but author names, editing history,
 * annotations, attachments, and JavaScript actions can be stripped.
 */
export async function sanitizePdf(
  input: PdfInput,
  options: SanitizeOptions,
): Promise<Uint8Array> {
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');

  const { PDFArray, PDFDict, PDFName, PDFStream } = await loadPdfLib();
  // Remove the XMP metadata stream and the classic Info dictionary.
  document.catalog.delete(PDFName.of('Metadata'));
  document.context.trailerInfo.Info = undefined;
  document.setTitle('');
  document.setAuthor('');
  document.setSubject('');
  document.setKeywords([]);
  document.setCreator('PDFNest — private PDF tools');
  document.setProducer('PDFNest (pdf-lib)');
  document.setCreationDate(new Date(0));
  document.setModificationDate(new Date(0));

  // Document-level JavaScript and automatic actions.
  document.catalog.delete(PDFName.of('OpenAction'));
  document.catalog.delete(PDFName.of('AA'));
  document.catalog.delete(PDFName.of('JavaScript'));
  const catalogNames = document.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
  catalogNames?.delete(PDFName.of('JavaScript'));

  // Page-level automatic actions and annotation actions (`/A`, `/AA`) can run
  // JavaScript or open URLs, so strip them even when the annotations
  // themselves are kept; deleting `/Annots` below (when asked) plus the
  // prune after this removes the orphaned action objects entirely.
  for (const page of pages) {
    page.node.delete(PDFName.of('AA'));
    const annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
    if (!annots) continue;
    for (let index = 0; index < annots.size(); index += 1) {
      const resolved = document.context.lookup(annots.get(index));
      const dict =
        resolved instanceof PDFDict
          ? resolved
          : resolved instanceof PDFStream
            ? resolved.dict
            : undefined;
      dict?.delete(PDFName.of('A'));
      dict?.delete(PDFName.of('AA'));
    }
  }

  if (options.annotations) {
    for (const page of pages) {
      page.node.delete(PDFName.of('Annots'));
    }
  }

  if (options.attachments) {
    const names = document.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
    names?.delete(PDFName.of('EmbeddedFiles'));
    document.catalog.delete(PDFName.of('EmbeddedFiles'));
    document.catalog.delete(PDFName.of('AF'));
    for (const page of pages) {
      page.node.delete(PDFName.of('AF'));
    }
  }

  if (options.outlines) {
    document.catalog.delete(PDFName.of('Outlines'));
  }

  if (options.forms) {
    document.catalog.delete(PDFName.of('AcroForm'));
    for (const page of pages) {
      page.node.delete(PDFName.of('Annots'));
    }
  }

  // Every entry deleted above only unlinks its target; pdf-lib would still
  // serialize the orphaned indirect objects (old Info dict, XMP stream,
  // embedded files, annotations, JS actions) into the output. Prune the
  // unreachable graph and save without object streams so removed bytes —
  // secrets included — are genuinely absent from the file.
  await pruneUnreachableObjects(document);
  const bytes = await document.save({ useObjectStreams: false });
  return bytes;
}
