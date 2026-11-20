import { PDFDict, PDFDocument, PDFName, StandardFonts, degrees } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { loadPdf, sealPdf } from './io';
import { parseHexColor } from './color';
import { MAX_TOTAL_PAGES, PdfError } from './errors';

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
  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');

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

  const top = normalizeMargin(margins.top);
  const right = normalizeMargin(margins.right);
  const bottom = normalizeMargin(margins.bottom);
  const left = normalizeMargin(margins.left);

  if (!top && !right && !bottom && !left) {
    throw new RangeError('Enter at least one margin to crop.');
  }

  for (const page of pages) {
    const box = page.getCropBox();
    const rotation = ((page.getRotation().angle % 360) + 360) % 360;
    const verticalFirst = rotation === 90 || rotation === 270;
    const horizontal = verticalFirst ? top + bottom : left + right;
    const vertical = verticalFirst ? left + right : top + bottom;

    if (horizontal >= box.width - 18 || vertical >= box.height - 18) {
      throw new RangeError(
        'Those margins leave almost no page behind. Use smaller values or a different page size.',
      );
    }

    const newLeft = verticalFirst ? bottom : left;
    const newRight = verticalFirst ? top : right;
    const newTop = verticalFirst ? right : top;
    const newBottom = verticalFirst ? left : bottom;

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
  const headerText = options.header.enabled ? options.header.text.trim() : '';
  const footerText = options.footer.enabled ? options.footer.text.trim() : '';
  if (!headerText && !footerText) {
    throw new RangeError('Turn on a header or footer and enter some text.');
  }
  if ((headerText + footerText).length > 400) {
    throw new RangeError('Keep header and footer text under 400 characters total.');
  }

  const document = await loadPdf(input.data);
  const pages = document.getPages();
  if (!pages.length) throw new PdfError('This PDF has no pages.', 'empty');

  const font = await document.embedFont(StandardFonts.Helvetica);
  const color = parseHexColor(options.color, '#3F463F');
  const fontSize = Math.min(36, Math.max(6, Math.round(options.fontSize)));
  const margin = Math.min(160, Math.max(0, Math.round(options.margin)));
  const startAt = Math.min(9999, Math.max(1, Math.round(options.startAt)));
  const title = input.name.replace(/\.pdf$/i, '').slice(0, 80);
  const now = new Date();

  pages.forEach((page, index) => {
    if (options.skipFirst && index === 0) return;
    const { width, height } = page.getSize();
    const pageNumber = startAt + index;

    const draw = (text: string, slot: 'header' | 'footer', position: 'left' | 'center' | 'right') => {
      const label = applyHeaderFooterTokens(
        text,
        { page: pageNumber, pages: pages.length, title },
        now,
      );
      if (!label.trim()) return;
      const textWidth = font.widthOfTextAtSize(label, fontSize);
      const textHeight = font.heightAtSize(fontSize, { descender: false });
      let x = margin;
      if (position === 'center') x = (width - textWidth) / 2;
      if (position === 'right') x = width - margin - textWidth;
      const y = slot === 'header' ? height - margin - textHeight : margin;
      page.drawText(label, {
        x: Math.max(2, Math.min(width - textWidth - 2, x)),
        y: Math.max(2, Math.min(height - textHeight - 2, y)),
        size: fontSize,
        font,
        color,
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

  // Remove the XMP metadata stream and the classic Info dictionary.
  document.catalog.delete(PDFName.of('Metadata'));
  document.context.trailerInfo.Info = undefined;
  document.setTitle('');
  document.setAuthor('');
  document.setSubject('');
  document.setKeywords([]);
  document.setCreator('SheafPDF — private PDF tools');
  document.setProducer('SheafPDF (pdf-lib)');
  document.setCreationDate(new Date(0));
  document.setModificationDate(new Date(0));

  // Document-level JavaScript and automatic actions.
  document.catalog.delete(PDFName.of('OpenAction'));
  document.catalog.delete(PDFName.of('AA'));
  document.catalog.delete(PDFName.of('JavaScript'));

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

  const bytes = await document.save({ useObjectStreams: true });
  return bytes;
}
