import type { PDFFont } from 'pdf-lib';
import { loadPdfLib } from './pdf-lib-lazy';
import { PdfError } from './errors';

export type DocxPageSize = 'a4' | 'letter';

export type DocxToPdfOptions = {
  pageSize: DocxPageSize;
  margin: number;
  fontSize: number;
};

/** One formatted run of a paragraph. Unset fields inherit block defaults. */
export type DocRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  /** Point size from `w:sz` (half-points divided by two), before user scaling. */
  size?: number;
  /** sRGB channels in [0, 1] from `w:color`. */
  color?: [number, number, number];
};

export type DocBlock = {
  /** Plain text of the block, including any list marker prefix. */
  text: string;
  style:
    | 'title'
    | 'heading1'
    | 'heading2'
    | 'heading3'
    | 'heading4'
    | 'heading5'
    | 'heading6'
    | 'body'
    | 'table';
  pageBreakAfter: boolean;
  /** Run-level formatting; absent for table blocks (plain-text fallback). */
  runs?: DocRun[];
  /** List marker (e.g. `"1. "`, `"a) "`, `"• "`) when this is a list item. */
  listMarker?: string;
  /** Zero-based list level from `w:ilvl`, when this is a list item. */
  indentLevel?: number;
};

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

/** Nominal body size the `w:sz` points are scaled against. */
const DOC_NOMINAL_SIZE = 11;
/** Horizontal indent added per list level, in points. */
const LIST_INDENT_PER_LEVEL = 20;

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

function parseXml(xml: string): Document {
  const parser = new DOMParser();
  return parser.parseFromString(xml, 'application/xml');
}

// ---------------------------------------------------------------------------
// Run properties (w:rPr) shared by document runs and style definitions
// ---------------------------------------------------------------------------

type RunProps = {
  bold?: boolean;
  italic?: boolean;
  size?: number;
  color?: [number, number, number];
};

function boolAttributeValue(element: Element): boolean {
  const value = attribute(element, 'val');
  if (value === null) return true;
  const lower = value.trim().toLowerCase();
  return !(lower === 'false' || lower === '0' || lower === 'off' || lower === 'none');
}

function parseHexColor(value: string | null): [number, number, number] | undefined {
  if (!value || !/^[0-9a-fA-F]{6}$/.test(value.trim())) return undefined;
  const int = Number.parseInt(value.trim(), 16);
  return [((int >> 16) & 0xff) / 255, ((int >> 8) & 0xff) / 255, (int & 0xff) / 255];
}

function parseRPrProps(rPr: Element | undefined): RunProps {
  if (!rPr) return {};
  const props: RunProps = {};

  const bold = children(rPr, 'b')[0];
  if (bold) props.bold = boolAttributeValue(bold);
  const italic = children(rPr, 'i')[0];
  if (italic) props.italic = boolAttributeValue(italic);

  const sz = children(rPr, 'sz')[0];
  if (sz) {
    const halfPoints = Number.parseInt(attribute(sz, 'val') ?? '', 10);
    if (Number.isFinite(halfPoints) && halfPoints > 0) props.size = halfPoints / 2;
  }

  const color = children(rPr, 'color')[0];
  if (color) {
    const parsed = parseHexColor(attribute(color, 'val'));
    if (parsed) props.color = parsed;
  }

  return props;
}

function mergeRunProps(base: RunProps, over: RunProps): RunProps {
  const merged: RunProps = { ...base };
  if (over.bold !== undefined) merged.bold = over.bold;
  if (over.italic !== undefined) merged.italic = over.italic;
  if (over.size !== undefined) merged.size = over.size;
  if (over.color !== undefined) merged.color = over.color;
  return merged;
}

// ---------------------------------------------------------------------------
// word/numbering.xml: abstractNum -> num -> level definitions
// ---------------------------------------------------------------------------

export type NumberingLevel = {
  ilvl: number;
  numFmt: string;
  start: number;
  lvlText?: string;
};

export type NumberingDefinitions = {
  abstract: Map<string, Map<number, NumberingLevel>>;
  numToAbstract: Map<string, string>;
  startOverrides: Map<string, Map<number, number>>;
};

function emptyNumbering(): NumberingDefinitions {
  return { abstract: new Map(), numToAbstract: new Map(), startOverrides: new Map() };
}

function intAttribute(element: Element, name: string, fallback: number): number {
  const parsed = Number.parseInt(attribute(element, name) ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Parse `word/numbering.xml`. Malformed input yields empty definitions. */
export function parseNumberingXml(xml: string): NumberingDefinitions {
  const definitions = emptyNumbering();
  let parsed: Document;
  try {
    parsed = parseXml(xml);
  } catch {
    return definitions;
  }
  if (parsed.getElementsByTagName('parsererror').length || !parsed.documentElement) {
    return definitions;
  }

  const root = parsed.documentElement;
  for (const abstractNum of children(root, 'abstractNum')) {
    const abstractId = attribute(abstractNum, 'abstractNumId');
    if (abstractId === null) continue;
    const levels = new Map<number, NumberingLevel>();
    for (const lvl of children(abstractNum, 'lvl')) {
      const ilvl = intAttribute(lvl, 'ilvl', 0);
      const startEl = children(lvl, 'start')[0];
      const fmtEl = children(lvl, 'numFmt')[0];
      const textEl = children(lvl, 'lvlText')[0];
      const lvlText = textEl ? attribute(textEl, 'val') : null;
      levels.set(ilvl, {
        ilvl,
        numFmt: (fmtEl ? attribute(fmtEl, 'val') : null) ?? 'decimal',
        start: startEl ? intAttribute(startEl, 'val', 1) : 1,
        ...(lvlText ? { lvlText } : {}),
      });
    }
    definitions.abstract.set(abstractId, levels);
  }

  for (const num of children(root, 'num')) {
    const numId = attribute(num, 'numId');
    if (numId === null) continue;
    const abstractEl = children(num, 'abstractNumId')[0];
    const abstractId = abstractEl ? attribute(abstractEl, 'val') : null;
    if (abstractId !== null) definitions.numToAbstract.set(numId, abstractId);

    const overrides = new Map<number, number>();
    for (const override of children(num, 'lvlOverride')) {
      const ilvl = intAttribute(override, 'ilvl', 0);
      const startEl = children(override, 'startOverride')[0];
      if (startEl) overrides.set(ilvl, intAttribute(startEl, 'val', 1));
    }
    if (overrides.size) definitions.startOverrides.set(numId, overrides);
  }

  return definitions;
}

function resolveNumberingLevel(
  definitions: NumberingDefinitions,
  numId: string,
  ilvl: number,
): NumberingLevel | undefined {
  const abstractId = definitions.numToAbstract.get(numId);
  if (abstractId === undefined) return undefined;
  const level = definitions.abstract.get(abstractId)?.get(ilvl);
  if (!level) return undefined;
  const override = definitions.startOverrides.get(numId)?.get(ilvl);
  return override === undefined ? level : { ...level, start: override };
}

function toLowerLetters(value: number): string {
  if (value <= 0) return String(value);
  let result = '';
  let remaining = value;
  while (remaining > 0) {
    remaining -= 1;
    result = String.fromCharCode(97 + (remaining % 26)) + result;
    remaining = Math.floor(remaining / 26);
  }
  return result;
}

function toRoman(value: number): string {
  if (value <= 0 || value > 3999) return String(value);
  const table: Array<[number, string]> = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
    [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i'],
  ];
  let result = '';
  let remaining = value;
  for (const [amount, numeral] of table) {
    while (remaining >= amount) {
      result += numeral;
      remaining -= amount;
    }
  }
  return result;
}

function formatCounter(value: number, numFmt: string): string {
  switch (numFmt) {
    case 'lowerLetter':
      return toLowerLetters(value);
    case 'upperLetter':
      return toLowerLetters(value).toUpperCase();
    case 'lowerRoman':
      return toRoman(value);
    case 'upperRoman':
      return toRoman(value).toUpperCase();
    default:
      return String(value);
  }
}

/**
 * Advance the counter for `numId`/`ilvl` and build its marker text.
 * Counters are keyed per num instance, so a new `w:num` restarts at its
 * level start; an item also resets counters for deeper levels.
 */
function listMarkerFor(
  definitions: NumberingDefinitions,
  counters: Map<string, number>,
  numId: string,
  ilvl: number,
): string {
  for (const key of Array.from(counters.keys())) {
    const separator = key.lastIndexOf(':');
    if (separator < 0) continue;
    if (key.slice(0, separator) === numId && Number(key.slice(separator + 1)) > ilvl) {
      counters.delete(key);
    }
  }

  const level = resolveNumberingLevel(definitions, numId, ilvl);
  const numFmt = level?.numFmt ?? 'decimal';
  // WinAnsi can draw U+2022 with pdf-lib's standard fonts (verified), so the
  // marker is a real bullet rather than a `-` fallback.
  if (numFmt === 'bullet') return '\u2022 ';
  if (numFmt === 'none') return '';

  const key = `${numId}:${ilvl}`;
  const previous = counters.get(key);
  const value = previous === undefined ? (level?.start ?? 1) : previous + 1;
  counters.set(key, value);

  if (level?.lvlText) {
    const replaced = level.lvlText.replace(/%(\d+)/g, (_match, digits: string) => {
      const targetIlvl = Number.parseInt(digits, 10) - 1;
      if (targetIlvl === ilvl) return formatCounter(value, numFmt);
      const ancestorLevel = resolveNumberingLevel(definitions, numId, targetIlvl);
      const ancestorValue =
        counters.get(`${numId}:${targetIlvl}`) ?? ancestorLevel?.start ?? 1;
      return formatCounter(ancestorValue, ancestorLevel?.numFmt ?? 'decimal');
    });
    const clean = sanitizeText(replaced);
    if (clean) return clean.endsWith(' ') ? clean : `${clean} `;
  }

  return `${formatCounter(value, numFmt)}. `;
}

// ---------------------------------------------------------------------------
// word/styles.xml: heading levels, style numPr, style run properties
// ---------------------------------------------------------------------------

export type DocStyleNumPr = { numId: string; ilvl: number };

export type DocStyle = {
  styleId: string;
  name?: string;
  type?: string;
  basedOn?: string;
  outlineLevel?: number;
  numPr?: DocStyleNumPr;
  runProps: RunProps;
};

type ResolvedStyle = {
  styleId: string;
  name?: string;
  outlineLevel?: number;
  numPr?: DocStyleNumPr;
  runProps: RunProps;
};

function parseNumPrElement(numPr: Element): DocStyleNumPr | undefined {
  const numIdEl = children(numPr, 'numId')[0];
  const numId = numIdEl ? attribute(numIdEl, 'val') : null;
  // numId 0 means "no numbering" and explicitly cancels a style's list.
  if (!numId || numId === '0') return undefined;
  const ilvlEl = children(numPr, 'ilvl')[0];
  const ilvl = ilvlEl ? intAttribute(ilvlEl, 'val', 0) : 0;
  return { numId, ilvl: ilvl >= 0 ? ilvl : 0 };
}

/** Parse `word/styles.xml` keyed by styleId. Malformed input yields an empty map. */
export function parseStylesXml(xml: string): Map<string, DocStyle> {
  const styles = new Map<string, DocStyle>();
  let parsed: Document;
  try {
    parsed = parseXml(xml);
  } catch {
    return styles;
  }
  if (parsed.getElementsByTagName('parsererror').length || !parsed.documentElement) {
    return styles;
  }

  for (const element of Array.from(parsed.documentElement.children)) {
    if (localName(element) !== 'style') continue;
    const styleId = attribute(element, 'styleId');
    if (!styleId) continue;

    const nameEl = children(element, 'name')[0];
    const basedOnEl = children(element, 'basedOn')[0];
    const pPr = children(element, 'pPr')[0];
    const outlineEl = pPr ? children(pPr, 'outlineLvl')[0] : undefined;
    const numPrEl = pPr ? children(pPr, 'numPr')[0] : undefined;
    const outlineLevel = outlineEl ? intAttribute(outlineEl, 'val', -1) : undefined;
    const parsedNumPr = numPrEl ? parseNumPrElement(numPrEl) : undefined;
    const name = nameEl ? attribute(nameEl, 'val') : null;
    const type = attribute(element, 'type');
    const basedOn = basedOnEl ? attribute(basedOnEl, 'val') : null;

    styles.set(styleId, {
      styleId,
      ...(name ? { name } : {}),
      ...(type ? { type } : {}),
      ...(basedOn ? { basedOn } : {}),
      ...(outlineLevel !== undefined && outlineLevel >= 0 ? { outlineLevel } : {}),
      ...(parsedNumPr ? { numPr: parsedNumPr } : {}),
      runProps: parseRPrProps(children(element, 'rPr')[0]),
    });
  }

  return styles;
}

function findStyle(styles: Map<string, DocStyle>, styleId: string): DocStyle | undefined {
  const exact = styles.get(styleId);
  if (exact) return exact;
  const lower = styleId.toLowerCase();
  for (const style of styles.values()) {
    if (style.styleId.toLowerCase() === lower) return style;
  }
  return undefined;
}

/** Follow `basedOn` chains: run props merge root-first; outline/numPr take the nearest definition. */
function resolveStyle(styles: Map<string, DocStyle>, styleId: string): ResolvedStyle | undefined {
  const first = findStyle(styles, styleId);
  if (!first) return undefined;

  const chain: DocStyle[] = [];
  const seen = new Set<string>();
  let current: DocStyle | undefined = first;
  while (current && !seen.has(current.styleId)) {
    seen.add(current.styleId);
    chain.push(current);
    current = current.basedOn ? findStyle(styles, current.basedOn) : undefined;
  }

  let runProps: RunProps = {};
  for (let index = chain.length - 1; index >= 0; index -= 1) {
    runProps = mergeRunProps(runProps, chain[index]!.runProps);
  }

  let outlineLevel: number | undefined;
  let numPr: DocStyleNumPr | undefined;
  for (const style of chain) {
    if (outlineLevel === undefined) outlineLevel = style.outlineLevel;
    if (!numPr) numPr = style.numPr;
  }

  return {
    styleId: first.styleId,
    ...(first.name ? { name: first.name } : {}),
    ...(outlineLevel !== undefined ? { outlineLevel } : {}),
    ...(numPr ? { numPr } : {}),
    runProps,
  };
}

// ---------------------------------------------------------------------------
// Paragraph content
// ---------------------------------------------------------------------------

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

function collectRunText(runElement: Element, state: { pageBreakAfter: boolean }): string {
  let text = '';
  const walk = (node: Node): void => {
    if (node.nodeType === 3) return;
    if (node.nodeType !== 1) return;
    const element = node as Element;
    const name = localName(element);
    if (name === 'rPr') return;
    if (name === 't') {
      text += element.textContent ?? '';
      return;
    }
    if (name === 'tab') {
      text += '    ';
      return;
    }
    if (name === 'br') {
      if (attribute(element, 'type') === 'page') state.pageBreakAfter = true;
      else text += '\n';
      return;
    }
    if (name === 'cr') {
      text += '\n';
      return;
    }
    for (const child of Array.from(element.childNodes)) walk(child);
  };
  for (const child of Array.from(runElement.childNodes)) walk(child);
  return text;
}

/** Extract runs with merged paragraph-style / character-style / direct formatting. */
function paragraphRuns(
  paragraph: Element,
  styles: Map<string, DocStyle>,
): { runs: DocRun[]; pageBreakAfter: boolean } {
  const pStyleEl = descendants(paragraph, 'pStyle')[0];
  const pStyleId = pStyleEl ? attribute(pStyleEl, 'val') : null;
  const paragraphProps = pStyleId ? (resolveStyle(styles, pStyleId)?.runProps ?? {}) : {};

  const runs: DocRun[] = [];
  const state = { pageBreakAfter: false };

  const walk = (node: Node): void => {
    if (node.nodeType === 3) return;
    if (node.nodeType !== 1) return;
    const element = node as Element;
    const name = localName(element);
    if (name === 'pPr' || name === 'rPr') return;

    if (name === 'r') {
      const rPr = children(element, 'rPr')[0];
      const rStyleEl = rPr ? children(rPr, 'rStyle')[0] : undefined;
      const rStyleId = rStyleEl ? attribute(rStyleEl, 'val') : null;
      const charProps = rStyleId ? (resolveStyle(styles, rStyleId)?.runProps ?? {}) : {};
      const props = mergeRunProps(mergeRunProps(paragraphProps, charProps), parseRPrProps(rPr));
      const text = collectRunText(element, state);
      if (text) {
        runs.push({
          text: sanitizeText(text),
          ...(props.bold !== undefined ? { bold: props.bold } : {}),
          ...(props.italic !== undefined ? { italic: props.italic } : {}),
          ...(props.size !== undefined ? { size: props.size } : {}),
          ...(props.color ? { color: props.color } : {}),
        });
      }
      return;
    }

    for (const child of Array.from(element.childNodes)) walk(child);
  };

  for (const child of Array.from(paragraph.childNodes)) walk(child);

  if (!runs.length) {
    const fallback = paragraphText(paragraph);
    if (fallback.text) {
      runs.push({ text: sanitizeText(fallback.text) });
      state.pageBreakAfter = state.pageBreakAfter || fallback.pageBreakAfter;
    }
  }

  return { runs, pageBreakAfter: state.pageBreakAfter };
}

function matchHeadingLevel(value: string): number | undefined {
  const trimmed = value.trim().toLowerCase();
  const heading = trimmed.match(/heading[^0-9]{0,3}([1-6])(?:\b|[^0-9])/);
  const level = heading ? Number.parseInt(heading[1]!, 10) : Number.NaN;
  if (Number.isFinite(level)) return level;
  if (/^[1-6]$/.test(trimmed)) return Number.parseInt(trimmed, 10);
  return undefined;
}

function styleOfParagraph(paragraph: Element, styles: Map<string, DocStyle>): DocBlock['style'] {
  const pStyleEl = descendants(paragraph, 'pStyle')[0];
  const value = (pStyleEl ? attribute(pStyleEl, 'val') : null) ?? '';
  const resolved = value ? resolveStyle(styles, value) : undefined;
  const name = resolved?.name ?? '';

  // Title wins over heading markers, matching the previous behaviour.
  if (/title/.test(value.toLowerCase()) || /title/.test(name.toLowerCase())) return 'title';

  const byName = matchHeadingLevel(value) ?? matchHeadingLevel(name);
  if (byName) return `heading${byName}` as DocBlock['style'];

  if (resolved?.outlineLevel !== undefined && resolved.outlineLevel >= 0 && resolved.outlineLevel <= 5) {
    return `heading${resolved.outlineLevel + 1}` as DocBlock['style'];
  }

  const pPr = children(paragraph, 'pPr')[0];
  const directOutline = pPr ? children(pPr, 'outlineLvl')[0] : undefined;
  if (directOutline) {
    const outline = intAttribute(directOutline, 'val', -1);
    if (outline >= 0 && outline <= 5) return `heading${outline + 1}` as DocBlock['style'];
  }

  return 'body';
}

function listInfoOfParagraph(
  paragraph: Element,
  styles: Map<string, DocStyle>,
): DocStyleNumPr | undefined {
  const pPr = children(paragraph, 'pPr')[0];
  const directNumPr = pPr ? children(pPr, 'numPr')[0] : undefined;
  if (directNumPr) return parseNumPrElement(directNumPr);

  const pStyleEl = descendants(paragraph, 'pStyle')[0];
  const value = pStyleEl ? attribute(pStyleEl, 'val') : null;
  return value ? resolveStyle(styles, value)?.numPr : undefined;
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
    // \u2022 is kept: pdf-lib's WinAnsi encoding draws it as a real bullet.
    .replace(/[^\x09\x0A\x20-\x7E\u00A1-\u00FF\u2022]/g, '?');
}

export type ParseDocxXmlExtras = {
  numberingXml?: string;
  stylesXml?: string;
};

/** Parse the WordprocessingML body into text-first blocks in document order. */
export function parseDocxXml(
  xml: string,
  coreXml?: string,
  extras?: ParseDocxXmlExtras,
): { blocks: DocBlock[]; title?: string } {
  const parser = new DOMParser();
  const documentXml = parser.parseFromString(xml, 'application/xml');
  if (documentXml.getElementsByTagName('parsererror').length) {
    throw new PdfError('That .docx could not be read. It may be damaged.', 'invalid');
  }

  const body = descendants(documentXml.documentElement, 'body')[0];
  if (!body) throw new PdfError('That .docx has no document body.', 'invalid');

  let numbering: NumberingDefinitions = emptyNumbering();
  if (extras?.numberingXml) {
    try {
      numbering = parseNumberingXml(extras.numberingXml);
    } catch {
      numbering = emptyNumbering();
    }
  }
  let styles = new Map<string, DocStyle>();
  if (extras?.stylesXml) {
    try {
      styles = parseStylesXml(extras.stylesXml);
    } catch {
      styles = new Map();
    }
  }

  const blocks: DocBlock[] = [];
  const counters = new Map<string, number>();

  for (const element of Array.from(body.children)) {
    const name = localName(element);

    if (name === 'p') {
      const { runs, pageBreakAfter } = paragraphRuns(element, styles);
      const plain = runs
        .map((run) => run.text)
        .join('')
        .split('\n')
        .map((line) => sanitizeText(line).replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n')
        .trim();
      if (!plain) {
        if (pageBreakAfter && blocks.length) blocks[blocks.length - 1]!.pageBreakAfter = true;
        continue;
      }

      const list = listInfoOfParagraph(element, styles);
      const listMarker = list ? listMarkerFor(numbering, counters, list.numId, list.ilvl) : undefined;

      blocks.push({
        text: listMarker ? `${listMarker}${plain}` : plain,
        style: styleOfParagraph(element, styles),
        pageBreakAfter,
        ...(runs.length ? { runs } : {}),
        ...(listMarker ? { listMarker } : {}),
        ...(list && listMarker ? { indentLevel: list.ilvl } : {}),
      });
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
      return { bold: true, size: fontSize * 1.8, gap: fontSize * 1.4 };
    case 'heading1':
      return { bold: true, size: fontSize * 1.45, gap: fontSize * 0.9 };
    case 'heading2':
      return { bold: true, size: fontSize * 1.2, gap: fontSize * 0.7 };
    case 'heading3':
      return { bold: true, size: fontSize * 1.12, gap: fontSize * 0.6 };
    case 'heading4':
      return { bold: true, size: fontSize * 1.05, gap: fontSize * 0.55 };
    case 'heading5':
      return { bold: true, size: fontSize, gap: fontSize * 0.5 };
    case 'heading6':
      return { bold: true, size: fontSize * 0.96, gap: fontSize * 0.5 };
    case 'table':
      return { bold: false, size: fontSize * 0.95, gap: fontSize * 0.8 };
    default:
      return { bold: false, size: fontSize, gap: fontSize * 0.6 };
  }
}

type DocxFonts = {
  regular: PDFFont;
  bold: PDFFont;
  oblique: PDFFont;
  boldOblique: PDFFont;
};

type FontKey = keyof DocxFonts;

type ResolvedRunStyle = {
  fontKey: FontKey;
  size: number;
  color: [number, number, number];
};

type RunToken = ResolvedRunStyle & { text: string; spaceBefore: boolean };

const DEFAULT_COLOR: [number, number, number] = [0.09, 0.09, 0.08];

function resolveRunStyle(
  run: DocRun,
  blockBold: boolean,
  blockSize: number,
  baseFontSize: number,
): ResolvedRunStyle {
  const bold = run.bold ?? blockBold;
  const italic = run.italic ?? false;
  const fontKey: FontKey = bold ? (italic ? 'boldOblique' : 'bold') : italic ? 'oblique' : 'regular';
  // w:sz points are absolute in the source document; scale them relative to
  // the nominal 11pt body size so the user's font-size choice still applies.
  const size =
    run.size !== undefined
      ? Math.max(6, Math.min(96, run.size * (baseFontSize / DOC_NOMINAL_SIZE)))
      : blockSize;
  return { fontKey, size, color: run.color ?? DEFAULT_COLOR };
}

/** Split runs into logical lines (on `\n`) of word tokens with resolved styles. */
function tokenizeRuns(runs: DocRun[], resolve: (run: DocRun) => ResolvedRunStyle): RunToken[][] {
  const lines: RunToken[][] = [[]];
  let spacePending = false;

  for (const run of runs) {
    const style = resolve(run);
    const segments = run.text.split('\n');
    segments.forEach((segment, index) => {
      if (index > 0) {
        lines.push([]);
        spacePending = false;
      }
      const parts = segment.match(/\S+|\s+/g) ?? [];
      for (const part of parts) {
        if (/^\s+$/.test(part)) {
          if (lines[lines.length - 1]!.length) spacePending = true;
        } else {
          lines[lines.length - 1]!.push({ ...style, text: part, spaceBefore: spacePending });
          spacePending = false;
        }
      }
    });
  }

  return lines;
}

function splitLongToken(token: RunToken, fonts: DocxFonts, maxWidth: number): RunToken[] {
  const font = fonts[token.fontKey];
  if (font.widthOfTextAtSize(token.text, token.size) <= maxWidth) return [token];

  const chunks: RunToken[] = [];
  let chunk = '';
  let isFirst = true;
  for (const character of token.text) {
    if (chunk && font.widthOfTextAtSize(chunk + character, token.size) > maxWidth) {
      chunks.push({ ...token, text: chunk, spaceBefore: isFirst ? token.spaceBefore : false });
      isFirst = false;
      chunk = character;
    } else {
      chunk += character;
    }
  }
  if (chunk) {
    chunks.push({ ...token, text: chunk, spaceBefore: isFirst ? token.spaceBefore : false });
  }
  return chunks.length ? chunks : [token];
}

/** Greedily wrap one logical line of tokens to `maxWidth`. */
function wrapTokenLine(tokens: RunToken[], fonts: DocxFonts, maxWidth: number): RunToken[][] {
  const expanded = tokens.flatMap((token) => splitLongToken(token, fonts, maxWidth));
  const lines: RunToken[][] = [];
  let current: RunToken[] = [];
  let currentWidth = 0;

  for (const token of expanded) {
    const font = fonts[token.fontKey];
    const spaceWidth =
      token.spaceBefore && current.length ? font.widthOfTextAtSize(' ', token.size) : 0;
    const tokenWidth = font.widthOfTextAtSize(token.text, token.size);
    if (current.length && currentWidth + spaceWidth + tokenWidth > maxWidth) {
      lines.push(current);
      current = [{ ...token, spaceBefore: false }];
      currentWidth = tokenWidth;
    } else {
      current.push(token);
      currentWidth += spaceWidth + tokenWidth;
    }
  }
  lines.push(current);
  return lines;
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
  const readOptional = async (path: string): Promise<string | undefined> => {
    try {
      return await zip.file(path)?.async('string');
    } catch {
      return undefined;
    }
  };
  const coreXml = await readOptional('docProps/core.xml');
  const numberingXml = await readOptional('word/numbering.xml');
  const stylesXml = await readOptional('word/styles.xml');

  const { blocks, title } = parseDocxXml(documentXml, coreXml, { numberingXml, stylesXml });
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
  const oblique = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const boldOblique = await pdf.embedFont(StandardFonts.HelveticaBoldOblique);
  const fonts: DocxFonts = { regular, bold, oblique, boldOblique };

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

    if (block.runs?.length) {
      const indent = (block.indentLevel ?? 0) * LIST_INDENT_PER_LEVEL;
      const marker = block.listMarker ?? '';
      const markerFont = style.bold ? fonts.bold : fonts.regular;
      const markerWidth = marker ? markerFont.widthOfTextAtSize(marker, style.size) : 0;
      const indentX = margin + indent;
      const textX = indentX + markerWidth;
      const textMaxWidth = Math.max(24, width - margin - textX);

      const logicalLines = tokenizeRuns(block.runs, (run) =>
        resolveRunStyle(run, style.bold, style.size, options.fontSize),
      );

      let firstVisualLine = true;
      for (const logicalLine of logicalLines) {
        for (const line of wrapTokenLine(logicalLine, fonts, textMaxWidth)) {
          const lineSize = Math.max(style.size, ...line.map((token) => token.size));
          const lineHeight = lineSize * 1.35;
          if (y - lineHeight < margin) addPage();

          if (firstVisualLine && marker) {
            page.drawText(marker, {
              x: indentX,
              y,
              size: style.size,
              font: markerFont,
              color: rgb(...DEFAULT_COLOR),
            });
          }

          let x = textX;
          for (const token of line) {
            const font = fonts[token.fontKey];
            if (token.spaceBefore && x > textX) {
              x += font.widthOfTextAtSize(' ', token.size);
            }
            page.drawText(token.text, {
              x,
              y,
              size: token.size,
              font,
              color: rgb(...token.color),
            });
            x += font.widthOfTextAtSize(token.text, token.size);
          }

          y -= lineHeight;
          firstVisualLine = false;
        }
      }

      y -= style.gap;
      continue;
    }

    const font = style.bold ? fonts.bold : fonts.regular;
    const lineHeight = style.size * 1.35;

    for (const rawLine of block.text.split('\n')) {
      for (const line of wrapLine(rawLine.trim(), font, style.size, maxTextWidth)) {
        if (y - lineHeight < margin) addPage();
        page.drawText(line, {
          x: margin,
          y,
          size: style.size,
          font,
          color: rgb(...DEFAULT_COLOR),
        });
        y -= lineHeight;
      }
    }

    y -= style.gap;
  }

  return pdf.save();
}
