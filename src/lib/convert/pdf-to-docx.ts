import type { PdfInput } from '@/types/pdf';
import { PdfError } from '@/lib/pdf/errors';
import { extractText, type ExtractedDocument } from './text-extract';
import { headingLevelFor, medianFontSize } from './pdf-to-markdown';
import { EMPTY_TEXT_MESSAGE } from './pdf-to-text';

export type PdfToDocxOptions = {
  pageBreaks?: boolean;
  detectHeadings?: boolean;
};

/**
 * Builds a Word document from already-extracted text. Exported separately so
 * the pure document writer can be tested without pdf.js.
 */
export async function buildDocxFromDocument(
  document: ExtractedDocument,
  options: PdfToDocxOptions = {},
): Promise<Uint8Array> {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx');

  const pageBreaks = options.pageBreaks ?? true;
  const detectHeadings = options.detectHeadings ?? true;
  const bodyFontSize = medianFontSize(document.pages.flatMap((page) => page.lines));
  const children: Array<InstanceType<typeof Paragraph>> = [];

  for (let pageIndex = 0; pageIndex < document.pages.length; pageIndex += 1) {
    const page = document.pages[pageIndex]!;
    const startsNewWordPage = pageBreaks && pageIndex > 0;

    if (!page.lines.length) {
      if (startsNewWordPage) {
        children.push(new Paragraph({ pageBreakBefore: true }));
      }
      continue;
    }

    for (let lineIndex = 0; lineIndex < page.lines.length; lineIndex += 1) {
      const line = page.lines[lineIndex]!;
      const level = detectHeadings ? headingLevelFor(line.fontSize, bodyFontSize) : 0;
      const heading =
        level === 1
          ? HeadingLevel.HEADING_1
          : level === 2
            ? HeadingLevel.HEADING_2
            : level === 3
              ? HeadingLevel.HEADING_3
              : undefined;

      children.push(
        new Paragraph({
          pageBreakBefore: startsNewWordPage && lineIndex === 0,
          heading,
          spacing: heading ? undefined : { after: 60, line: 276 },
          children: [
            new TextRun({
              text: line.text,
              font: 'Calibri',
              // Half-points: 22 = 11 pt. Heading sizes come from Word's styles.
              size: heading ? undefined : 22,
            }),
          ],
        }),
      );
    }
  }

  if (!children.length) {
    children.push(new Paragraph({ children: [new TextRun({ text: '', font: 'Calibri', size: 22 })] }));
  }

  const doc = new Document({
    creator: 'Sheaf',
    title: 'Converted from PDF',
    description: 'Converted from PDF by Sheaf. Layout is approximate.',
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: 22 },
          paragraph: { spacing: { after: 120, line: 276 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 },
          },
        },
        children,
      },
    ],
  });

  if (typeof window !== 'undefined' && typeof Packer.toBlob === 'function') {
    const blob = await Packer.toBlob(doc);
    return new Uint8Array(await blob.arrayBuffer());
  }

  const buffer = await Packer.toBuffer(doc);
  return new Uint8Array(buffer);
}

/**
 * Converts the PDF's text layer into a Word document. Text is reflowed into
 * paragraphs; columns, tables, and exact spacing are approximate.
 */
export async function pdfToDocx(
  input: PdfInput,
  options?: PdfToDocxOptions,
): Promise<Uint8Array> {
  const document = await extractText(input);
  if (!document.text.trim()) {
    throw new PdfError(EMPTY_TEXT_MESSAGE, 'unsupported');
  }
  return buildDocxFromDocument(document, options);
}
