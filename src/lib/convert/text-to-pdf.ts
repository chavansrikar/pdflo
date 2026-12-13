import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import { PdfError } from '@/lib/pdf/errors';
import { sealPdf } from '@/lib/pdf/io';
import { loadBrowserFont } from './html-layout';

export type TextPdfOptions = {
  pageSize?: 'a4' | 'letter';
  fontSize?: number;
  margin?: number;
};

const A4: readonly [number, number] = [595.28, 841.89];
const LETTER: readonly [number, number] = [612, 792];
const MAX_TEXT_BYTES = 1024 * 1024;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function wrapLine(line: string, font: PDFFont, size: number, maxWidth: number): string[] {
  if (line === '') return [''];

  const parts = line.match(/\s+|\S+/g) ?? [];
  const lines: string[] = [];
  let current = '';
  let currentWidth = 0;
  let pending = '';
  let atLineStart = true;

  const widthOf = (value: string) => font.widthOfTextAtSize(value, size);

  for (const part of parts) {
    if (/^\s+$/.test(part)) {
      pending += part;
      continue;
    }

    const wordWidth = widthOf(part);
    const gapWidth = pending ? widthOf(pending) : 0;

    if (currentWidth > 0 && currentWidth + gapWidth + wordWidth > maxWidth) {
      lines.push(current.replace(/\s+$/, ''));
      current = '';
      currentWidth = 0;
      pending = '';
    }

    if (pending) {
      // Keep indentation at the start of a source line; keep spaces between words.
      if (atLineStart) {
        if (widthOf(pending) + wordWidth <= maxWidth) {
          current += pending;
          currentWidth += widthOf(pending);
        }
      } else {
        current += pending;
        currentWidth += widthOf(pending);
      }
      pending = '';
    }
    atLineStart = false;

    if (wordWidth <= maxWidth - currentWidth) {
      current += part;
      currentWidth += wordWidth;
      continue;
    }

    // A word wider than the remaining space: split it by code point.
    let chunk = '';
    let chunkWidth = 0;
    for (const character of part) {
      const characterWidth = widthOf(character);
      if (chunk && chunkWidth + characterWidth > maxWidth - currentWidth) {
        current += chunk;
        lines.push(current);
        current = '';
        currentWidth = 0;
        chunk = '';
        chunkWidth = 0;
      }
      chunk += character;
      chunkWidth += characterWidth;
    }
    current += chunk;
    currentWidth += chunkWidth;
  }

  if (current || !lines.length) lines.push(current.replace(/\s+$/, ''));
  return lines;
}

/**
 * Converts plain text to a PDF with wrapped lines, preserved blank lines, and
 * no styling. Long lines wrap at word boundaries; unbroken words are split.
 */
export async function textToPdf(text: string, options: TextPdfOptions = {}): Promise<Uint8Array> {
  if (typeof text !== 'string' || !text.trim()) {
    throw new PdfError('There is no text to convert.', 'empty');
  }

  const byteLength = new TextEncoder().encode(text).byteLength;
  if (byteLength > MAX_TEXT_BYTES) {
    throw new PdfError(
      'This text is larger than the 1 MB limit. Split it into smaller files and try again.',
      'too-large',
    );
  }

  const pageSize = options.pageSize === 'letter' ? LETTER : A4;
  const fontSize = clamp(Math.round(options.fontSize ?? 11), 6, 32);
  const margin = clamp(Math.round(options.margin ?? 56), 18, 180);
  if (margin * 2 >= pageSize[1] - 72) {
    throw new PdfError('The margin is too large for this page size. Use 144 pt or less.', 'unsupported');
  }

  const document = await PDFDocument.create();
  const fontkitModule = await import('@pdf-lib/fontkit');
  const fontkit =
    (fontkitModule as unknown as { default?: unknown }).default ?? fontkitModule;
  document.registerFontkit(
    fontkit as unknown as Parameters<typeof document.registerFontkit>[0],
  );
  const font = await document.embedFont(await loadBrowserFont('regular'), { subset: true });

  const [pageWidth, pageHeight] = pageSize;
  const contentWidth = pageWidth - margin * 2;
  const lineHeight = fontSize * 1.5;
  let page = document.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const nextPage = () => {
    page = document.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };

  const sourceLines = text.replace(/\r\n?/g, '\n').split('\n');
  for (const sourceLine of sourceLines) {
    const visualLines = wrapLine(sourceLine.replace(/\t/g, '    '), font, fontSize, contentWidth);
    for (const visualLine of visualLines) {
      if (y - lineHeight < margin) nextPage();
      if (visualLine) {
        page.drawText(visualLine, {
          x: margin,
          y: y - fontSize * 1.08,
          size: fontSize,
          font,
          color: rgb(0.13, 0.13, 0.12),
        });
      }
      y -= lineHeight;
    }
  }

  return sealPdf(document, 'Text document');
}
