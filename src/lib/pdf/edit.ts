import type { PDFPageProxy } from 'pdfjs-dist';
import { loadPdfLib } from './pdf-lib-lazy';
import { loadPdf } from './io';
import './promise-try-polyfill';

/**
 * A single line of text with enough geometry to cover and redraw it in place.
 * Coordinates are PDF points with the origin at the bottom-left, matching both
 * pdf.js text transforms and pdf-lib's drawing API.
 */
export type EditableLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
};

export type EditablePage = {
  width: number;
  height: number;
  rotation: number;
  lines: EditableLine[];
};

type PdfTextItem = {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
};

type LineGroup = {
  y: number;
  fontSize: number;
  items: Array<{ x: number; width: number; text: string; height: number }>;
};

/**
 * Groups the pdf.js text layer into visual lines. It intentionally keeps the
 * original baseline and width so an edit can cover only what changed.
 */
export async function readEditablePage(page: PDFPageProxy): Promise<EditablePage> {
  const viewport = page.getViewport({ scale: 1 });
  const rotation = viewport.rotation % 360;
  const content = await page.getTextContent();
  const items = (content.items as PdfTextItem[]).filter(
    (item): item is Required<Pick<PdfTextItem, 'str' | 'transform' | 'width'>> & PdfTextItem =>
      typeof item.str === 'string' && item.str.length > 0 && Array.isArray(item.transform),
  );

  const groups: LineGroup[] = [];

  for (const item of items) {
    const text = item.str;
    if (!text) continue;
    const transform = item.transform ?? [1, 0, 0, 1, 0, 0];
    const x = transform[4] ?? 0;
    const y = transform[5] ?? 0;
    const fontSize = Math.max(4, Math.hypot(transform[2] ?? 0, transform[3] ?? 0) || item.height || 10);
    const width = item.width ?? text.length * fontSize * 0.5;
    const height = item.height ?? fontSize;

    const group = groups.find(
      (candidate) => Math.abs(candidate.y - y) <= Math.max(2, Math.min(candidate.fontSize, fontSize) * 0.45),
    );

    if (group) {
      group.items.push({ x, width, text, height });
      group.fontSize = Math.max(group.fontSize, fontSize);
    } else {
      groups.push({ y, fontSize, items: [{ x, width, text, height }] });
    }
  }

  const lines: EditableLine[] = groups
    .sort((a, b) => b.y - a.y)
    .map((group) => {
      const sorted = [...group.items].sort((a, b) => a.x - b.x);
      const x = sorted[0]?.x ?? 0;
      const right = Math.max(...sorted.map((item) => item.x + item.width), x);
      const height = Math.max(...sorted.map((item) => item.height), group.fontSize);
      let text = '';
      let previousEnd: number | null = null;

      for (const item of sorted) {
        if (
          previousEnd !== null &&
          item.x - previousEnd > Math.max(1.5, group.fontSize * 0.12) &&
          !/\s$/.test(text) &&
          !/^\s/.test(item.text)
        ) {
          text += ' ';
        }
        text += item.text;
        previousEnd = item.x + item.width;
      }

      return {
        text: text.replace(/\s+/g, ' ').trim(),
        x,
        y: group.y,
        width: Math.max(1, right - x),
        height: Math.max(4, height),
        fontSize: Math.max(4, group.fontSize),
      };
    })
    .filter((line) => line.text.length > 0);

  return {
    width: viewport.width,
    height: viewport.height,
    rotation,
    lines,
  };
}

/**
 * pdf-lib's standard fonts use WinAnsi. Keep common typographic punctuation
 * readable and replace anything else rather than failing the whole save.
 */
export function sanitizeEditableText(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\t\n\r\x20-\x7E\xA0-\xFF]+/g, '?');
}

export type PageTextEdit = {
  pageNumber: number;
  lines: EditableLine[];
  text: string;
};

export type ApplyEditsResult = {
  bytes: Uint8Array;
  changedLines: number;
  changedPages: number;
  skippedPages: Array<{ pageNumber: number; reason: string }>;
};

/**
 * Applies text edits to a copy of the PDF. Changed lines are covered with a
 * white patch and redrawn with Helvetica at the original baseline. Everything
 * else on the page is copied through untouched.
 */
export async function applyTextEdits(
  input: Uint8Array,
  edits: PageTextEdit[],
): Promise<ApplyEditsResult> {
  const { StandardFonts, rgb } = await loadPdfLib();
  const pdf = await loadPdf(new Uint8Array(input));
  const pages = pdf.getPages();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const skippedPages: ApplyEditsResult['skippedPages'] = [];
  let changedLines = 0;
  let changedPages = 0;

  for (const edit of edits) {
    const page = pages[edit.pageNumber - 1];
    if (!page) {
      skippedPages.push({ pageNumber: edit.pageNumber, reason: 'Page not found.' });
      continue;
    }

    const rotation = page.getRotation().angle % 360;
    if (rotation !== 0) {
      skippedPages.push({
        pageNumber: edit.pageNumber,
        reason: 'Text edits are available for unrotated pages only.',
      });
      continue;
    }

    const original = edit.lines;
    const nextLines = edit.text.split('\n');
    const count = Math.max(original.length, nextLines.length);
    const pageWidth = page.getWidth();
    const pageHeight = page.getHeight();
    let pageChanged = false;

    for (let index = 0; index < count; index += 1) {
      const line = original[index];
      const next = sanitizeEditableText((nextLines[index] ?? '').trimEnd());

      if (!line) {
        // Extra edited lines: place them below the last original line when there is room.
        const last = original[original.length - 1];
        if (!last || !next.trim()) continue;
        const lineHeight = last.fontSize * 1.35;
        const y = last.y - lineHeight * (index - original.length + 1);
        if (y < 12) continue;
        let size = last.fontSize;
        while (size > 5 && font.widthOfTextAtSize(next, size) > pageWidth - last.x - 6) size -= 0.5;
        page.drawText(next, { x: last.x, y, size, font, color: rgb(0, 0, 0) });
        changedLines += 1;
        pageChanged = true;
        continue;
      }

      if (next === line.text) continue;

      page.drawRectangle({
        x: Math.max(0, line.x - 1),
        y: Math.max(0, line.y - line.height * 0.25),
        width: Math.min(pageWidth - line.x + 1, line.width + 2),
        height: Math.min(pageHeight - line.y + line.height * 0.25, line.height * 1.3),
        color: rgb(1, 1, 1),
        borderWidth: 0,
      });

      if (next.trim()) {
        let size = line.fontSize;
        while (size > 5 && font.widthOfTextAtSize(next, size) > pageWidth - line.x - 6) size -= 0.5;
        page.drawText(next, {
          x: line.x,
          y: line.y,
          size,
          font,
          color: rgb(0, 0, 0),
        });
      }

      changedLines += 1;
      pageChanged = true;
    }

    if (pageChanged) changedPages += 1;
  }

  if (!changedLines) {
    return { bytes: new Uint8Array(input), changedLines: 0, changedPages: 0, skippedPages };
  }

  const bytes = await pdf.save();
  return { bytes, changedLines, changedPages, skippedPages };
}

export type PdfInfo = {
  pageCount: number;
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
  pageSizes: Array<{ width: number; height: number; rotation: number }>;
};

/** Reads the metadata and page geometry that the inspector shows. */
export async function readPdfInfo(input: Uint8Array): Promise<PdfInfo> {
  const pdf = await loadPdf(new Uint8Array(input));
  const pages = pdf.getPages();

  return {
    pageCount: pages.length,
    title: pdf.getTitle(),
    author: pdf.getAuthor(),
    subject: pdf.getSubject(),
    creator: pdf.getCreator(),
    producer: pdf.getProducer(),
    creationDate: pdf.getCreationDate(),
    modificationDate: pdf.getModificationDate(),
    pageSizes: pages.map((page) => {
      const { width, height } = page.getSize();
      return { width, height, rotation: page.getRotation().angle % 360 };
    }),
  };
}

export function countPageText(page: EditablePage): number {
  return page.lines.reduce((sum, line) => sum + line.text.length, 0);
}
