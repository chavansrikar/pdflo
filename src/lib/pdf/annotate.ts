import fontkit from '@pdf-lib/fontkit';
import type { PDFFont, PDFPage } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { parseHexColor } from './color';
import { PdfError } from './errors';
import { loadPdf, sealPdf } from './io';

export type Annotation =
  | {
      kind: 'text';
      page: number;
      xPct: number;
      yPct: number;
      text: string;
      fontSize?: number;
      color?: string;
    }
  | {
      kind: 'highlight';
      page: number;
      xPct: number;
      yPct: number;
      widthPct: number;
      heightPct: number;
      color?: string;
    }
  | {
      kind: 'rect';
      page: number;
      xPct: number;
      yPct: number;
      widthPct: number;
      heightPct: number;
      color?: string;
      borderWidth?: number;
    }
  | {
      kind: 'freehand';
      page: number;
      points: { xPct: number; yPct: number }[];
      color?: string;
      width?: number;
    };

export type AnnotationOptions = { fontBytes?: Uint8Array };

const MAX_TEXT_LENGTH = 2_000;
const FONT_URL = '/fonts/NotoSans-Regular.ttf';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Top-left percentage coordinates converted to PDF points. */
export function pctToPoint(
  xPct: number,
  yPct: number,
  pageWidth: number,
  pageHeight: number,
): { x: number; y: number } {
  return {
    x: clamp(xPct, 0, 1) * pageWidth,
    y: pageHeight - clamp(yPct, 0, 1) * pageHeight,
  };
}

function assertBox(
  xPct: number,
  yPct: number,
  widthPct: number,
  heightPct: number,
  page: number,
): void {
  if (
    ![xPct, yPct, widthPct, heightPct].every(Number.isFinite) ||
    xPct < 0 ||
    yPct < 0 ||
    widthPct <= 0 ||
    heightPct <= 0 ||
    xPct + widthPct > 1.000001 ||
    yPct + heightPct > 1.000001
  ) {
    throw new RangeError(
      `The mark on page ${page} must sit inside the page and have a positive width and height.`,
    );
  }
}

async function loadFontBytes(): Promise<Uint8Array> {
  if (typeof fetch !== 'function') {
    throw new PdfError('The note font could not be loaded in this browser.', 'internal');
  }
  const response = await fetch(FONT_URL);
  if (!response.ok) throw new PdfError('The note font could not be loaded. Check your connection and try again.', 'internal');
  return new Uint8Array(await response.arrayBuffer());
}

function drawTextLines(
  page: PDFPage,
  font: PDFFont,
  annotation: Extract<Annotation, { kind: 'text' }>,
): void {
  const size = clamp(annotation.fontSize ?? 12, 6, 48);
  const color = parseHexColor(annotation.color ?? '#1f2937');
  const { x } = pctToPoint(annotation.xPct, annotation.yPct, page.getWidth(), page.getHeight());
  const firstBaseline = page.getHeight() - annotation.yPct * page.getHeight() - size;
  const lines = annotation.text.split(/\r?\n/).slice(0, 80);

  lines.forEach((line, index) => {
    if (!line.trim()) return;
    page.drawText(line, {
      x,
      y: firstBaseline - index * size * 1.3,
      size,
      font,
      color,
    });
  });
}

/**
 * Burns visible annotations into the page content. The marks are not PDF
 * comment objects, so they cannot be edited or removed in a reader afterwards.
 */
export async function annotatePdf(
  input: PdfInput,
  annotations: Annotation[],
  options: AnnotationOptions = {},
): Promise<Uint8Array> {
  if (!Array.isArray(annotations) || annotations.length === 0) {
    throw new PdfError('Add at least one note, highlight, box, or pen stroke.', 'empty');
  }

  const document = await loadPdf(input.data);
  const pageCount = document.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');
  document.registerFontkit(fontkit);

  let font: PDFFont | null = null;
  if (annotations.some((annotation) => annotation.kind === 'text')) {
    try {
      const bytes = options.fontBytes ?? (await loadFontBytes());
      font = await document.embedFont(bytes, { subset: true });
    } catch (error) {
      if (error instanceof PdfError) throw error;
      throw new PdfError('The note font could not be embedded. Try a shorter, plain-text note.', 'internal');
    }
  }

  for (const annotation of annotations) {
    if (!Number.isInteger(annotation.page) || annotation.page < 1 || annotation.page > pageCount) {
      throw new RangeError(`Annotation page ${annotation.page} is outside this ${pageCount}-page PDF.`);
    }
    const page = document.getPage(annotation.page - 1);
    const pageWidth = page.getWidth();
    const pageHeight = page.getHeight();

    switch (annotation.kind) {
      case 'text': {
        if (!annotation.text || !annotation.text.trim()) {
          throw new PdfError('A text note cannot be empty.', 'empty');
        }
        if (annotation.text.length > MAX_TEXT_LENGTH) {
          throw new RangeError(`Keep a note under ${MAX_TEXT_LENGTH.toLocaleString()} characters.`);
        }
        if (
          !Number.isFinite(annotation.xPct) ||
          !Number.isFinite(annotation.yPct) ||
          annotation.xPct < 0 ||
          annotation.xPct > 1 ||
          annotation.yPct < 0 ||
          annotation.yPct > 1
        ) {
          throw new RangeError('Place the note inside the page.');
        }
        if (font) drawTextLines(page, font, annotation);
        break;
      }
      case 'highlight': {
        assertBox(annotation.xPct, annotation.yPct, annotation.widthPct, annotation.heightPct, annotation.page);
        const { x, y } = pctToPoint(
          annotation.xPct,
          annotation.yPct + annotation.heightPct,
          pageWidth,
          pageHeight,
        );
        page.drawRectangle({
          x,
          y,
          width: annotation.widthPct * pageWidth,
          height: annotation.heightPct * pageHeight,
          color: parseHexColor(annotation.color ?? '#fde68a'),
          opacity: 0.35,
        });
        break;
      }
      case 'rect': {
        assertBox(annotation.xPct, annotation.yPct, annotation.widthPct, annotation.heightPct, annotation.page);
        const { x, y } = pctToPoint(
          annotation.xPct,
          annotation.yPct + annotation.heightPct,
          pageWidth,
          pageHeight,
        );
        page.drawRectangle({
          x,
          y,
          width: annotation.widthPct * pageWidth,
          height: annotation.heightPct * pageHeight,
          borderColor: parseHexColor(annotation.color ?? '#dc2626'),
          borderWidth: clamp(annotation.borderWidth ?? 1.5, 0.5, 8),
        });
        break;
      }
      case 'freehand': {
        if (!Array.isArray(annotation.points) || annotation.points.length < 2) {
          throw new PdfError('A pen stroke needs at least two points.', 'empty');
        }
        if (annotation.points.length > 5_000) {
          throw new RangeError('That pen stroke is too long. Draw a shorter mark.');
        }
        const color = parseHexColor(annotation.color ?? '#1f2937');
        const thickness = clamp(annotation.width ?? 2, 0.5, 12);
        for (let index = 1; index < annotation.points.length; index += 1) {
          const start = annotation.points[index - 1]!;
          const end = annotation.points[index]!;
          const from = pctToPoint(start.xPct, start.yPct, pageWidth, pageHeight);
          const to = pctToPoint(end.xPct, end.yPct, pageWidth, pageHeight);
          page.drawLine({ start: from, end: to, thickness, color });
        }
        break;
      }
      default:
        break;
    }
  }

  return sealPdf(document, `${safeBaseName(input.name)} — annotated`);
}
