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
const MIN_FONT_SIZE = 6;
const MAX_FONT_SIZE = 72;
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

type RunStyle = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  link?: boolean;
  color?: PdfColor;
  size?: number;
};
type Run = { text: string; style: RunStyle; hardBreak?: boolean };
type LinePart = {
  text: string;
  font: PDFFont;
  width: number;
  size: number;
  color?: PdfColor;
  underline?: boolean;
  link?: boolean;
};
type Line = { parts: LinePart[]; width: number; size: number; height: number };
type PdfColor = ReturnType<typeof rgb>;

/* -------------------------------------------------------------------------- */
/* Bounded CSS subset                                                          */
/*                                                                            */
/* Supported declarations (inline `style` and single-class rules from a      */
/* `<style>` element): `color` (#rgb, #rrggbb, rgb(...), or a basic named     */
/* colour), `font-weight`, `font-style`, `text-align`, and `font-size`        */
/* (px/pt/em, clamped to 6..72pt). Everything else — combinators, pseudo-    */
/* classes, element selectors, flex/grid, web fonts — is ignored.            */
/* -------------------------------------------------------------------------- */

type TextAlign = 'left' | 'center' | 'right';
type CssFontSize = { value: number; unit: 'pt' | 'px' | 'em' };
type DeclaredStyle = {
  color?: PdfColor;
  bold?: boolean;
  italic?: boolean;
  align?: TextAlign;
  fontSize?: CssFontSize;
};

const NAMED_COLORS: Record<string, readonly [number, number, number]> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  green: [0, 128, 0],
  lime: [0, 255, 0],
  blue: [0, 0, 255],
  yellow: [255, 255, 0],
  cyan: [0, 255, 255],
  aqua: [0, 255, 255],
  magenta: [255, 0, 255],
  fuchsia: [255, 0, 255],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  silver: [192, 192, 192],
  maroon: [128, 0, 0],
  olive: [128, 128, 0],
  purple: [128, 0, 128],
  teal: [0, 128, 128],
  navy: [0, 0, 128],
  orange: [255, 165, 0],
  pink: [255, 192, 203],
  brown: [165, 42, 42],
};

function clampFontSize(pt: number): number {
  if (!Number.isFinite(pt)) return BODY_SIZE;
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, pt));
}

function resolveFontSize(decl: CssFontSize, baseSize: number): number {
  const pt =
    decl.unit === 'px'
      ? decl.value * 0.75
      : decl.unit === 'em'
        ? decl.value * baseSize
        : decl.value;
  return clampFontSize(pt);
}

function parseCssColor(raw: string): PdfColor | undefined {
  const value = raw.trim().toLowerCase();
  if (!value) return undefined;

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value);
  if (hex) {
    const digits = hex[1]!;
    if (digits.length === 3) {
      return rgb(
        Number.parseInt(digits[0]! + digits[0]!, 16) / 255,
        Number.parseInt(digits[1]! + digits[1]!, 16) / 255,
        Number.parseInt(digits[2]! + digits[2]!, 16) / 255,
      );
    }
    return rgb(
      Number.parseInt(digits.slice(0, 2), 16) / 255,
      Number.parseInt(digits.slice(2, 4), 16) / 255,
      Number.parseInt(digits.slice(4, 6), 16) / 255,
    );
  }

  const fn = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(value);
  if (fn) {
    const channel = (text: string) => Math.min(255, Math.max(0, Number(text))) / 255;
    return rgb(channel(fn[1]!), channel(fn[2]!), channel(fn[3]!));
  }

  const named = NAMED_COLORS[value];
  if (named) return rgb(named[0] / 255, named[1] / 255, named[2] / 255);
  return undefined;
}

function parseDeclarations(text: string): DeclaredStyle {
  const out: DeclaredStyle = {};
  for (const part of text.split(';')) {
    const colon = part.indexOf(':');
    if (colon < 0) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    const value = part
      .slice(colon + 1)
      .trim()
      .replace(/!important\s*$/i, '')
      .trim();
    if (!prop || !value) continue;

    switch (prop) {
      case 'color': {
        const color = parseCssColor(value);
        if (color) out.color = color;
        break;
      }
      case 'font-weight': {
        const weight = value.toLowerCase();
        if (weight === 'bold' || weight === 'bolder') out.bold = true;
        else if (weight === 'normal' || weight === 'lighter') out.bold = false;
        else {
          const numeric = Number.parseInt(weight, 10);
          if (Number.isFinite(numeric)) out.bold = numeric >= 600;
        }
        break;
      }
      case 'font-style': {
        const styleValue = value.toLowerCase();
        if (styleValue === 'italic' || styleValue === 'oblique') out.italic = true;
        else if (styleValue === 'normal') out.italic = false;
        break;
      }
      case 'text-align': {
        const align = value.toLowerCase();
        if (align === 'left' || align === 'center' || align === 'right') out.align = align;
        break;
      }
      case 'font-size': {
        const match = /^(\d+(?:\.\d+)?|\.\d+)\s*(px|pt|em|rem)?$/i.exec(value);
        if (match) {
          const amount = Number(match[1]);
          if (Number.isFinite(amount) && amount > 0) {
            const unit = (match[2] ?? 'pt').toLowerCase() as 'pt' | 'px' | 'em' | 'rem';
            out.fontSize = { value: amount, unit: unit === 'rem' ? 'em' : unit };
          }
        }
        break;
      }
      default:
        break;
    }
  }
  return out;
}

function declaredStyleForElement(
  element: Element,
  classStyles?: Map<string, DeclaredStyle>,
): DeclaredStyle {
  let out: DeclaredStyle = {};
  if (classStyles?.size) {
    const classes = new Set(
      (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean),
    );
    if (classes.size) {
      // Stylesheet order: a later rule for a class that is present wins.
      for (const [cls, decl] of classStyles) {
        if (classes.has(cls)) out = { ...out, ...decl };
      }
    }
  }
  const inline = element.getAttribute('style');
  if (inline) out = { ...out, ...parseDeclarations(inline) };
  return out;
}

/**
 * Applies a declared style on top of a base run style. `baseSize` is the
 * size `em` values resolve against (the heading size inside a heading, the
 * inherited size elsewhere). `size` is left untouched when `ignoreFontSize`
 * is set (table cells keep their fixed size).
 */
function styleFromDeclared(
  base: RunStyle,
  declared: DeclaredStyle,
  baseSize: number,
  ignoreFontSize = false,
): RunStyle {
  return {
    ...base,
    bold: declared.bold ?? base.bold,
    italic: declared.italic ?? base.italic,
    color: declared.color ?? base.color,
    size:
      !ignoreFontSize && declared.fontSize
        ? resolveFontSize(declared.fontSize, baseSize)
        : base.size,
  };
}

const MAX_CSS_RULES = 1000;
const MAX_STYLE_ELEMENTS = 50;

/** Minimal `<style>` parser: only exact single-class selectors (`.cls`). */
function parseClassRules(cssText: string, into: Map<string, DeclaredStyle>): void {
  const css = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;
  let rules = 0;
  while ((match = ruleRe.exec(css)) !== null && rules < MAX_CSS_RULES) {
    rules += 1;
    const decl = parseDeclarations(match[2] ?? '');
    if (!Object.keys(decl).length) continue;
    for (const selector of (match[1] ?? '').split(',')) {
      const cls = /^\.([A-Za-z_][\w-]*)$/.exec(selector.trim());
      if (!cls) continue;
      const name = cls[1]!;
      into.set(name, { ...(into.get(name) ?? {}), ...decl });
    }
  }
}

function collectClassStyles(
  parsed: Document,
  root: Element,
): Map<string, DeclaredStyle> {
  const styles = new Map<string, DeclaredStyle>();
  const seen = new Set<Element>();
  const collect = (elements: Element[]) => {
    for (const element of elements) {
      if (seen.size >= MAX_STYLE_ELEMENTS) return;
      if (seen.has(element)) continue;
      seen.add(element);
      parseClassRules(element.textContent ?? '', styles);
    }
  };
  try {
    collect(Array.from(parsed.querySelectorAll('style')));
  } catch {
    // A host without querySelectorAll still gets inline styles.
  }
  try {
    collect(Array.from(root.querySelectorAll('style')));
  } catch {
    // As above.
  }
  return styles;
}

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
  align?: TextAlign;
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
  let parts: LinePart[] = [];
  let width = 0;

  const pushPart = (text: string, style: RunStyle, partWidth: number, partSize: number) => {
    parts.push({
      text,
      font: pickFont(style, fonts),
      width: partWidth,
      size: partSize,
      color: style.color,
      underline: style.underline,
      link: style.link,
    });
    width += partWidth;
  };

  const flush = () => {
    const lineSize = parts.reduce((max, part) => Math.max(max, part.size), size);
    lines.push({ parts, width, size: lineSize, height: lineSize * lineHeightFactor });
    parts = [];
    width = 0;
  };

  for (const token of tokens) {
    if (token.hardBreak) {
      flush();
      continue;
    }

    const font = pickFont(token.style, fonts);
    const tokenSize = clampFontSize(token.style.size ?? size);
    const wordWidth = font.widthOfTextAtSize(token.text, tokenSize);
    const spaceWidth =
      token.spaceBefore && parts.length ? font.widthOfTextAtSize(' ', tokenSize) : 0;

    if (width + spaceWidth + wordWidth <= maxWidth || (!parts.length && wordWidth <= maxWidth)) {
      if (spaceWidth) pushPart(' ', token.style, spaceWidth, tokenSize);
      pushPart(token.text, token.style, wordWidth, tokenSize);
      continue;
    }

    if (parts.length) flush();

    if (wordWidth <= maxWidth) {
      pushPart(token.text, token.style, wordWidth, tokenSize);
      continue;
    }

    // A single word wider than the column: split it by code point.
    let chunk = '';
    let chunkWidth = 0;
    for (const character of token.text) {
      const charWidth = font.widthOfTextAtSize(character, tokenSize);
      if (chunk && chunkWidth + charWidth > maxWidth) {
        pushPart(chunk, token.style, chunkWidth, tokenSize);
        flush();
        chunk = '';
        chunkWidth = 0;
      }
      chunk += character;
      chunkWidth += charWidth;
    }
    if (chunk) pushPart(chunk, token.style, chunkWidth, tokenSize);
  }

  if (parts.length) flush();
  if (!lines.length) {
    lines.push({ parts: [], width: 0, size, height: size * lineHeightFactor });
  }
  return lines;
}

/* -------------------------------------------------------------------------- */
/* HTML walk                                                                  */
/* -------------------------------------------------------------------------- */

type WalkContext = {
  indent: number;
  quote: boolean;
  baseStyle: RunStyle;
  /** Effective font size inherited from the container (root: BODY_SIZE). */
  size: number;
  align?: TextAlign;
  classStyles: Map<string, DeclaredStyle>;
};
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

function collectChildren(
  element: Element,
  style: RunStyle,
  out: Run[],
  depth: number,
  classStyles?: Map<string, DeclaredStyle>,
  ignoreFontSize = false,
): void {
  for (const child of Array.from(element.childNodes)) {
    collectInline(child, style, out, depth + 1, classStyles, ignoreFontSize);
  }
}

function collectInline(
  node: Node,
  style: RunStyle,
  out: Run[],
  depth = 0,
  classStyles?: Map<string, DeclaredStyle>,
  ignoreFontSize = false,
): void {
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

  if (tag === 'br') {
    out.push({ text: '', style, hardBreak: true });
    return;
  }
  if (tag === 'table') return;

  // Tag-derived style first (b/strong, i/em, link, ...), then the element's
  // own class/inline declarations on top, so e.g. <b style="font-weight:normal">
  // un-bolds and <span style="color:..."> recolours its subtree. `em` sizes
  // resolve against the inherited run size (heading size inside a heading).
  let tagStyle = style;
  switch (tag) {
    case 'strong':
    case 'b':
      tagStyle = { ...style, bold: true };
      break;
    case 'em':
    case 'i':
    case 'cite':
    case 'dfn':
    case 'var':
      tagStyle = { ...style, italic: true };
      break;
    case 'u':
    case 'ins':
      tagStyle = { ...style, underline: true };
      break;
    case 'a':
      // Drop any inherited colour so the link colour applies unless the
      // anchor declares its own (applied just below).
      tagStyle = { ...style, underline: true, link: true, color: undefined };
      break;
    default:
      break;
  }
  const effective = styleFromDeclared(
    tagStyle,
    declaredStyleForElement(element, classStyles),
    tagStyle.size ?? BODY_SIZE,
    ignoreFontSize,
  );

  if (tag === 'img') {
    const alt = (element.getAttribute('alt') ?? '').trim();
    out.push({ text: alt ? `[image: ${alt}]` : '[image]', style: effective });
    return;
  }
  collectChildren(element, effective, out, depth, classStyles, ignoreFontSize);
}

function collectElementRuns(
  element: Element,
  style: RunStyle,
  classStyles?: Map<string, DeclaredStyle>,
  ignoreFontSize = false,
): Run[] {
  const runs: Run[] = [];
  collectChildren(element, style, runs, 0, classStyles, ignoreFontSize);
  return trimRuns(runs);
}

function paragraph(runs: Run[], ctx: WalkContext, extra: Partial<ParagraphBlock> = {}): ParagraphBlock {
  return {
    kind: 'paragraph',
    runs,
    size: extra.size ?? ctx.size,
    lineHeightFactor: extra.lineHeightFactor ?? 1.45,
    indent: extra.indent ?? ctx.indent,
    spaceBefore: extra.spaceBefore ?? 0,
    spaceAfter: extra.spaceAfter ?? 7,
    quote: extra.quote ?? ctx.quote,
    code: extra.code ?? false,
    marker: extra.marker,
    color: extra.color,
    align: extra.align ?? ctx.align,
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
  const declared = declaredStyleForElement(element, ctx.classStyles);
  const preStyle = styleFromDeclared({}, declared, 9.5);
  const runs: Run[] = [];
  const sourceLines = text.split('\n');
  sourceLines.forEach((line, index) => {
    if (index > 0) runs.push({ text: '', style: preStyle, hardBreak: true });
    const expanded = line.replace(/\t/g, '    ');
    if (expanded) runs.push({ text: expanded, style: preStyle });
  });
  const trimmed = trimRuns(runs);
  if (!hasText(trimmed)) return;
  out.push(
    paragraph(trimmed, ctx, {
      size: preStyle.size ?? 9.5,
      lineHeightFactor: 1.4,
      indent: ctx.indent + 8,
      spaceBefore: 4,
      spaceAfter: 8,
      code: true,
      color: declared.color,
      align: declared.align ?? ctx.align,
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
  const listDeclared = declaredStyleForElement(element, ctx.classStyles);
  const listStyle = styleFromDeclared(ctx.baseStyle, listDeclared, ctx.size);
  const itemCtx: WalkContext = {
    ...ctx,
    indent: ctx.indent + 18,
    baseStyle: listStyle,
    size: listStyle.size ?? ctx.size,
    align: listDeclared.align ?? ctx.align,
  };
  const items = Array.from(element.children).filter((child) => tagName(child) === 'li');

  for (const item of items) {
    state.nodes += 1;
    if (state.nodes > MAX_NODES) {
      throw new PdfError('This HTML is too complex to convert. Try a simpler document.', 'too-large');
    }

    const itemDeclared = declaredStyleForElement(item, ctx.classStyles);
    const itemStyle = styleFromDeclared(itemCtx.baseStyle, itemDeclared, itemCtx.size);
    const runs: Run[] = [];
    const nestedLists: Element[] = [];

    for (const child of Array.from(item.childNodes)) {
      if (child.nodeType === 3) {
        const text = normalizeText(child.nodeValue);
        if (text) runs.push({ text, style: itemStyle });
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
        runs.push({ text: '', style: itemStyle, hardBreak: true });
      }
      collectInline(child, itemStyle, runs, 0, ctx.classStyles);
    }

    const trimmed = trimRuns(runs);
    if (hasText(trimmed)) {
      out.push(
        paragraph(trimmed, itemCtx, {
          size: itemStyle.size ?? itemCtx.size,
          align: itemDeclared.align ?? itemCtx.align,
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
  ctx: WalkContext,
  out: Block[],
  state: WalkState,
): void {
  const rows: TableRow[] = [];
  let header: TableRow | null = null;
  // Colour/weight inherit from the table and cell; font-size is ignored in
  // cells so the fixed table metrics stay valid.
  const tableStyle = styleFromDeclared(
    {},
    declaredStyleForElement(element, ctx.classStyles),
    TABLE_SIZE,
    true,
  );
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
      const cellStyle = styleFromDeclared(
        { ...tableStyle, bold: cellTag === 'th', size: TABLE_SIZE },
        declaredStyleForElement(cell, ctx.classStyles),
        TABLE_SIZE,
        true,
      );
      const runs = collectElementRuns(cell, cellStyle, ctx.classStyles, true);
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
    const spec = HEADINGS[tag]!;
    const declared = declaredStyleForElement(element, ctx.classStyles);
    // `em` on a heading resolves against the heading's own size; inline
    // descendants then resolve against the resulting heading style size.
    const headingStyle = styleFromDeclared(
      { ...ctx.baseStyle, bold: true, size: spec.size },
      declared,
      spec.size,
    );
    const runs = collectElementRuns(element, headingStyle, ctx.classStyles);
    if (!hasText(runs)) return;
    out.push(
      paragraph(runs, ctx, {
        size: headingStyle.size ?? spec.size,
        align: declared.align ?? ctx.align,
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
      const declared = declaredStyleForElement(element, ctx.classStyles);
      const pStyle = styleFromDeclared(ctx.baseStyle, declared, ctx.size);
      const runs = collectElementRuns(element, pStyle, ctx.classStyles);
      if (hasText(runs)) {
        out.push(
          paragraph(runs, ctx, {
            size: pStyle.size ?? ctx.size,
            align: declared.align ?? ctx.align,
          }),
        );
      }
      return;
    }
    case 'ul':
    case 'ol':
      walkList(element, ctx, out, state, depth);
      return;
    case 'li': {
      const declared = declaredStyleForElement(element, ctx.classStyles);
      const liStyle = styleFromDeclared(ctx.baseStyle, declared, ctx.size);
      const runs = collectElementRuns(element, liStyle, ctx.classStyles);
      if (hasText(runs)) {
        out.push(
          paragraph(runs, ctx, {
            size: liStyle.size ?? ctx.size,
            align: declared.align ?? ctx.align,
            marker: '\u2022',
          }),
        );
      }
      return;
    }
    case 'blockquote': {
      const declared = declaredStyleForElement(element, ctx.classStyles);
      const quoteStyle = styleFromDeclared(
        { ...ctx.baseStyle, italic: true },
        declared,
        ctx.size,
      );
      walkContainer(
        element,
        {
          ...ctx,
          indent: ctx.indent + 14,
          quote: true,
          baseStyle: quoteStyle,
          size: quoteStyle.size ?? ctx.size,
          align: declared.align ?? ctx.align,
        },
        out,
        state,
        depth + 1,
      );
      return;
    }
    case 'pre':
      addPre(element, ctx, out);
      return;
    case 'hr':
      out.push({ kind: 'rule' });
      return;
    case 'table':
      walkTable(element, ctx, out, state);
      return;
    case 'img':
      out.push(imageBlock(element));
      return;
    case 'figcaption': {
      const declared = declaredStyleForElement(element, ctx.classStyles);
      const figStyle = styleFromDeclared(
        { ...ctx.baseStyle, italic: true, size: 9.5 },
        declared,
        9.5,
      );
      const runs = collectElementRuns(element, figStyle, ctx.classStyles);
      if (hasText(runs)) {
        out.push(
          paragraph(runs, ctx, {
            size: figStyle.size ?? 9.5,
            align: declared.align ?? ctx.align,
            spaceAfter: 8,
            color: declared.color ?? MUTED,
          }),
        );
      }
      return;
    }
    case 'dt': {
      const declared = declaredStyleForElement(element, ctx.classStyles);
      const dtStyle = styleFromDeclared(
        { ...ctx.baseStyle, bold: true },
        declared,
        ctx.size,
      );
      const runs = collectElementRuns(element, dtStyle, ctx.classStyles);
      if (hasText(runs)) {
        out.push(
          paragraph(runs, ctx, {
            size: dtStyle.size ?? ctx.size,
            align: declared.align ?? ctx.align,
            spaceAfter: 2,
          }),
        );
      }
      return;
    }
    case 'dd': {
      const declared = declaredStyleForElement(element, ctx.classStyles);
      const ddStyle = styleFromDeclared(ctx.baseStyle, declared, ctx.size);
      const runs = collectElementRuns(element, ddStyle, ctx.classStyles);
      if (hasText(runs)) {
        out.push(
          paragraph(runs, ctx, {
            size: ddStyle.size ?? ctx.size,
            align: declared.align ?? ctx.align,
            indent: ctx.indent + 16,
            spaceAfter: 5,
          }),
        );
      }
      return;
    }
    case 'summary': {
      const declared = declaredStyleForElement(element, ctx.classStyles);
      const summaryStyle = styleFromDeclared(
        { ...ctx.baseStyle, bold: true },
        declared,
        ctx.size,
      );
      const runs = collectElementRuns(element, summaryStyle, ctx.classStyles);
      if (hasText(runs)) {
        out.push(
          paragraph(runs, ctx, {
            size: summaryStyle.size ?? ctx.size,
            align: declared.align ?? ctx.align,
            spaceAfter: 4,
          }),
        );
      }
      return;
    }
    default: {
      const declared = declaredStyleForElement(element, ctx.classStyles);
      const containerStyle = styleFromDeclared(ctx.baseStyle, declared, ctx.size);
      const align =
        declared.align ?? (tag === 'center' ? 'center' : ctx.align);
      walkContainer(
        element,
        {
          ...ctx,
          baseStyle: containerStyle,
          size: containerStyle.size ?? ctx.size,
          align,
        },
        out,
        state,
        depth + 1,
      );
    }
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

    collectInline(child, ctx.baseStyle, pending, 0, ctx.classStyles);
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

function buildBlocks(
  body: Element,
  classStyles: Map<string, DeclaredStyle> = new Map(),
): Block[] {
  const blocks: Block[] = [];
  const state: WalkState = { nodes: 0 };
  const declared = declaredStyleForElement(body, classStyles);
  const rootStyle = styleFromDeclared({}, declared, BODY_SIZE);
  walkContainer(
    body,
    {
      indent: 0,
      quote: false,
      baseStyle: { ...rootStyle, size: rootStyle.size ?? BODY_SIZE },
      size: rootStyle.size ?? BODY_SIZE,
      align: declared.align,
      classStyles,
    },
    blocks,
    state,
    0,
  );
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
    const runSize = run.style.size ?? size;
    for (const chunk of run.text.split(/(\s+)/)) {
      if (!chunk) continue;
      if (/^\s+$/.test(chunk)) {
        pendingSpace = true;
        continue;
      }
      if (pendingSpace && width > 0) width += font.widthOfTextAtSize(' ', runSize);
      width += font.widthOfTextAtSize(chunk, runSize);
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
      const partSize = part.size ?? size;
      // An explicit run colour wins; otherwise links keep the link colour
      // and everything else uses the block/default colour.
      const partColor = part.color ?? (part.link ? LINK_COLOR : color);
      this.page.drawText(part.text, {
        x: cursor,
        y: baseline,
        size: partSize,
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

      const baseline = top - line.size * 1.08;

      let lineX = x;
      if (block.align === 'center') {
        lineX = x + Math.max(0, (available - line.width) / 2);
      } else if (block.align === 'right') {
        lineX = x + Math.max(0, available - line.width);
      }

      if (block.marker && index === 0) {
        const markerWidth = this.fonts.regular.widthOfTextAtSize(block.marker, line.size);
        this.page.drawText(block.marker, {
          x: Math.max(this.margin, lineX - 8 - markerWidth),
          y: baseline,
          size: line.size,
          font: this.fonts.regular,
          color: rgb(0.35, 0.37, 0.35),
        });
      }

      this.drawLineParts(line, lineX, baseline, block.size, block.color ?? INK);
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
          {
            indent: 0,
            quote: false,
            baseStyle: {},
            size: 9.5,
            classStyles: new Map<string, DeclaredStyle>(),
          },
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
 * quotes, tables, images) and a bounded CSS subset (inline styles and
 * single-class `<style>` rules for colour, weight, style, alignment, and
 * font size), but ignores the rest of CSS, web fonts, and scripting.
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
  const root = contentRoot(parsed);
  const blocks = buildBlocks(root, collectClassStyles(parsed, root));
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
