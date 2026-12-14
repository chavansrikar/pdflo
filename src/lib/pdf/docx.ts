import type { PDFFont } from 'pdf-lib';
import { loadPdfLib } from './pdf-lib-lazy';
import { PdfError } from './errors';

export type DocxPageSize = 'a4' | 'letter';

export type DocxToPdfOptions = {
  pageSize: DocxPageSize;
  margin: number;
  fontSize: number;
};

export type DocBlock = {
  text: string;
  style: 'title' | 'heading1' | 'heading2' | 'body' | 'table';
  pageBreakAfter: boolean;
};

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function localName(node: Element): string {
  return node.localName || node.nodeName.split(':').pop() || '';
}

function attribute(node: Element, name: string): string | null {
  return node.getAttribute(`w:${name}`) ?? node.getAttributeNS(W_NS, name);
}

function descendants(root: Element, name: string): Element[] {
  return Array.from(root.getElementsByTagName('*')).filter((node) => localName(node) === name);
}

function children(root: Element, name: string): Element[] {
  return Array.from(root.children).filter((node) => localName(node) === name);
}

/** Read the words inside a paragraph, including tabs and explicit line breaks. */
function paragraphText(paragraph: Element): { text: string; pageBreakAfter: boolean } {
  let text = '';
  let pageBreakAfter = false;

  const walk = (node: Node): void => {
    if (node.nodeType === 3) return;
    if (node.nodeType !== 1) return;

    const element = node as Element;
    const name = localName(element);

    if (name === 't') {
      text += element.textContent ?? '';
      return;
    }
    if (name === 'tab') {
      text += '    ';
      return;
    }
    if (name === 'br') {
      if (attribute(element, 'type') === 'page') pageBreakAfter = true;
      else text += '\n';
      return;
    }

    for (const child of Array.from(element.childNodes)) walk(child);
  };

  for (const child of Array.from(paragraph.childNodes)) walk(child);
  return { text, pageBreakAfter };
}

function styleOf(paragraph: Element): DocBlock['style'] {
  const pStyle = descendants(paragraph, 'pStyle')[0];
  const value = (pStyle ? attribute(pStyle, 'val') : null)?.toLowerCase() ?? '';

  if (/title/.test(value)) return 'title';
  if (/heading1|heading 1|^1$/.test(value)) return 'heading1';
  if (/heading2|heading 2|^2$/.test(value)) return 'heading2';
  if (descendants(paragraph, 'numPr').length) return 'body';
  return 'body';
}

function tableBlock(table: Element): DocBlock {
  const rows = children(table, 'tr').map((row) =>
    children(row, 'tc')
      .map((cell) => {
        const text = descendants(cell, 'p')
          .map((paragraph) => paragraphText(paragraph).text)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        return text;
      })
      .filter(Boolean)
      .join('  |  '),
  );

  return {
    text: rows.filter(Boolean).join('\n'),
    style: 'table',
    pageBreakAfter: false,
  };
}

/** Map Word punctuation to WinAnsi so pdf-lib's standard fonts can draw it. */
export function sanitizeText(input: string): string {
  return input
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u00A0\u2007\u202F]/g, ' ')
    .replace(/[^\x09\x0A\x20-\x7E\u00A1-\u00FF]/g, '?');
}

/** Parse the WordprocessingML body into text-first blocks in document order. */
export function parseDocxXml(xml: string, coreXml?: string): { blocks: DocBlock[]; title?: string } {
  const parser = new DOMParser();
  const documentXml = parser.parseFromString(xml, 'application/xml');
  if (documentXml.getElementsByTagName('parsererror').length) {
    throw new PdfError('That .docx could not be read. It may be damaged.', 'invalid');
  }

  const body = descendants(documentXml.documentElement, 'body')[0];
  if (!body) throw new PdfError('That .docx has no document body.', 'invalid');

  const blocks: DocBlock[] = [];

  for (const element of Array.from(body.children)) {
    const name = localName(element);

    if (name === 'p') {
      const { text, pageBreakAfter } = paragraphText(element);
      const clean = sanitizeText(text).replace(/\s+/g, ' ').trim();
      if (clean) blocks.push({ text: clean, style: styleOf(element), pageBreakAfter });
      else if (pageBreakAfter && blocks.length) blocks[blocks.length - 1]!.pageBreakAfter = true;
      continue;
    }

    if (name === 'tbl') {
      const block = tableBlock(element);
      if (block.text) blocks.push(block);
    }
  }

  let title: string | undefined;
  if (coreXml) {
    const core = parser.parseFromString(coreXml, 'application/xml');
    const titleNode = descendants(core.documentElement, 'title')[0];
    const value = titleNode?.textContent?.trim();
    if (value) title = sanitizeText(value);
  }

  return { blocks, title };
}

/** Split one line into wrapped lines that fit the available width. */
export function wrapLine(line: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = line.split(/\s+/).filter(Boolean);
  if (!words.length) return [''];

  const result: string[] = [];
  let current = '';

  const pushCurrent = (): void => {
    if (current) result.push(current);
    current = '';
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;

    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }

    pushCurrent();

    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word;
      continue;
    }

    // Very long unbroken strings are split character by character.
    let chunk = '';
    for (const character of word) {
      if (chunk && font.widthOfTextAtSize(chunk + character, size) > maxWidth) {
        result.push(chunk);
        chunk = character;
      } else {
        chunk += character;
      }
    }
    current = chunk;
  }

  pushCurrent();
  return result;
}

const PAGE_SIZES: Record<DocxPageSize, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

function blockStyle(block: DocBlock, fontSize: number) {
  switch (block.style) {
    case 'title':
      return { font: 'bold' as const, size: fontSize * 1.8, gap: fontSize * 1.4 };
    case 'heading1':
      return { font: 'bold' as const, size: fontSize * 1.45, gap: fontSize * 0.9 };
    case 'heading2':
      return { font: 'bold' as const, size: fontSize * 1.2, gap: fontSize * 0.7 };
    case 'table':
      return { font: 'regular' as const, size: fontSize * 0.95, gap: fontSize * 0.8 };
    default:
      return { font: 'regular' as const, size: fontSize, gap: fontSize * 0.6 };
  }
}

/** Convert a .docx entirely in the browser. No network request is made. */
export async function docxToPdf(data: ArrayBuffer, options: DocxToPdfOptions): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(data);
  const documentFile = zip.file('word/document.xml');
  if (!documentFile) {
    throw new PdfError('This file is not a Word .docx document.', 'invalid');
  }

  const documentXml = await documentFile.async('string');
  let coreXml: string | undefined;
  try {
    coreXml = await zip.file('docProps/core.xml')?.async('string');
  } catch {
    coreXml = undefined;
  }

  const { blocks, title } = parseDocxXml(documentXml, coreXml);
  if (!blocks.length) {
    throw new PdfError('This document has no text to convert.', 'empty');
  }

  const pdf = await PDFDocument.create();
  pdf.setTitle(title ?? 'Word document');
  pdf.setCreator('PDFNest');
  pdf.setProducer('PDFNest');
  pdf.setCreationDate(new Date());

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fonts = { regular, bold };

  const [width, height] = PAGE_SIZES[options.pageSize];
  const margin = Math.max(18, Math.min(96, options.margin));
  const maxTextWidth = width - margin * 2;

  let page = pdf.addPage([width, height]);
  let y = height - margin;

  const addPage = (): void => {
    page = pdf.addPage([width, height]);
    y = height - margin;
  };

  for (const block of blocks) {
    if (block.pageBreakAfter && y < height - margin) addPage();

    const style = blockStyle(block, options.fontSize);
    const font = fonts[style.font];
    const lineHeight = style.size * 1.35;

    for (const rawLine of block.text.split('\n')) {
      for (const line of wrapLine(rawLine.trim(), font, style.size, maxTextWidth)) {
        if (y - lineHeight < margin) addPage();
        page.drawText(line, {
          x: margin,
          y,
          size: style.size,
          font,
          color: rgb(0.09, 0.09, 0.08),
        });
        y -= lineHeight;
      }
    }

    y -= style.gap;
  }

  return pdf.save();
}
