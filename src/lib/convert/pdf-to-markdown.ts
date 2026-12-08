import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { extractText, type ExtractedDocument, type TextLine } from './text-extract';
import { EMPTY_TEXT_MESSAGE } from './pdf-to-text';

const BULLET_PATTERN = /^\s*(?:[•·▪◦‣∙●○■□]|[-*–—]|\d{1,3}[.)])\s+/;

/** Median font size across all lines, used as the body-text baseline. */
export function medianFontSize(lines: readonly TextLine[]): number {
  const sizes = lines
    .map((line) => line.fontSize)
    .filter((size) => Number.isFinite(size) && size > 0)
    .sort((a, b) => a - b);

  if (!sizes.length) return 0;
  const middle = Math.floor(sizes.length / 2);
  return sizes.length % 2 === 1
    ? sizes[middle]!
    : (sizes[middle - 1]! + sizes[middle]!) / 2;
}

/** Maps a font size to a markdown heading level relative to body text. */
export function headingLevelFor(fontSize: number, bodyFontSize: number): 0 | 1 | 2 | 3 {
  if (!Number.isFinite(fontSize) || !Number.isFinite(bodyFontSize) || bodyFontSize <= 0) {
    return 0;
  }
  const ratio = fontSize / bodyFontSize;
  if (ratio >= 1.6) return 1;
  if (ratio >= 1.3) return 2;
  if (ratio >= 1.1) return 3;
  return 0;
}

/** Escapes characters that would otherwise start markdown formatting. */
export function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_\[\]<>#])/g, '\\$1');
}

export function isBulletLine(text: string): boolean {
  return BULLET_PATTERN.test(text);
}

export function stripBulletMarker(text: string): string {
  return text.replace(BULLET_PATTERN, '').trim();
}

function lineGap(previous: TextLine, next: TextLine): number {
  return previous.y - next.y;
}

/**
 * Converts extracted lines into readable markdown. Headings are inferred from
 * font size, bullet-like lines become `-` items, and visual line gaps become
 * paragraph breaks. This is intentionally best-effort: tables and columns are
 * flattened into reading order rather than reconstructed.
 */
export function markdownFromDocument(document: ExtractedDocument): string {
  const allLines = document.pages.flatMap((page) => page.lines);
  if (!allLines.length) return '';

  const bodyFontSize = medianFontSize(allLines);
  const blocks: string[] = [];
  let paragraph: string[] = [];
  let bullets: string[] = [];
  let previous: TextLine | null = null;
  let previousKind: 'body' | 'heading' | 'bullet' = 'body';

  function flushParagraph() {
    if (paragraph.length) {
      blocks.push(paragraph.join(' '));
      paragraph = [];
    }
  }

  function flushBullets() {
    if (bullets.length) {
      blocks.push(bullets.join('\n'));
      bullets = [];
    }
  }

  for (const page of document.pages) {
    for (const line of page.lines) {
      const text = line.text.trim();
      if (!text) continue;

      const level = headingLevelFor(line.fontSize, bodyFontSize);
      if (level > 0) {
        flushParagraph();
        flushBullets();
        blocks.push(`${'#'.repeat(level)} ${escapeMarkdown(text)}`);
        previous = line;
        previousKind = 'heading';
        continue;
      }

      if (isBulletLine(text)) {
        flushParagraph();
        bullets.push(`- ${escapeMarkdown(stripBulletMarker(text))}`);
        previous = line;
        previousKind = 'bullet';
        continue;
      }

      flushBullets();

      const continues =
        previousKind === 'body' &&
        previous !== null &&
        paragraph.length > 0 &&
        lineGap(previous, line) >= 0 &&
        lineGap(previous, line) <= Math.max(previous.height, line.height, line.fontSize) * 1.6;

      if (!continues) flushParagraph();
      paragraph.push(escapeMarkdown(text));
      previous = line;
      previousKind = 'body';
    }

    // A page boundary always ends the current paragraph, so pages are
    // separated by a blank line in the output.
    flushParagraph();
    flushBullets();
    previous = null;
    previousKind = 'body';
  }

  flushParagraph();
  flushBullets();

  return blocks.join('\n\n').trim();
}

export async function pdfToMarkdown(input: PdfInput): Promise<string> {
  const document = await extractText(input);
  if (!document.text.trim()) {
    throw new PdfError(EMPTY_TEXT_MESSAGE, 'unsupported');
  }
  return markdownFromDocument(document);
}
