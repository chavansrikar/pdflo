import type { Degrees, PDFFont, PDFPage } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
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

export type PagePlacementBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
};

const MAX_TEXT_LENGTH = 2_000;
const FONT_URL = '/fonts/NotoSans-Regular.ttf';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Visible page box (CropBox, falling back to MediaBox) plus `/Rotate`. */
export function visiblePageBox(page: PDFPage): PagePlacementBox {
  const crop = page.getCropBox();
  const x = Math.min(crop.x, crop.x + crop.width);
  const y = Math.min(crop.y, crop.y + crop.height);
  const normalized = ((Math.round(page.getRotation().angle) % 360) + 360) % 360;
  const rotation: PagePlacementBox['rotation'] =
    normalized === 90 || normalized === 180 || normalized === 270 ? normalized : 0;
  return {
    x,
    y,
    width: Math.abs(crop.width),
    height: Math.abs(crop.height),
    rotation,
  };
}

/** Width and height of the page as a viewer displays it. */
function displaySize(box: PagePlacementBox): { width: number; height: number } {
  return box.rotation % 180 === 0
    ? { width: box.width, height: box.height }
    : { width: box.height, height: box.width };
}

/**
 * Maps a top-left display point into page user space, undoing `/Rotate` and
 * the CropBox offset. The preview and every PDF reader use this orientation.
 */
function displayPointToLocal(
  xDisplay: number,
  yDisplay: number,
  box: PagePlacementBox,
): { x: number; y: number } {
  const display = displaySize(box);
  const left = clamp(xDisplay, 0, display.width);
  const bottom = clamp(display.height - yDisplay, 0, display.height);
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
}

/** Top-left percentage point converted to absolute page coordinates. */
export function pctToPoint(
  xPct: number,
  yPct: number,
  box: PagePlacementBox,
): { x: number; y: number } {
  const display = displaySize(box);
  const local = displayPointToLocal(
    clamp(xPct, 0, 1) * display.width,
    clamp(yPct, 0, 1) * display.height,
    box,
  );
  return { x: box.x + local.x, y: box.y + local.y };
}

/** Top-left percentage rectangle converted to an absolute page rectangle. */
export function pctBoxToRect(
  xPct: number,
  yPct: number,
  widthPct: number,
  heightPct: number,
  box: PagePlacementBox,
): { x: number; y: number; width: number; height: number } {
  const display = displaySize(box);
  const first = displayPointToLocal(
    xPct * display.width,
    Math.min(1, yPct + heightPct) * display.height,
    box,
  );
  const second = displayPointToLocal(
    Math.min(1, xPct + widthPct) * display.width,
    yPct * display.height,
    box,
  );
  return {
    x: box.x + Math.min(first.x, second.x),
    y: box.y + Math.min(first.y, second.y),
    width: Math.abs(second.x - first.x),
    height: Math.abs(second.y - first.y),
  };
}

/** A display-space vector expressed in page user space. */
function displayVectorToLocal(
  xDisplay: number,
  yDisplay: number,
  box: PagePlacementBox,
): { x: number; y: number } {
  switch (box.rotation) {
    case 90:
      return { x: -yDisplay, y: xDisplay };
    case 180:
      return { x: -xDisplay, y: -yDisplay };
    case 270:
      return { x: yDisplay, y: -xDisplay };
    default:
      return { x: xDisplay, y: yDisplay };
  }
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

function wrapNoteLine(
  line: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const words = line.split(/\s+/).filter(Boolean);
  if (!words.length) return [''];

  const output: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) output.push(current);

    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word;
      continue;
    }

    let chunk = '';
    for (const character of word) {
      if (chunk && font.widthOfTextAtSize(chunk + character, size) > maxWidth) {
        output.push(chunk);
        chunk = character;
      } else {
        chunk += character;
      }
    }
    current = chunk;
  }

  if (current) output.push(current);
  return output.length ? output : [''];
}

function drawTextLines(
  page: PDFPage,
  font: PDFFont,
  annotation: Extract<Annotation, { kind: 'text' }>,
  box: PagePlacementBox,
  degrees: (angle: number) => Degrees,
): void {
  const size = clamp(annotation.fontSize ?? 12, 6, 48);
  const color = parseHexColor(annotation.color ?? '#1f2937');
  const display = displaySize(box);
  const lineHeight = size * 1.3;
  const margin = 6;
  const pointerX = clamp(annotation.xPct, 0, 1) * display.width;
  const pointerY = clamp(annotation.yPct, 0, 1) * display.height;

  // Keep at least a readable column while pulling the note back inside the
  // page when the click lands near the right edge.
  const availableRight = display.width - pointerX - margin;
  const wrapWidth = Math.min(
    Math.max(24, display.width - margin * 2),
    Math.max(display.width * 0.35, availableRight),
  );

  const lines: string[] = [];
  for (const source of annotation.text.split(/\r?\n/)) {
    lines.push(...wrapNoteLine(source, font, size, wrapWidth));
  }

  const maxLines = Math.max(1, Math.floor((display.height - margin * 2) / lineHeight));
  if (lines.length > maxLines) {
    throw new RangeError(
      'That note is too long to fit on the page. Shorten it or choose a smaller note size.',
    );
  }

  const blockHeight = lines.length * lineHeight;
  const left = clamp(
    Math.min(pointerX, display.width - wrapWidth - margin),
    margin,
    Math.max(margin, display.width - wrapWidth - margin),
  );
  const top = clamp(
    Math.min(pointerY, display.height - blockHeight - margin),
    margin,
    Math.max(margin, display.height - blockHeight - margin),
  );

  const first = displayPointToLocal(left, top + size, box);
  const advance = displayVectorToLocal(0, -lineHeight, box);

  lines.forEach((line, index) => {
    if (!line.trim()) return;
    page.drawText(line, {
      x: box.x + first.x + advance.x * index,
      y: box.y + first.y + advance.y * index,
      size,
      font,
      color,
      rotate: degrees(box.rotation),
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

  const { degrees } = await loadPdfLib();
  const document = await loadPdf(input.data);
  const pageCount = document.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');

  let font: PDFFont | null = null;
  if (annotations.some((annotation) => annotation.kind === 'text')) {
    try {
      const fontkitModule = await import('@pdf-lib/fontkit');
      const fontkit =
        (fontkitModule as unknown as { default?: unknown }).default ?? fontkitModule;
      document.registerFontkit(
        fontkit as unknown as Parameters<typeof document.registerFontkit>[0],
      );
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
    const box = visiblePageBox(page);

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
        if (font) drawTextLines(page, font, annotation, box, degrees);
        break;
      }
      case 'highlight': {
        assertBox(annotation.xPct, annotation.yPct, annotation.widthPct, annotation.heightPct, annotation.page);
        const rect = pctBoxToRect(
          annotation.xPct,
          annotation.yPct,
          annotation.widthPct,
          annotation.heightPct,
          box,
        );
        page.drawRectangle({
          ...rect,
          color: parseHexColor(annotation.color ?? '#fde68a'),
          opacity: 0.35,
        });
        break;
      }
      case 'rect': {
        assertBox(annotation.xPct, annotation.yPct, annotation.widthPct, annotation.heightPct, annotation.page);
        const rect = pctBoxToRect(
          annotation.xPct,
          annotation.yPct,
          annotation.widthPct,
          annotation.heightPct,
          box,
        );
        page.drawRectangle({
          ...rect,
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
          const from = pctToPoint(start.xPct, start.yPct, box);
          const to = pctToPoint(end.xPct, end.yPct, box);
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
