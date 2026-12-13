import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { PdfError } from '@/lib/pdf/errors';
import { sealPdf } from '@/lib/pdf/io';

export type HtmlPdfOptions = {
  pageSize?: 'a4' | 'letter';
  margin?: number; // points
  title?: string;
  fontBytes?: {
    regular: Uint8Array;
    bold: Uint8Array;
    italic?: Uint8Array;
    boldItalic?: Uint8Array;
  };
};

export type FontName = 'regular' | 'bold' | 'italic' | 'boldItalic';

const A4: readonly [number, number] = [595.28, 841.89];
const LETTER: readonly [number, number] = [612, 792];
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_IMAGES = 40;
const MAX_NODES = 60_000;
const MAX_PAGES = 2_000;
const MAX_DEPTH = 80;
const BODY_SIZE = 11;
const TABLE_SIZE = 9.5;
const TABLE_LINE_HEIGHT = 1.4;
const CELL_PADDING = 5;
const GRID_COLOR = rgb(0.78, 0.79, 0.77);
const INK = rgb(0.13, 0.13, 0.12);
const MUTED = rgb(0.4, 0.41, 0.39);
const LINK_COLOR = rgb(0.13, 0.32, 0.6);

const FONT_FILES: Record<FontName, string> = {
  regular: 'NotoSans-Regular.ttf',
  bold: 'NotoSans-Bold.ttf',
  italic: 'NotoSans-Italic.ttf',
  boldItalic: 'NotoSans-BoldItalic.ttf',
};

const FONT_URLS: Record<FontName, string> = {
  regular: '/fonts/NotoSans-Regular.ttf',
  bold: '/fonts/NotoSans-Bold.ttf',
  italic: '/fonts/NotoSans-Italic.ttf',
  boldItalic: '/fonts/NotoSans-BoldItalic.ttf',
};

const fontCache = new Map<FontName, Promise<Uint8Array>>();

function readNodeFont(name: FontName): Uint8Array | null {
  try {
    const getBuiltin = (
      globalThis as {
        process?: { getBuiltinModule?: (id: string) => unknown };
      }
    ).process?.getBuiltinModule;
    if (!getBuiltin) return null;
    const fs = getBuiltin('node:fs') as { readFileSync: (path: URL) => Uint8Array };
    const url = new URL(`../../../public/fonts/${FONT_FILES[name]}`, import.meta.url);
    return new Uint8Array(fs.readFileSync(url));
  } catch {
    return null;
  }
}

/**
 * Loads one of the bundled Noto Sans files. The browser fetches it from
 * /fonts; Node (unit tests) reads the same file from disk. The promise is
 * cached so repeated conversions do not download or read it again.
 */
export function loadBrowserFont(name: FontName): Promise<Uint8Array> {
  const cached = fontCache.get(name);
  if (cached) return cached;

  const pending = (async () => {
    if (typeof window === 'undefined') {
      const fromDisk = readNodeFont(name);
      if (fromDisk) return fromDisk;
    }
    if (typeof fetch !== 'function') {
      throw new PdfError('The PDF font could not be loaded in this browser.', 'internal');
    }
    let response: Response;
    try {
      response = await fetch(FONT_URLS[name]);
    } catch {
      throw new PdfError('The PDF font could not be loaded. Check your connection and try again.', 'internal');
    }
    if (!response.ok) {
      throw new PdfError('The PDF font could not be loaded. Check your connection and try again.', 'internal');
    }
    return new Uint8Array(await response.arrayBuffer());
  })();

  pending.catch(() => fontCache.delete(name));
  fontCache.set(name, pending);
  return pending;
}

async function loadFontSet(): Promise<Record<FontName, Uint8Array>> {
  const [regular, bold, italic, boldItalic] = await Promise.all([
    loadBrowserFont('regular'),
    loadBrowserFont('bold'),
    loadBrowserFont('italic'),
    loadBrowserFont('boldItalic'),
  ]);
  return { regular, bold, italic, boldItalic };
}

type FontSet = {
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  boldItalic: PDFFont;
};

async function embedFonts(document: PDFDocument, bytes: Record<FontName, Uint8Array>): Promise<FontSet> {
  const fontkitModule = await import('@pdf-lib/fontkit');
  const fontkit =
    (fontkitModule as unknown as { default?: unknown }).default ?? fontkitModule;
  document.registerFontkit(
    fontkit as unknown as Parameters<typeof document.registerFontkit>[0],
  );
  const regular = await document.embedFont(bytes.regular, { subset: true });
  const bold = await document.embedFont(bytes.bold, { subset: true });
  const italic = bytes.italic ? await document.embedFont(bytes.italic, { subset: true }) : regular;
  const boldItalic = bytes.boldItalic ? await document.embedFont(bytes.boldItalic, { subset: true }) : bold;
  return { regular, bold, italic, boldItalic };
}

/* -------------------------------------------------------------------------- */
/* Inline model                                                               */
/* -------------------------------------------------------------------------- */

type RunStyle = { bold?: boolean; italic?: boolean; underline?: boolean; link?: boolean };
type Run = { text: string; style: RunStyle; hardBreak?: boolean };
type LinePart = { text: string; font: PDFFont; width: number; underline?: boolean; link?: boolean };
type Line = { parts: LinePart[]; width: number; size: number; height: number };
type PdfColor = ReturnType<typeof rgb>;

type ParagraphBlock = {
  kind: 'paragraph';
  runs: Run[];
  size: number;
  lineHeightFactor: number;
  indent: number;
  spaceBefore: number;
  spaceAfter: number;
  quote: boolean;
  code: boolean;
  marker?: string;
  color?: PdfColor;
};

type RuleBlock = { kind: 'rule' };

type ImageBlock = {
  kind: 'image';
  src: string;
  alt: string;
  width?: number;
  height?: number;
  image?: PDFImage;
  omitted?: boolean;
};

type TableCell = { runs: Run[]; header: boolean };
type TableRow = { cells: TableCell[]; header: boolean };
type TableBlock = { kind: 'table'; header: TableRow | null; rows: TableRow[] };
type Block = ParagraphBlock | RuleBlock | ImageBlock | TableBlock;

function pickFont(style: RunStyle, fonts: FontSet): PDFFont {
  if (style.bold && style.italic) return fonts.boldItalic;
  if (style.bold) return fonts.bold;
  if (style.italic) return fonts.italic;
  return fonts.regular;
}

function normalizeText(value: string | null): string {
  if (!value) return '';
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
}

function trimRuns(runs: Run[]): Run[] {
  const copy = runs.map((run) => ({ ...run, style: { ...run.style } }));
  while (copy.length && copy[0]!.hardBreak) copy.shift();
  while (copy.length && copy[copy.length - 1]!.hardBreak) copy.pop();
  const first = copy[0];
  if (first && !first.hardBreak) first.text = first.text.replace(/^\s+/, '');
  const last = copy[copy.length - 1];
  if (last && !last.hardBreak) last.text = last.text.replace(/\s+$/, '');
  return copy.filter((run) => run.hardBreak || run.text.length > 0);
}

function hasText(runs: Run[]): boolean {
  return runs.some((run) => !run.hardBreak && run.text.trim().length > 0);
}

type Token =
  | { hardBreak: true }
  | { hardBreak?: false; text: string; style: RunStyle; spaceBefore: boolean };

function tokenize(runs: Run[]): Token[] {
  const tokens: Token[] = [];
  let pendingSpace = false;
  for (const run of runs) {
    if (run.hardBreak) {
      tokens.push({ hardBreak: true });
      pendingSpace = false;
      continue;
    }
    for (const chunk of run.text.split(/(\s+)/)) {
      if (!chunk) continue;
      if (/^\s+$/.test(chunk)) {
        pendingSpace = true;
        continue;
      }
      tokens.push({ text: chunk, style: run.style, spaceBefore: pendingSpace });
      pendingSpace = false;
    }
  }
  return tokens;
}

function buildLines(
  runs: Run[],
  maxWidth: number,
  size: number,
  fonts: FontSet,
  lineHeightFactor: number,
): Line[] {
  const tokens = tokenize(runs);
  const lines: Line[] = [];
  const height = size * lineHeightFactor;
  let parts: LinePart[] = [];
  let width = 0;

  const pushPart = (text: string, style: RunStyle, partWidth: number) => {
    parts.push({
      text,
      font: pickFont(style, fonts),
      width: partWidth,
      underline: style.underline,
      link: style.link,
    });
    width += partWidth;
  };

  const flush = () => {
    lines.push({ parts, width, size, height });
    parts = [];
    width = 0;
  };

  for (const token of tokens) {
    if (token.hardBreak) {
      flush();
      continue;
    }

    const font = pickFont(token.style, fonts);
    const wordWidth = font.widthOfTextAtSize(token.text, size);
    const spaceWidth =
      token.spaceBefore && parts.length ? font.widthOfTextAtSize(' ', size) : 0;

    if (width + spaceWidth + wordWidth <= maxWidth || (!parts.length && wordWidth <= maxWidth)) {
      if (spaceWidth) pushPart(' ', token.style, spaceWidth);
      pushPart(token.text, token.style, wordWidth);
      continue;
    }

    if (parts.length) flush();

    if (wordWidth <= maxWidth) {
      pushPart(token.text, token.style, wordWidth);
      continue;
    }

    // A single word wider than the column: split it by code point.
    let chunk = '';
    let chunkWidth = 0;
    for (const character of token.text) {
      const charWidth = font.widthOfTextAtSize(character, size);
      if (chunk && chunkWidth + charWidth > maxWidth) {
        pushPart(chunk, token.style, chunkWidth);
        flush();
        chunk = '';
        chunkWidth = 0;
      }
      chunk += character;
      chunkWidth += charWidth;
    }
    if (chunk) pushPart(chunk, token.style, chunkWidth);
  }

  if (parts.length) flush();
  if (!lines.length) lines.push({ parts: [], width: 0, size, height });
  return lines;
}

/* -------------------------------------------------------------------------- */
/* HTML walk                                                                  */
/* -------------------------------------------------------------------------- */

type WalkContext = { indent: number; quote: boolean; baseStyle: RunStyle };
type WalkState = { nodes: number };

const HEADINGS: Record<string, { size: number; before: number; after: number }> = {
  h1: { size: 24, before: 16, after: 10 },
  h2: { size: 19, before: 14, after: 8 },
  h3: { size: 15.5, before: 12, after: 6 },
  h4: { size: 13.5, before: 10, after: 5 },
  h5: { size: 12, before: 8, after: 4 },
  h6: { size: 11, before: 8, after: 4 },
};

const IGNORED = new Set([
  'script',
  'style',
  'head',
  'title',
  'meta',
  'link',
  'base',
  'template',
  'noscript',
  'svg',
  'canvas',
  'video',
  'audio',
  'source',
  'track',
  'iframe',
  'object',
  'embed',
  'map',
  'area',
  'input',
  'button',
  'select',
  'textarea',
  'colgroup',
  'col',
]);

const BLOCK_TAGS = new Set([
  'address',
  'article',
  'aside',
  'blockquote',
  'body',
  'center',
  'dd',
  'details',
  'div',
  'dl',
  'dt',
  'fieldset',
  'figcaption',
  'figure',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'html',
  'li',
  'main',
  'nav',
  'ol',
  'p',
  'pre',
  'section',
  'summary',
  'table',
  'ul',
]);

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

function tagName(element: Element): string {
  return (element.tagName || element.nodeName || '').toLowerCase();
}

function isHidden(element: Element): boolean {
  if (element.hasAttribute('hidden')) return true;
  const style = element.getAttribute('style');
  return Boolean(style && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(style));
}

function collectChildren(element: Element, style: RunStyle, out: Run[], depth: number): void {
  for (const child of Array.from(element.childNodes)) {
    collectInline(child, style, out, depth + 1);
  }
}

function collectInline(node: Node, style: RunStyle, out: Run[], depth = 0): void {
  if (depth > MAX_DEPTH) return;
  if (node.nodeType === 3) {
    const text = normalizeText(node.nodeValue);
    if (text) out.push({ text, style });
    return;
  }
  if (!isElement(node)) return;

  const element = node;
  if (isHidden(element)) return;
  const tag = tagName(element);
  if (IGNORED.has(tag)) return;

  switch (tag) {
    case 'br':
      out.push({ text: '', style, hardBreak: true });
      return;
    case 'strong':
    case 'b':
      collectChildren(element, { ...style, bold: true }, out, depth);
      return;
    case 'em':
    case 'i':
    case 'cite':
    case 'dfn':
    case 'var':
      collectChildren(element, { ...style, italic: true }, out, depth);
      return;
    case 'u':
    case 'ins':
      collectChildren(element, { ...style, underline: true }, out, depth);
      return;
    case 'a':
      collectChildren(element, { ...style, underline: true, link: true }, out, depth);
      return;
    case 'img': {
      const alt = (element.getAttribute('alt') ?? '').trim();
      out.push({ text: alt ? `[image: ${alt}]` : '[image]', style });
      return;
    }
    case 'table':
      return;
    default:
      collectChildren(element, style, out, depth);
  }
}

function collectElementRuns(element: Element, style: RunStyle): Run[] {
  const runs: Run[] = [];
  collectChildren(element, style, runs, 0);
  return trimRuns(runs);
}

function paragraph(runs: Run[], ctx: WalkContext, extra: Partial<ParagraphBlock> = {}): ParagraphBlock {
  return {
    kind: 'paragraph',
    runs,
    size: extra.size ?? BODY_SIZE,
    lineHeightFactor: extra.lineHeightFactor ?? 1.45,
    indent: extra.indent ?? ctx.indent,
    spaceBefore: extra.spaceBefore ?? 0,
    spaceAfter: extra.spaceAfter ?? 7,
    quote: extra.quote ?? ctx.quote,
    code: extra.code ?? false,
    marker: extra.marker,
    color: extra.color,
  };
}

function parseDimension(value: string | null): number | undefined {
  if (!value) return undefined;
  const match = /^\s*(\d+(?:\.\d+)?)\s*(?:px)?\s*$/i.exec(value);
  if (!match) return undefined;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function imageBlock(element: Element): ImageBlock {
  return {
    kind: 'image',
    src: (element.getAttribute('src') ?? '').trim(),
    alt: (element.getAttribute('alt') ?? '').trim(),
    width: parseDimension(element.getAttribute('width')),
    height: parseDimension(element.getAttribute('height')),
  };
}

function addPre(element: Element, ctx: WalkContext, out: Block[]): void {
  const text = (element.textContent ?? '').replace(/\r\n?/g, '\n');
  if (!text.trim()) return;
  const runs: Run[] = [];
  const sourceLines = text.split('\n');
  sourceLines.forEach((line, index) => {
    if (index > 0) runs.push({ text: '', style: {}, hardBreak: true });
    const expanded = line.replace(/\t/g, '    ');
    if (expanded) runs.push({ text: expanded, style: {} });
  });
  const trimmed = trimRuns(runs);
  if (!hasText(trimmed)) return;
  out.push(
    paragraph(trimmed, ctx, {
      size: 9.5,
      lineHeightFactor: 1.4,
      indent: ctx.indent + 8,
      spaceBefore: 4,
      spaceAfter: 8,
      code: true,
    }),
  );
}

function walkList(
  element: Element,
  ctx: WalkContext,
  out: Block[],
  state: WalkState,
  depth: number,
): void {
  if (depth > MAX_DEPTH) return;
  const ordered = tagName(element) === 'ol';
  const startValue = Number.parseInt(element.getAttribute('start') ?? '', 10);
  let itemNumber = Number.isFinite(startValue) ? startValue : 1;
  const itemCtx: WalkContext = { ...ctx, indent: ctx.indent + 18 };
  const items = Array.from(element.children).filter((child) => tagName(child) === 'li');

  for (const item of items) {
    state.nodes += 1;
    if (state.nodes > MAX_NODES) {
      throw new PdfError('This HTML is too complex to convert. Try a simpler document.', 'too-large');
    }

    const runs: Run[] = [];
    const nestedLists: Element[] = [];

    for (const child of Array.from(item.childNodes)) {
      if (child.nodeType === 3) {
        const text = normalizeText(child.nodeValue);
        if (text) runs.push({ text, style: itemCtx.baseStyle });
        continue;
      }
      if (!isElement(child)) continue;
      const childTag = tagName(child);
      if (childTag === 'ul' || childTag === 'ol') {
        nestedLists.push(child);
        continue;
      }
      if (isHidden(child) || IGNORED.has(childTag)) continue;
      if (BLOCK_TAGS.has(childTag) && runs.length) {
        runs.push({ text: '', style: itemCtx.baseStyle, hardBreak: true });
      }
      collectInline(child, itemCtx.baseStyle, runs, 0);
    }

    const trimmed = trimRuns(runs);
    if (hasText(trimmed)) {
      out.push(
        paragraph(trimmed, itemCtx, {
          spaceAfter: 3,
          marker: ordered ? `${itemNumber}.` : '\u2022',
        }),
      );
    }
    itemNumber += 1;

    for (const nested of nestedLists) {
      walkList(nested, itemCtx, out, state, depth + 1);
    }
  }
}

function walkTable(
  element: Element,
  out: Block[],
  state: WalkState,
): void {
  const rows: TableRow[] = [];
  let header: TableRow | null = null;
  const rowElements = Array.from(element.querySelectorAll('tr'));

  for (const rowElement of rowElements) {
    state.nodes += 1;
    if (state.nodes > MAX_NODES) {
      throw new PdfError('This HTML is too complex to convert. Try a simpler document.', 'too-large');
    }

    // Ignore rows that belong to a nested table.
    let parent = rowElement.parentElement;
    let nested = false;
    while (parent && parent !== element) {
      if (tagName(parent) === 'table') {
        nested = true;
        break;
      }
      parent = parent.parentElement;
    }
    if (nested) continue;

    const cells: TableCell[] = [];
    for (const cell of Array.from(rowElement.children)) {
      const cellTag = tagName(cell);
      if (cellTag !== 'td' && cellTag !== 'th') continue;
      const runs = collectElementRuns(cell, { bold: cellTag === 'th' });
      cells.push({ runs, header: cellTag === 'th' });
    }
    if (!cells.length) continue;

    let inHead = false;
    let ancestor = rowElement.parentElement;
    while (ancestor && ancestor !== element) {
      if (tagName(ancestor) === 'thead') {
        inHead = true;
        break;
      }
      ancestor = ancestor.parentElement;
    }

    const isHeader =
      !header && rows.length === 0 && (inHead || cells.every((cell) => cell.header));
    const row: TableRow = { cells, header: isHeader };
    if (isHeader) header = row;
    else rows.push(row);
  }

  if (header || rows.length) out.push({ kind: 'table', header, rows });
}

function walkBlock(
  element: Element,
  ctx: WalkContext,
  out: Block[],
  state: WalkState,
  depth: number,
): void {
  if (depth > MAX_DEPTH) {
    throw new PdfError('This HTML is nested too deeply to lay out. Try a simpler document.', 'unsupported');
  }
  if (isHidden(element)) return;

  const tag = tagName(element);
  if (IGNORED.has(tag)) return;

  state.nodes += 1;
  if (state.nodes > MAX_NODES) {
    throw new PdfError('This HTML is too complex to convert. Try a simpler document.', 'too-large');
  }

  if (/^h[1-6]$/.test(tag)) {
    const runs = collectElementRuns(element, { ...ctx.baseStyle, bold: true });
    if (!hasText(runs)) return;
    const spec = HEADINGS[tag]!;
    out.push(
      paragraph(runs, ctx, {
        size: spec.size,
        spaceBefore: spec.before,
        spaceAfter: spec.after,
      }),
    );
    return;
  }

  switch (tag) {
    case 'p': {
      const images = Array.from(element.querySelectorAll('img'));
      const plain = normalizeText(element.textContent).trim();
      if (!plain && images.length) {
        for (const image of images) out.push(imageBlock(image));
        return;
      }
      const runs = collectElementRuns(element, ctx.baseStyle);
      if (hasText(runs)) out.push(paragraph(runs, ctx));
      return;
    }
    case 'ul':
    case 'ol':
      walkList(element, ctx, out, state, depth);
      return;
    case 'li': {
      const runs = collectElementRuns(element, ctx.baseStyle);
      if (hasText(runs)) out.push(paragraph(runs, ctx, { marker: '\u2022' }));
      return;
    }
    case 'blockquote':
      walkContainer(
        element,
        {
          ...ctx,
          indent: ctx.indent + 14,
          quote: true,
          baseStyle: { ...ctx.baseStyle, italic: true },
        },
        out,
        state,
        depth + 1,
      );
      return;
    case 'pre':
      addPre(element, ctx, out);
      return;
    case 'hr':
      out.push({ kind: 'rule' });
      return;
    case 'table':
      walkTable(element, out, state);
      return;
    case 'img':
      out.push(imageBlock(element));
      return;
    case 'figcaption': {
      const runs = collectElementRuns(element, { ...ctx.baseStyle, italic: true });
      if (hasText(runs)) {
        out.push(paragraph(runs, ctx, { size: 9.5, spaceAfter: 8, color: MUTED }));
      }
      return;
    }
    case 'dt': {
      const runs = collectElementRuns(element, { ...ctx.baseStyle, bold: true });
      if (hasText(runs)) out.push(paragraph(runs, ctx, { spaceAfter: 2 }));
      return;
    }
    case 'dd': {
      const runs = collectElementRuns(element, ctx.baseStyle);
      if (hasText(runs)) out.push(paragraph(runs, ctx, { indent: ctx.indent + 16, spaceAfter: 5 }));
      return;
    }
    case 'summary': {
      const runs = collectElementRuns(element, { ...ctx.baseStyle, bold: true });
      if (hasText(runs)) out.push(paragraph(runs, ctx, { spaceAfter: 4 }));
      return;
    }
    default:
      walkContainer(element, ctx, out, state, depth + 1);
  }
}

function walkContainer(
  element: Element,
  ctx: WalkContext,
  out: Block[],
  state: WalkState,
  depth: number,
): void {
  if (depth > MAX_DEPTH) {
    throw new PdfError('This HTML is nested too deeply to lay out. Try a simpler document.', 'unsupported');
  }

  let pending: Run[] = [];
  const flush = () => {
    const runs = trimRuns(pending);
    if (hasText(runs)) out.push(paragraph(runs, ctx));
    pending = [];
  };

  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3) {
      const text = normalizeText(child.nodeValue);
      if (text) pending.push({ text, style: ctx.baseStyle });
      continue;
    }
    if (!isElement(child)) continue;
    if (isHidden(child)) continue;

    const tag = tagName(child);
    if (IGNORED.has(tag)) continue;

    if (tag === 'br') {
      pending.push({ text: '', style: ctx.baseStyle, hardBreak: true });
      continue;
    }

    if (tag === 'img') {
      flush();
      out.push(imageBlock(child));
      continue;
    }

    if (BLOCK_TAGS.has(tag)) {
      flush();
      walkBlock(child, ctx, out, state, depth + 1);
      continue;
    }

    collectInline(child, ctx.baseStyle, pending, 0);
  }

  flush();
}

function contentRoot(parsed: Document): Element {
  const body = parsed.body;
  if (body && body.childNodes.length > 0) return body;

  const root = parsed.documentElement;
  if (root && tagName(root) === 'html' && body) return body;

  // Fragment parsing differs between browsers and linkedom: some return the
  // fragment nodes on the document itself rather than inside <body>. Wrap
  // them so the walker sees the same content either way.
  const container = parsed.createElement('div');
  for (const child of Array.from(parsed.childNodes)) {
    if (child.nodeType === 1 || child.nodeType === 3) container.appendChild(child);
  }
  if (!container.childNodes.length && root) container.appendChild(root);
  return container;
}

function buildBlocks(body: Element): Block[] {
  const blocks: Block[] = [];
  const state: WalkState = { nodes: 0 };
  walkContainer(body, { indent: 0, quote: false, baseStyle: {} }, blocks, state, 0);
  return blocks;
}

/* -------------------------------------------------------------------------- */
/* Images                                                                     */
/* -------------------------------------------------------------------------- */

function decodeDataUrl(source: string): { bytes: Uint8Array; mime: string } {
  const comma = source.indexOf(',');
  if (comma < 0) throw new Error('Invalid data URL');
  const meta = source.slice(5, comma);
  const payload = source.slice(comma + 1);
  const mime = (meta.split(';')[0] ?? '').toLowerCase();
  if (/;base64/i.test(meta)) {
    const decode = globalThis.atob;
    if (typeof decode !== 'function') throw new Error('Base64 is unavailable');
    const binary = decode(payload.replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return { bytes, mime };
  }
  return { bytes: new TextEncoder().encode(decodeURIComponent(payload)), mime };
}

/**
 * Resolves one image block. Only embedded `data:` images are read — remote
 * URLs are never fetched. That matches the tool copy, avoids surprising
 * network requests from user-supplied HTML, and means there is no response
 * body to size-check before buffering it. Remote images are marked omitted
 * and counted by the caller for the result note.
 */
async function resolveImage(block: ImageBlock, document: PDFDocument): Promise<void> {
  const source = block.src;
  if (!source) {
    block.omitted = true;
    return;
  }

  let bytes: Uint8Array | null = null;
  let mime = '';

  try {
    if (!/^data:/i.test(source)) {
      block.omitted = true;
      return;
    }
    // Bound the work before decoding: base64 expands bytes by ~4/3, and the
    // decoded length is checked again before embedding.
    if (source.length > MAX_IMAGE_BYTES * 2) {
      block.omitted = true;
      return;
    }
    const decoded = decodeDataUrl(source);
    if (decoded.bytes.byteLength === 0 || decoded.bytes.byteLength > MAX_IMAGE_BYTES) {
      block.omitted = true;
      return;
    }
    bytes = decoded.bytes;
    mime = decoded.mime;
  } catch {
    block.omitted = true;
    return;
  }

  if (!bytes) {
    block.omitted = true;
    return;
  }

  const lower = source.toLowerCase();
  let isPng =
    mime === 'image/png' || lower.startsWith('data:image/png') || /\.png(?:[?#]|$)/.test(lower);
  let isJpeg =
    mime === 'image/jpeg' ||
    mime === 'image/jpg' ||
    lower.startsWith('data:image/jpeg') ||
    /\.jpe?g(?:[?#]|$)/.test(lower);

  if (!isPng && !isJpeg) {
    if (bytes[0] === 0x89 && bytes[1] === 0x50) isPng = true;
    else if (bytes[0] === 0xff && bytes[1] === 0xd8) isJpeg = true;
  }

  if (!isPng && !isJpeg) {
    block.omitted = true;
    return;
  }

  try {
    block.image = isPng ? await document.embedPng(bytes) : await document.embedJpg(bytes);
  } catch {
    block.omitted = true;
  }
}

export type HtmlPdfResult = {
  bytes: Uint8Array;
  /** Images whose src was not a data: URL (remote images are never fetched). */
  omittedRemoteImages: number;
  /** All image blocks that did not make it into the PDF. */
  omittedImages: number;
};

async function resolveImages(
  blocks: Block[],
  document: PDFDocument,
): Promise<HtmlPdfResult['omittedRemoteImages']> {
  const images = blocks.filter((block): block is ImageBlock => block.kind === 'image');
  const omittedRemoteImages = images.filter(
    (block) => block.src && !/^data:/i.test(block.src),
  ).length;
  let count = 0;
  await Promise.all(
    images.map(async (block) => {
      if (count >= MAX_IMAGES) {
        block.omitted = true;
        return;
      }
      count += 1;
      await resolveImage(block, document);
    }),
  );
  return omittedRemoteImages;
}

/* -------------------------------------------------------------------------- */
/* Table preparation                                                          */
/* -------------------------------------------------------------------------- */

function measureRuns(runs: Run[], size: number, fonts: FontSet): number {
  let width = 0;
  let pendingSpace = false;
  for (const run of runs) {
    if (run.hardBreak) {
      pendingSpace = false;
      continue;
    }
    const font = pickFont(run.style, fonts);
    for (const chunk of run.text.split(/(\s+)/)) {
      if (!chunk) continue;
      if (/^\s+$/.test(chunk)) {
        pendingSpace = true;
        continue;
      }
      if (pendingSpace && width > 0) width += font.widthOfTextAtSize(' ', size);
      width += font.widthOfTextAtSize(chunk, size);
      pendingSpace = false;
    }
  }
  return width;
}

function computeColumnWidths(
  rows: TableRow[],
  header: TableRow | null,
  contentWidth: number,
  fonts: FontSet,
): number[] {
  const all = header ? [header, ...rows] : rows;
  const columnCount = Math.max(1, ...all.map((row) => row.cells.length));
  const natural = new Array<number>(columnCount).fill(36);

  for (const row of all) {
    row.cells.forEach((cell, index) => {
      const measured = measureRuns(cell.runs, TABLE_SIZE, fonts) + CELL_PADDING * 2 + 2;
      natural[index] = Math.max(natural[index]!, Math.min(measured, contentWidth * 0.65));
    });
  }

  const total = natural.reduce((sum, width) => sum + width, 0);
  if (!(total > 0)) return new Array<number>(columnCount).fill(contentWidth / columnCount);

  let widths = natural.map((width) => Math.max(28, (width * contentWidth) / total));
  let sum = widths.reduce((value, width) => value + width, 0);
  if (sum > contentWidth) {
    widths = widths.map((width) => Math.max(24, (width * contentWidth) / sum));
    sum = widths.reduce((value, width) => value + width, 0);
  }
  if (sum < contentWidth) {
    widths[widths.length - 1] = widths[widths.length - 1]! + (contentWidth - sum);
  }
  return widths;
}

type PreparedCell = { lines: Line[] };
type PreparedRow = { header: boolean; cells: PreparedCell[]; height: number };

function prepareRow(row: TableRow, widths: number[], fonts: FontSet): PreparedRow {
  const cells = widths.map((width, index) => {
    const cell = row.cells[index];
    const sourceRuns = cell?.runs ?? [];
    const runs = row.header
      ? sourceRuns.map((run) => ({ ...run, style: { ...run.style, bold: true } }))
      : sourceRuns;
    const lines = buildLines(
      runs,
      Math.max(20, width - CELL_PADDING * 2),
      TABLE_SIZE,
      fonts,
      TABLE_LINE_HEIGHT,
    );
    return { lines };
  });
  const lineCount = Math.max(1, ...cells.map((cell) => cell.lines.length));
  return {
    header: row.header,
    cells,
    height: lineCount * TABLE_SIZE * TABLE_LINE_HEIGHT + CELL_PADDING * 2,
  };
}

/* -------------------------------------------------------------------------- */
/* Rendering                                                                  */
/* -------------------------------------------------------------------------- */

class Flow {
  private page: PDFPage;
  private y: number;

  constructor(
    private readonly document: PDFDocument,
    private readonly width: number,
    private readonly height: number,
    private readonly margin: number,
    private readonly fonts: FontSet,
  ) {
    this.page = document.addPage([width, height]);
    this.y = height - margin;
  }

  private get contentWidth(): number {
    return this.width - this.margin * 2;
  }

  private get contentTop(): number {
    return this.height - this.margin;
  }

  private newPage(): void {
    if (this.document.getPageCount() >= MAX_PAGES) {
      throw new PdfError(
        'This document would be longer than 2,000 pages. Split it into smaller files.',
        'too-large',
      );
    }
    this.page = this.document.addPage([this.width, this.height]);
    this.y = this.contentTop;
  }

  private space(amount: number): void {
    if (amount > 0 && this.y < this.contentTop - 0.5) this.y -= amount;
  }

  render(blocks: Block[]): void {
    for (const block of blocks) {
      switch (block.kind) {
        case 'paragraph':
          this.renderParagraph(block);
          break;
        case 'rule':
          this.renderRule();
          break;
        case 'image':
          this.renderImage(block);
          break;
        case 'table':
          this.renderTable(block);
          break;
      }
    }
  }

  private drawLineParts(line: Line, x: number, baseline: number, size: number, color: PdfColor): void {
    let cursor = x;
    for (const part of line.parts) {
      const partColor = part.link ? LINK_COLOR : color;
      this.page.drawText(part.text, {
        x: cursor,
        y: baseline,
        size,
        font: part.font,
        color: partColor,
      });
      if (part.underline) {
        this.page.drawLine({
          start: { x: cursor, y: baseline - 1.5 },
          end: { x: cursor + part.width, y: baseline - 1.5 },
          thickness: 0.5,
          color: partColor,
        });
      }
      cursor += part.width;
    }
  }

  private renderParagraph(block: ParagraphBlock): void {
    const available = this.contentWidth - block.indent;
    if (available < 24) return;

    const lines = buildLines(block.runs, available, block.size, this.fonts, block.lineHeightFactor);
    if (!lines.length) return;

    this.space(block.spaceBefore);
    const x = this.margin + block.indent;

    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index]!;
      if (this.y - line.height < this.margin) this.newPage();
      const top = this.y;

      if (block.code) {
        const left = this.margin + Math.max(0, block.indent - 4);
        this.page.drawRectangle({
          x: left,
          y: top - line.height,
          width: Math.max(10, this.contentWidth - (left - this.margin)),
          height: line.height,
          color: rgb(0.96, 0.96, 0.94),
        });
      }

      if (block.quote) {
        this.page.drawRectangle({
          x: this.margin + Math.max(0, block.indent - 10),
          y: top - line.height,
          width: 2.5,
          height: line.height,
          color: rgb(0.78, 0.82, 0.8),
        });
      }

      const baseline = top - block.size * 1.08;

      if (block.marker && index === 0) {
        const markerWidth = this.fonts.regular.widthOfTextAtSize(block.marker, block.size);
        this.page.drawText(block.marker, {
          x: Math.max(this.margin, x - 8 - markerWidth),
          y: baseline,
          size: block.size,
          font: this.fonts.regular,
          color: rgb(0.35, 0.37, 0.35),
        });
      }

      this.drawLineParts(line, x, baseline, block.size, block.color ?? INK);
      this.y -= line.height;
    }

    this.y -= block.spaceAfter;
  }

  private renderRule(): void {
    this.space(6);
    if (this.y - 14 < this.margin) this.newPage();
    this.y -= 5;
    this.page.drawLine({
      start: { x: this.margin, y: this.y },
      end: { x: this.margin + this.contentWidth, y: this.y },
      thickness: 0.7,
      color: rgb(0.8, 0.8, 0.78),
    });
    this.y -= 9;
  }

  private renderImage(block: ImageBlock): void {
    if (!block.image || block.omitted) {
      const alt = block.alt ? block.alt.slice(0, 70) : '';
      const label = alt ? `[image omitted: ${alt}]` : '[image omitted]';
      this.renderParagraph(
        paragraph(
          [{ text: label, style: { italic: true } }],
          { indent: 0, quote: false, baseStyle: {} },
          { size: 9.5, lineHeightFactor: 1.35, spaceBefore: 2, spaceAfter: 6, color: MUTED },
        ),
      );
      return;
    }

    const maxWidth = this.contentWidth;
    let drawWidth = (block.width ?? block.image.width) * 0.75;
    let drawHeight = (block.height ?? block.image.height) * 0.75;

    if (block.width && !block.height) {
      drawHeight = drawWidth * (block.image.height / block.image.width);
    } else if (!block.width && block.height) {
      drawWidth = drawHeight * (block.image.width / block.image.height);
    }

    if (!(drawWidth > 0) || !(drawHeight > 0)) {
      block.omitted = true;
      this.renderImage(block);
      return;
    }

    const scale = Math.min(1, maxWidth / drawWidth, (this.contentTop - this.margin) / drawHeight);
    drawWidth *= scale;
    drawHeight *= scale;

    this.space(4);
    if (this.y - drawHeight < this.margin) this.newPage();
    this.page.drawImage(block.image, {
      x: this.margin,
      y: this.y - drawHeight,
      width: drawWidth,
      height: drawHeight,
    });
    this.y -= drawHeight + 6;
  }

  private drawTableRow(
    row: PreparedRow,
    widths: number[],
    tableWidth: number,
    chunks: Line[][],
    height: number,
  ): void {
    const top = this.y;
    const bottom = top - height;

    if (row.header) {
      this.page.drawRectangle({
        x: this.margin,
        y: bottom,
        width: tableWidth,
        height,
        color: rgb(0.95, 0.95, 0.93),
      });
    }

    this.page.drawRectangle({
      x: this.margin,
      y: bottom,
      width: tableWidth,
      height,
      borderColor: GRID_COLOR,
      borderWidth: 0.6,
    });

    let cursor = this.margin;
    for (let index = 0; index < widths.length - 1; index += 1) {
      cursor += widths[index]!;
      this.page.drawLine({
        start: { x: cursor, y: top },
        end: { x: cursor, y: bottom },
        thickness: 0.6,
        color: GRID_COLOR,
      });
    }

    cursor = this.margin;
    for (let index = 0; index < widths.length; index += 1) {
      const lines = chunks[index] ?? [];
      for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
        const line = lines[lineIndex]!;
        const baseline = top - CELL_PADDING - lineIndex * TABLE_SIZE * TABLE_LINE_HEIGHT - TABLE_SIZE * 1.08;
        this.drawLineParts(line, cursor + CELL_PADDING, baseline, TABLE_SIZE, INK);
      }
      cursor += widths[index]!;
    }
  }

  private renderTable(block: TableBlock): void {
    const widths = computeColumnWidths(block.rows, block.header, this.contentWidth, this.fonts);
    const tableWidth = widths.reduce((sum, width) => sum + width, 0);
    const lineHeight = TABLE_SIZE * TABLE_LINE_HEIGHT;
    const header = block.header ? prepareRow(block.header, widths, this.fonts) : null;
    const rows = block.rows.map((row) => prepareRow(row, widths, this.fonts));

    const startHeight = (header?.height ?? 0) + lineHeight + CELL_PADDING * 2;
    if (this.y - startHeight < this.margin && this.y < this.contentTop) this.newPage();

    const drawHeader = () => {
      if (!header) return;
      if (this.y - header.height < this.margin) this.newPage();
      this.drawTableRow(
        header,
        widths,
        tableWidth,
        header.cells.map((cell) => cell.lines),
        header.height,
      );
      this.y -= header.height;
    };

    if (header) drawHeader();

    for (const row of rows) {
      let remaining = row.cells.map((cell) => cell.lines);

      while (remaining.some((lines) => lines.length > 0)) {
        if (this.y - lineHeight - CELL_PADDING * 2 < this.margin) {
          this.newPage();
          if (header) drawHeader();
        }

        const available = this.y - this.margin;
        const maxLines = Math.max(1, Math.floor((available - CELL_PADDING * 2) / lineHeight));
        const longest = Math.max(...remaining.map((lines) => lines.length));
        const take = Math.min(maxLines, Math.max(1, longest));
        const chunks = remaining.map((lines) => lines.slice(0, take));
        const chunkLineCount = Math.max(1, ...chunks.map((lines) => lines.length));
        const height = chunkLineCount * lineHeight + CELL_PADDING * 2;

        this.drawTableRow(row, widths, tableWidth, chunks, height);
        this.y -= height;
        remaining = remaining.map((lines) => lines.slice(take));

        if (remaining.some((lines) => lines.length > 0)) {
          this.newPage();
          if (header) drawHeader();
        }
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Entry point                                                                */
/* -------------------------------------------------------------------------- */

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Lays out HTML as a paginated PDF. This is a deliberately small layout
 * engine: it preserves document structure (headings, paragraphs, lists,
 * quotes, tables, images) but ignores CSS, web fonts, and scripting.
 * Only embedded data: images are included; remote images are counted in
 * the result so the caller can say so honestly.
 */
export async function htmlToPdfDetailed(
  html: string,
  options: HtmlPdfOptions = {},
): Promise<HtmlPdfResult> {
  if (typeof html !== 'string') {
    throw new PdfError('Provide HTML text to convert.', 'empty');
  }
  if (!html.trim()) {
    throw new PdfError('There is no HTML to convert.', 'empty');
  }

  const byteLength = new TextEncoder().encode(html).byteLength;
  if (byteLength > MAX_HTML_BYTES) {
    throw new PdfError(
      'This HTML is larger than the 2 MB limit. Split it into smaller documents and try again.',
      'too-large',
    );
  }

  const Parser = globalThis.DOMParser;
  if (typeof Parser !== 'function') {
    throw new PdfError(
      'HTML conversion is not available in this browser. Try a current version of Chrome, Edge, Firefox, or Safari.',
      'unsupported',
    );
  }

  let parsed: Document;
  try {
    parsed = new Parser().parseFromString(html, 'text/html');
  } catch {
    throw new PdfError('This HTML could not be parsed. Check that the markup is complete.', 'invalid');
  }

  if (!parsed || !parsed.body) {
    throw new PdfError('This HTML could not be parsed. Check that the markup is complete.', 'invalid');
  }

  const pageSize = options.pageSize === 'letter' ? LETTER : A4;
  const margin = clampNumber(options.margin ?? 48, 18, 180);
  if (margin * 2 >= pageSize[1] - 72) {
    throw new PdfError('The margin is too large for this page size. Use 144 pt or less.', 'unsupported');
  }

  const document = await PDFDocument.create();
  const provided = options.fontBytes;
  const fontBytes: Record<FontName, Uint8Array> = provided
    ? {
        regular: provided.regular,
        bold: provided.bold,
        italic: provided.italic ?? provided.regular,
        boldItalic: provided.boldItalic ?? provided.bold,
      }
    : await loadFontSet();

  const fonts = await embedFonts(document, fontBytes);
  const blocks = buildBlocks(contentRoot(parsed));
  if (!blocks.length) {
    throw new PdfError('There is no visible content to convert in this HTML.', 'empty');
  }

  const omittedRemoteImages = await resolveImages(blocks, document);

  const flow = new Flow(document, pageSize[0], pageSize[1], margin, fonts);
  flow.render(blocks);

  const bytes = await sealPdf(document, options.title?.trim() || 'Document');
  const omittedImages = blocks.filter(
    (block): block is ImageBlock => block.kind === 'image' && Boolean(block.omitted),
  ).length;
  return { bytes, omittedRemoteImages, omittedImages };
}

export async function htmlToPdf(html: string, options: HtmlPdfOptions = {}): Promise<Uint8Array> {
  return (await htmlToPdfDetailed(html, options)).bytes;
}
