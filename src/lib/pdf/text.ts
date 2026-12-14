import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { PdfInput } from '@/types/pdf';
import { PdfError } from './errors';
import './promise-try-polyfill';

type PdfJsModule = typeof import('pdfjs-dist');

let pdfjsPromise: Promise<PdfJsModule> | null = null;

async function getPdfjs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((module) => {
      module.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      return module;
    });
  }
  return pdfjsPromise;
}

async function openDocument(data: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = await getPdfjs();
  try {
    return await pdfjs.getDocument({
      data: new Uint8Array(data),
      useSystemFonts: true,
      verbosity: 0,
    }).promise;
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'PasswordException') {
      throw new PdfError(
        'This PDF is password-protected. Remove the password with the app that created it, then try again.',
        'encrypted',
      );
    }
    throw new PdfError('This PDF could not be read for text extraction. It may be damaged.', 'invalid');
  }
}

type Line = {
  y: number;
  items: Array<{ x: number; width: number; text: string }>;
};

/**
 * Extracts a page's text layer in reading order. Groups text runs by vertical
 * position so paragraphs stay readable without inserting a thousand line breaks.
 */
function pageTextFromItems(items: Array<{ str?: string; transform?: number[]; width?: number }>): string {
  const lines: Line[] = [];

  for (const item of items) {
    const text = item.str ?? '';
    if (!text) continue;
    const transform = item.transform ?? [1, 0, 0, 1, 0, 0];
    const x = transform[4] ?? 0;
    const y = transform[5] ?? 0;
    const width = item.width ?? text.length * 5;

    const line = lines.find((candidate) => Math.abs(candidate.y - y) <= 2.5);
    if (line) {
      line.items.push({ x, width, text });
    } else {
      lines.push({ y, items: [{ x, width, text }] });
    }
  }

  lines.sort((a, b) => b.y - a.y);
  return lines
    .map((line) => {
      const sorted = [...line.items].sort((a, b) => a.x - b.x);
      let result = '';
      let previousEnd: number | null = null;
      for (const item of sorted) {
        if (
          previousEnd !== null &&
          item.x - previousEnd > 1.5 &&
          !/\s$/.test(result) &&
          !/^\s/.test(item.text)
        ) {
          result += ' ';
        }
        result += item.text;
        previousEnd = item.x + item.width;
      }
      return result.replace(/\s+/g, ' ').trim();
    })
    .filter(Boolean)
    .join('\n');
}

export type ExtractTextOptions = {
  /** One-based page numbers. Omit for every page. */
  pages?: number[];
  pageMarkers?: boolean;
};

export type ExtractedText = {
  pages: string[];
  text: string;
  title?: string;
  author?: string;
};

export async function extractPdfText(
  input: PdfInput,
  options: ExtractTextOptions = {},
): Promise<ExtractedText> {
  const document = await openDocument(input.data);
  const total = document.numPages;
  if (!total) {
    await document.loadingTask.destroy();
    throw new PdfError('This PDF has no pages.', 'empty');
  }

  const pageNumbers = options.pages?.length
    ? [...new Set(options.pages.filter((page) => Number.isInteger(page) && page >= 1 && page <= total))]
    : Array.from({ length: total }, (_, index) => index + 1);

  if (!pageNumbers.length) {
    await document.loadingTask.destroy();
    throw new RangeError(`Choose pages between 1 and ${total}.`);
  }
  if (pageNumbers.length > 500) {
    await document.loadingTask.destroy();
    throw new RangeError('Extract text from 500 pages or fewer at a time.');
  }

  let title: string | undefined;
  let author: string | undefined;
  try {
    const metadata = await document.getMetadata();
    const info = metadata.info as Record<string, unknown>;
    title = typeof info.Title === 'string' && info.Title.trim() ? info.Title.trim() : undefined;
    author = typeof info.Author === 'string' && info.Author.trim() ? info.Author.trim() : undefined;
  } catch {
    // Metadata is optional.
  }

  const pages: string[] = [];
  try {
    for (const pageNumber of pageNumbers) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const items = content.items as Array<{ str?: string; transform?: number[]; width?: number }>;
      pages.push(pageTextFromItems(items));
      page.cleanup();
    }
  } finally {
    await document.loadingTask.destroy();
  }

  if (!pages.some((page) => page.trim())) {
    throw new PdfError(
      'No text layer was found. This looks like a scanned PDF, so there is nothing to extract. Try the PDF to images tool, or run OCR in another app first.',
      'unsupported',
    );
  }

  const text = pages
    .map((page, index) => {
      const marker = options.pageMarkers ? `--- Page ${pageNumbers[index]} ---\n` : '';
      return `${marker}${page}`;
    })
    .join('\n\n')
    .trim();

  return { pages, text, title, author };
}

/** A lightweight Markdown rendering of extracted text, with page separators. */
export function textToMarkdown(extracted: ExtractedText, title: string): string {
  const heading = extracted.title || title.replace(/\.pdf$/i, '');
  const body = extracted.pages
    .map((page, index) => `## Page ${index + 1}\n\n${page.trim() || '_No text on this page._'}`)
    .join('\n\n');
  return `# ${heading}\n\n${body}\n`;
}

/** Builds a text-first .docx. Visual layout is intentionally not reproduced. */
export async function textToDocx(
  extracted: ExtractedText,
  title: string,
  includePageBreaks: boolean,
): Promise<Uint8Array> {
  const { Document, Packer, PageBreak, Paragraph, TextRun } = await import('docx');
  const children: InstanceType<typeof Paragraph>[] = [];

  extracted.pages.forEach((page, pageIndex) => {
    if (pageIndex > 0 && includePageBreaks) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
    const lines = page
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (!lines.length) {
      children.push(new Paragraph({ text: '' }));
      return;
    }
    for (const line of lines) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 22 })],
          spacing: { after: 120 },
        }),
      );
    }
  });

  const doc = new Document({
    creator: 'PDFNest',
    title: extracted.title || title,
    description: 'Text extracted locally by PDFNest. Layout is not preserved.',
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}
