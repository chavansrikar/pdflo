import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { openPdfDocument } from '@/lib/pdf/render';
import '../pdf/promise-try-polyfill';

export type TextRun = {
  text: string;
  x: number;
  width: number;
};

export type TextLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  /** Runs separated by wide, column-like gaps. */
  runs: TextRun[];
};

export type ExtractedPage = {
  pageNumber: number;
  width: number;
  height: number;
  lines: TextLine[];
  text: string;
};

export type ExtractedDocument = {
  pages: ExtractedPage[];
  pageCount: number;
  text: string;
};

/** The smallest shape pdf.js text items need to expose for line grouping. */
export type TextItemLike = {
  str?: string;
  transform?: ArrayLike<number>;
  width?: number;
  height?: number;
};

const MAX_TEXT_PAGES = 500;

function finite(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

/** Reads the font size from a pdf.js text matrix, falling back to item height. */
export function fontSizeFromTransform(item: TextItemLike): number {
  const transform = item.transform;
  if (transform && transform.length >= 4) {
    const vertical = Math.hypot(finite(transform[2]), finite(transform[3]));
    const horizontal = Math.hypot(finite(transform[0]), finite(transform[1]));
    const size = vertical || horizontal;
    if (size > 0.1) return size;
  }
  const height = Math.abs(finite(item.height));
  return height > 0.1 ? height : 10;
}

type PreparedItem = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
};

function prepareItem(item: TextItemLike): PreparedItem | null {
  const text = typeof item.str === 'string' ? item.str : '';
  if (!text.trim()) return null;

  const transform = item.transform;
  const x = transform && transform.length >= 5 ? finite(transform[4]) : 0;
  const y = transform && transform.length >= 6 ? finite(transform[5]) : 0;
  const fontSize = fontSizeFromTransform(item);
  const width = Math.max(0, finite(item.width, text.length * fontSize * 0.5));
  const height = Math.abs(finite(item.height, fontSize)) || fontSize;

  return { text, x, y, width, height, fontSize };
}

/**
 * Groups pdf.js text items into visual lines. Items are clustered by baseline
 * with a 2–3 pt tolerance, then each line is assembled left to right. A space
 * is inserted when the horizontal gap between runs is wider than a hair space.
 */
export function groupTextItems(items: readonly TextItemLike[]): TextLine[] {
  const prepared = items
    .map(prepareItem)
    .filter((item): item is PreparedItem => item !== null);

  // pdf.js coordinates start at the bottom-left, so descending y is top-down.
  prepared.sort((a, b) => b.y - a.y || a.x - b.x);

  const groups: Array<{ y: number; items: PreparedItem[] }> = [];
  for (const item of prepared) {
    const last = groups[groups.length - 1];
    const tolerance = last
      ? Math.max(
          2,
          Math.min(3, Math.max(last.items[0]?.fontSize ?? item.fontSize, item.fontSize) * 0.25),
        )
      : 2.5;

    if (last && Math.abs(last.y - item.y) <= tolerance) {
      last.items.push(item);
    } else {
      groups.push({ y: item.y, items: [item] });
    }
  }

  const lines: TextLine[] = [];
  for (const group of groups) {
    const ordered = [...group.items].sort((a, b) => a.x - b.x);
    let previousRight: number | null = null;
    let x = Infinity;
    let right = -Infinity;
    let height = 0;
    let fontSize = 0;
    const runs: TextRun[] = [];
    let run: { text: string; x: number; right: number } | null = null;

    const pushRun = (): void => {
      if (!run) return;
      const cleaned = run.text.replace(/\s+/g, ' ').trim();
      if (cleaned) {
        runs.push({ text: cleaned, x: run.x, width: Math.max(0, run.right - run.x) });
      }
      run = null;
    };

    for (const item of ordered) {
      const gap = previousRight === null ? 0 : item.x - previousRight;
      const needsSpace =
        previousRight !== null &&
        !/\s$/.test(run?.text ?? '') &&
        !/^\s/.test(item.text) &&
        gap > Math.max(1, item.fontSize * 0.1);
      // A gap wider than roughly one em is treated as a column boundary. Table
      // cells are separate runs, so PDF-to-Excel can keep them as columns.
      const columnGap = previousRight !== null && gap > Math.max(6, item.fontSize * 1.25);

      if (!run || columnGap) {
        pushRun();
        run = { text: item.text, x: item.x, right: item.x + item.width };
      } else {
        if (needsSpace) run.text += ' ';
        run.text += item.text;
        run.right = Math.max(run.right, item.x + item.width);
      }

      previousRight = item.x + item.width;
      x = Math.min(x, item.x);
      right = Math.max(right, item.x + item.width);
      height = Math.max(height, item.height);
      fontSize = Math.max(fontSize, item.fontSize);
    }
    pushRun();

    const cleaned = runs
      .map((part) => part.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) continue;

    lines.push({
      text: cleaned,
      x: Number.isFinite(x) ? x : 0,
      y: group.y,
      width: Number.isFinite(right) ? Math.max(0, right - x) : 0,
      height: height || fontSize || 10,
      fontSize: fontSize || 10,
      runs,
    });
  }

  return lines;
}

/**
 * Extracts the selectable text layer from a PDF. Pages without a text layer
 * are returned with an empty `lines` array; callers decide whether that is an
 * error. Rendering and OCR are deliberately out of scope here.
 */
export async function extractText(
  input: PdfInput,
  options?: { pages?: number[] },
): Promise<ExtractedDocument> {
  const document = await openPdfDocument(input.data);

  try {
    const pageCount = document.numPages;
    if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

    const selected = options?.pages?.length
      ? [...new Set(options.pages)].sort((a, b) => a - b)
      : Array.from({ length: pageCount }, (_, index) => index + 1);

    if (selected.length > MAX_TEXT_PAGES) {
      throw new RangeError(`Extract text from ${MAX_TEXT_PAGES} pages or fewer at a time. Split the PDF first.`);
    }
    if (selected.some((page) => !Number.isInteger(page) || page < 1 || page > pageCount)) {
      throw new RangeError(`Pages must be between 1 and ${pageCount}.`);
    }

    const pages: ExtractedPage[] = [];
    for (const pageNumber of selected) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: TextItemLike[] = [];

      for (const item of content.items) {
        if ('str' in item && typeof item.str === 'string') {
          items.push({
            str: item.str,
            transform: item.transform,
            width: item.width,
            height: item.height,
          });
        }
      }

      const lines = groupTextItems(items);
      pages.push({
        pageNumber,
        width: viewport.width,
        height: viewport.height,
        lines,
        text: lines.map((line) => line.text).join('\n'),
      });
      page.cleanup();
    }

    return {
      pages,
      pageCount,
      text: pages.map((page) => page.text).join('\f'),
    };
  } finally {
    await document.loadingTask.destroy();
  }
}
