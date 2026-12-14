import { clamp } from '@/lib/format';
import { PdfError } from '@/lib/pdf/errors';

export type PptxTextRun = { text: string; fontSize?: number; bold?: boolean; italic?: boolean; color?: string };
export type PptxTableCell = {
  runs: PptxTextRun[];
  align?: 'left' | 'center' | 'right';
  fill?: string;
  gridSpan: number;
  rowSpan: number;
  /** Cell covered by a horizontal/vertical merge to its left/above; renderer skips it. */
  hMerge?: boolean;
  vMerge?: boolean;
};
export type PptxTableRow = { height: number; cells: PptxTableCell[] };
export type PptxShape =
  | { kind: 'text'; x: number; y: number; width: number; height: number; runs: PptxTextRun[]; align?: 'left' | 'center' | 'right' }
  | { kind: 'image'; x: number; y: number; width: number; height: number; data: Uint8Array; mime: 'image/png' | 'image/jpeg' }
  | {
      kind: 'table';
      x: number;
      y: number;
      width: number;
      height: number;
      colWidths: number[];
      rows: PptxTableRow[];
    };
export type PptxSlide = { width: number; height: number; background?: string; shapes: PptxShape[]; notes?: string };
export type PptxDeck = {
  slides: PptxSlide[];
  /** Human-readable truncation notes (slides/shapes/images dropped at caps). */
  warnings: string[];
};

type PptxReadStats = {
  droppedSlides: number;
  droppedShapes: number;
  droppedImages: number;
  unsupportedGraphics: number;
};

const MAX_OFFICE_BYTES = 100 * 1024 * 1024;
const MAX_SLIDES = 100;
const MAX_SHAPES_PER_SLIDE = 500;
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_GROUP_DEPTH = 8;
const MAX_TABLE_ROWS = 200;
const MAX_TABLE_COLS = 100;
const DEFAULT_SLIDE_WIDTH = 9_144_000;
const DEFAULT_SLIDE_HEIGHT = 5_143_500;

const SCHEME_COLORS: Record<string, string> = {
  tx1: '#000000',
  tx2: '#44546A',
  bg1: '#FFFFFF',
  bg2: '#E7E6E6',
  dk1: '#000000',
  lt1: '#FFFFFF',
  dk2: '#44546A',
  lt2: '#E7E6E6',
  accent1: '#4472C4',
  accent2: '#ED7D31',
  accent3: '#A5A5A5',
  accent4: '#FFC000',
  accent5: '#5B9BD5',
  accent6: '#70AD47',
  hlink: '#0563C1',
  folHlink: '#954F72',
};

/**
 * Theme colors actually declared by the deck. `scheme` is keyed by theme
 * scheme names (dk1, lt1, accent1, …); `clrMap` (from the slide master)
 * maps color-scheme names used in slides (bg1, tx1, accent1, …) onto those
 * scheme names. Both fall back to SCHEME_COLORS above when a deck does not
 * declare them.
 */
type ThemeContext = { scheme: Record<string, string>; clrMap: Record<string, string> };

type XmlRecord = Record<string, unknown>;
type ZipLike = { file: (path: string) => unknown };
type XmlParser = { parse: (xml: string) => unknown };

type GroupTransform = {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  childX: number;
  childY: number;
};

const IDENTITY: GroupTransform = {
  offsetX: 0,
  offsetY: 0,
  scaleX: 1,
  scaleY: 1,
  childX: 0,
  childY: 0,
};

function asRecord(value: unknown): XmlRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as XmlRecord) : {};
}

function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function attrString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return undefined;
}

function attrNumber(value: unknown): number | undefined {
  const text = attrString(value);
  if (text === undefined || text.trim() === '') return undefined;
  const number = Number(text);
  return Number.isFinite(number) ? number : undefined;
}

function attrBool(value: unknown): boolean | undefined {
  const text = attrString(value);
  if (text === undefined) return undefined;
  return text === '1' || text.toLowerCase() === 'true';
}

function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  const record = asRecord(value);
  const text = record['#text'];
  if (typeof text === 'string') return text;
  if (typeof text === 'number') return String(text);
  return '';
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_match, decimal: string) => {
      const code = Number.parseInt(decimal, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/_x([0-9a-f]{4})_/gi, (_match, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
}

function resolveZipPath(baseDir: string, target: string): string {
  const clean = target.replace(/\\/g, '/').trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(clean)) return clean;
  const parts = (clean.startsWith('/') ? clean.slice(1) : `${baseDir}/${clean}`).split('/');
  const output: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') output.pop();
    else output.push(part);
  }
  return output.join('/');
}

function dirname(path: string): string {
  const index = path.lastIndexOf('/');
  return index >= 0 ? path.slice(0, index) : '';
}

function relsPathFor(path: string): string {
  const directory = dirname(path);
  const file = path.slice(path.lastIndexOf('/') + 1);
  return directory ? `${directory}/_rels/${file}.rels` : `_rels/${file}.rels`;
}

function assertZipSignature(data: Uint8Array, label: string): void {
  const valid =
    data.length >= 4 &&
    data[0] === 0x50 &&
    data[1] === 0x4b &&
    (data[2] === 0x03 || data[2] === 0x05 || data[2] === 0x07);
  if (!valid) {
    throw new PdfError(
      `That file is not a valid ${label}. It may be damaged or renamed from another format.`,
      'invalid',
    );
  }
}

async function readZipText(zip: ZipLike, path: string): Promise<string | null> {
  const entry = zip.file(path) as { async: (type: 'string') => Promise<string> } | null;
  if (!entry) return null;
  try {
    return await entry.async('string');
  } catch {
    return null;
  }
}

async function readZipBytes(
  zip: ZipLike,
  path: string,
  maxBytes: number,
): Promise<Uint8Array | null> {
  const entry = zip.file(path) as { async: (type: 'uint8array') => Promise<Uint8Array> } | null;
  if (!entry) return null;
  try {
    const bytes = await entry.async('uint8array');
    return bytes.byteLength <= maxBytes ? bytes : null;
  } catch {
    return null;
  }
}

function normalizeColor(value: unknown): string | undefined {
  const text = attrString(value);
  if (!text) return undefined;
  const hex = text.replace(/^#/, '').trim();
  if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex.toUpperCase()}`;
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return `#${hex
      .split('')
      .map((character) => character + character)
      .join('')
      .toUpperCase()}`;
  }
  return undefined;
}

/** DrawingML percentages are 100000ths ("60000" = 60%); also accept "60%" or a plain fraction. */
function percentFraction(value: unknown): number | undefined {
  const text = attrString(value)?.trim();
  if (!text) return undefined;
  if (text.endsWith('%')) {
    const percent = Number(text.slice(0, -1));
    return Number.isFinite(percent) ? clamp(percent / 100, -1, 1) : undefined;
  }
  const number = Number(text);
  if (!Number.isFinite(number)) return undefined;
  return clamp(Math.abs(number) > 1 ? number / 100_000 : number, -1, 1);
}

/**
 * Approximate sRGB tint/shade/luminance adjustment (no HSL round-trip):
 * lumMod scales each channel, lumOff/tint blend toward white
 * `(255-v)*f`, and shade darkens by `v*(1-f)`. Applied in that order;
 * alpha and other children are ignored.
 */
function adjustColor(hex: string, transformNode: unknown): string {
  const record = asRecord(transformNode);
  const lumMod = percentFraction(asRecord(record.lumMod)['@_val']);
  const lumOff = percentFraction(asRecord(record.lumOff)['@_val']);
  const tint = percentFraction(asRecord(record.tint)['@_val']);
  const shade = percentFraction(asRecord(record.shade)['@_val']);
  if (lumMod === undefined && lumOff === undefined && tint === undefined && shade === undefined) return hex;
  const int = Number.parseInt(hex.slice(1), 16);
  const adjust = (value: number): number => {
    let channel = value;
    if (lumMod !== undefined) channel *= clamp(lumMod, 0, 1);
    if (lumOff !== undefined) channel += (255 - channel) * lumOff;
    if (tint !== undefined) channel += (255 - channel) * clamp(tint, 0, 1);
    if (shade !== undefined) channel *= 1 - clamp(shade, 0, 1);
    return Math.round(clamp(channel, 0, 255));
  };
  const toHex = (value: number) => adjust(value).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex((int >> 16) & 255)}${toHex((int >> 8) & 255)}${toHex(int & 255)}`;
}

function resolveSchemeColor(name: string, node: unknown, theme?: ThemeContext): string | undefined {
  const mapped = theme?.clrMap[name];
  let hex: string | undefined;
  for (const candidate of [mapped, name]) {
    if (candidate && theme?.scheme[candidate]) {
      hex = theme.scheme[candidate];
      break;
    }
  }
  hex ??= SCHEME_COLORS[name] ?? (mapped ? SCHEME_COLORS[mapped] : undefined);
  return hex ? adjustColor(hex, node) : undefined;
}

function readSolidFill(fill: unknown, theme?: ThemeContext): string | undefined {
  const record = asRecord(fill);
  const srgbNode = record.srgbClr;
  const direct = normalizeColor(asRecord(srgbNode)['@_val']);
  if (direct) return adjustColor(direct, srgbNode);
  const scheme = attrString(asRecord(record.schemeClr)['@_val']);
  return scheme ? resolveSchemeColor(scheme, record.schemeClr, theme) : undefined;
}

function readBackground(background: unknown, theme?: ThemeContext): string | undefined {
  const record = asRecord(background);
  return readSolidFill(asRecord(record.bgPr).solidFill, theme);
}

function findNodeByKey(value: unknown, key: string): unknown {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findNodeByKey(item, key);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  const record = asRecord(value);
  if (key in record) return record[key];
  for (const child of Object.values(record)) {
    const found = findNodeByKey(child, key);
    if (found !== undefined) return found;
  }
  return undefined;
}

function colorFromThemeEntry(node: unknown): string | undefined {
  const record = asRecord(node);
  const srgb = normalizeColor(asRecord(record.srgbClr)['@_val']);
  if (srgb) return adjustColor(srgb, record.srgbClr);
  // System colors carry their concrete value in lastClr (val is a name like windowText).
  return normalizeColor(asRecord(record.sysClr)['@_lastClr']);
}

const THEME_SCHEME_NAMES = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'] as const;

function parseThemeScheme(parsed: unknown): Record<string, string> {
  const scheme: Record<string, string> = {};
  const record = asRecord(findNodeByKey(parsed, 'clrScheme'));
  for (const name of THEME_SCHEME_NAMES) {
    const color = colorFromThemeEntry(record[name]);
    if (color) scheme[name] = color;
  }
  return scheme;
}

const CLRMAP_NAMES = ['bg1', 'tx1', 'bg2', 'tx2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'] as const;

function parseClrMap(parsed: unknown): Record<string, string> {
  const record = asRecord(findNodeByKey(parsed, 'clrMap'));
  const map: Record<string, string> = {};
  for (const name of CLRMAP_NAMES) {
    const target = attrString(record[`@_${name}`]);
    if (target) map[name] = target;
  }
  return map;
}

function mapAlign(value: unknown): 'left' | 'center' | 'right' | undefined {
  const align = attrString(value);
  if (align === 'ctr') return 'center';
  if (align === 'r') return 'right';
  if (align === 'l' || align === 'just' || align === 'dist') return 'left';
  return undefined;
}

function mapX(transform: GroupTransform, value: number): number {
  return transform.offsetX + (value - transform.childX) * transform.scaleX;
}

function mapY(transform: GroupTransform, value: number): number {
  return transform.offsetY + (value - transform.childY) * transform.scaleY;
}

function readRun(node: unknown, theme?: ThemeContext): PptxTextRun | null {
  const run = asRecord(node);
  const text = decodeXmlEntities(textOf(run.t));
  if (!text) return null;
  const properties = asRecord(run.rPr);
  const sizeRaw = attrNumber(properties['@_sz']);
  const fontSize = sizeRaw !== undefined ? clamp(sizeRaw / 100, 1, 400) : undefined;
  const bold = attrBool(properties['@_b']);
  const italic = attrBool(properties['@_i']);
  const color = readSolidFill(properties.solidFill, theme);
  return {
    text,
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(bold !== undefined ? { bold } : {}),
    ...(italic !== undefined ? { italic } : {}),
    ...(color ? { color } : {}),
  };
}

function readTextBody(
  txBody: unknown,
  theme?: ThemeContext,
): {
  runs: PptxTextRun[];
  align?: 'left' | 'center' | 'right';
} {
  const body = asRecord(txBody);
  const paragraphs = asArray(body.p);
  const runs: PptxTextRun[] = [];
  let align: 'left' | 'center' | 'right' | undefined;
  let paragraphCount = 0;

  for (const node of paragraphs) {
    const paragraph = asRecord(node);
    const paragraphAlign = mapAlign(asRecord(paragraph.pPr)['@_algn']);
    if (!align && paragraphAlign) align = paragraphAlign;

    const paragraphRuns: PptxTextRun[] = [];
    for (const runNode of asArray(paragraph.r)) {
      const run = readRun(runNode, theme);
      if (run) paragraphRuns.push(run);
    }
    for (const fieldNode of asArray(paragraph.fld)) {
      const run = readRun(fieldNode, theme);
      if (run) paragraphRuns.push(run);
    }
    const breakCount = asArray(paragraph.br).length;
    if (paragraphRuns.length === 0 && breakCount === 0) continue;

    if (paragraphCount > 0) runs.push({ text: '\n' });
    runs.push(...paragraphRuns);
    for (let index = 0; index < breakCount; index += 1) runs.push({ text: '\n' });
    paragraphCount += 1;
  }

  return { runs, ...(align ? { align } : {}) };
}

function readFrame(node: unknown): { x: number; y: number; width: number; height: number } | null {
  const frame = asRecord(node);
  const offset = asRecord(frame.off);
  const extent = asRecord(frame.ext);
  const x = attrNumber(offset['@_x']) ?? 0;
  const y = attrNumber(offset['@_y']) ?? 0;
  const width = attrNumber(extent['@_cx']) ?? 0;
  const height = attrNumber(extent['@_cy']) ?? 0;
  if (width <= 0 || height <= 0) return null;
  return { x, y, width, height };
}

function imageMime(path: string): 'image/png' | 'image/jpeg' | null {
  const extension = path.split('.').pop()?.toLowerCase();
  if (extension === 'png') return 'image/png';
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg';
  return null;
}

type ShapeOrderEntry = { tag: string; index: number };

type SlideResources = {
  zip: ZipLike;
  relationships: Map<string, string>;
  slidePath: string;
  theme?: ThemeContext;
  /**
   * Document-order sequences per spTree/grpSp container, keyed by path
   * ('' for the slide spTree, '0', '0/1', … for nested groups). The normal
   * (non-preserveOrder) parse groups siblings by tag, so this restores the
   * interleaving that defines z-order.
   */
  orderedSequences?: Map<string, ShapeOrderEntry[]>;
};

function readTextShape(node: unknown, transform: GroupTransform, theme?: ThemeContext): PptxShape | null {
  const shape = asRecord(node);
  const frame = readFrame(asRecord(shape.spPr).xfrm);
  if (!frame) return null;
  const { runs, align } = readTextBody(shape.txBody, theme);
  if (runs.length === 0) return null;
  return {
    kind: 'text',
    x: mapX(transform, frame.x),
    y: mapY(transform, frame.y),
    width: frame.width * transform.scaleX,
    height: frame.height * transform.scaleY,
    runs,
    ...(align ? { align } : {}),
  };
}

const ORDERED_SHAPE_TAGS = new Set(['pic', 'sp', 'grpSp', 'graphicFrame']);

type OrderedElement = { tag: string; children: unknown[] };

function orderedElements(children: unknown): OrderedElement[] {
  if (!Array.isArray(children)) return [];
  const elements: OrderedElement[] = [];
  for (const item of children) {
    const record = asRecord(item);
    for (const key of Object.keys(record)) {
      if (key === ':@' || key === '#text') continue;
      const tag = key.includes(':') ? key.slice(key.lastIndexOf(':') + 1) : key;
      const value = record[key];
      elements.push({ tag, children: Array.isArray(value) ? value : [] });
    }
  }
  return elements;
}

function buildOrderedSequences(orderedDoc: unknown): Map<string, ShapeOrderEntry[]> {
  const sequences = new Map<string, ShapeOrderEntry[]>();
  const visit = (children: unknown, ownerTag: string, ownerPath: string): void => {
    const elements = orderedElements(children);
    if (ownerTag === 'spTree' || ownerTag === 'grpSp') {
      const counts: Record<string, number> = {};
      const sequence: ShapeOrderEntry[] = [];
      for (const element of elements) {
        if (!ORDERED_SHAPE_TAGS.has(element.tag)) continue;
        const index = counts[element.tag] ?? 0;
        counts[element.tag] = index + 1;
        sequence.push({ tag: element.tag, index });
      }
      sequences.set(ownerPath, sequence);
    }
    let groupIndex = 0;
    for (const element of elements) {
      let childPath = ownerPath;
      if (element.tag === 'spTree') childPath = '';
      else if (element.tag === 'grpSp') {
        childPath = ownerPath ? `${ownerPath}/${groupIndex}` : `${groupIndex}`;
        groupIndex += 1;
      }
      visit(element.children, element.tag, childPath);
    }
  };
  visit(orderedDoc, '', '');
  return sequences;
}

function readTableCell(node: unknown, theme?: ThemeContext): PptxTableCell {
  const cell = asRecord(node);
  const { runs, align } = readTextBody(cell.txBody, theme);
  const fill = readSolidFill(asRecord(cell.tcPr).solidFill, theme);
  const gridSpan = clamp(Math.floor(attrNumber(cell['@_gridSpan']) ?? 1), 1, MAX_TABLE_COLS);
  const rowSpan = clamp(Math.floor(attrNumber(cell['@_rowSpan']) ?? 1), 1, MAX_TABLE_ROWS);
  const hMerge = attrBool(cell['@_hMerge']);
  const vMerge = attrBool(cell['@_vMerge']);
  return {
    runs,
    ...(align ? { align } : {}),
    ...(fill ? { fill } : {}),
    gridSpan,
    rowSpan,
    ...(hMerge ? { hMerge } : {}),
    ...(vMerge ? { vMerge } : {}),
  };
}

function readGraphicFrame(
  node: unknown,
  transform: GroupTransform,
  theme: ThemeContext | undefined,
  stats: PptxReadStats,
): PptxShape | null {
  const frameNode = asRecord(node);
  const graphicData = asRecord(asRecord(frameNode.graphic).graphicData);
  if (!('tbl' in graphicData)) {
    // Charts, SmartArt (diagram), OLE and other graphicData payloads are not drawn.
    stats.unsupportedGraphics += 1;
    return null;
  }
  const frame = readFrame(frameNode.xfrm);
  if (!frame) {
    stats.unsupportedGraphics += 1;
    return null;
  }
  const tbl = asRecord(graphicData.tbl);
  const declaredWidths = asArray(asRecord(tbl.tblGrid).gridCol)
    .map((col) => attrNumber(asRecord(col)['@_w']) ?? 0)
    .filter((width) => width > 0)
    .slice(0, MAX_TABLE_COLS);

  const rawRows = asArray(tbl.tr).slice(0, MAX_TABLE_ROWS);
  const rows: PptxTableRow[] = rawRows.map((rowNode) => {
    const row = asRecord(rowNode);
    const declaredHeight = attrNumber(row['@_h']) ?? 0;
    const height =
      declaredHeight > 0 && rawRows.length > 0
        ? declaredHeight * transform.scaleY
        : (frame.height * transform.scaleY) / Math.max(1, rawRows.length);
    return { height, cells: asArray(row.tc).map((cell) => readTableCell(cell, theme)) };
  });

  let colCount = declaredWidths.length;
  for (const row of rows) {
    // Merge-covered cells repeat a column already spanned by their master.
    const rowCols = row.cells.reduce(
      (total, cell) => total + (cell.hMerge || cell.vMerge ? 0 : cell.gridSpan),
      0,
    );
    colCount = Math.max(colCount, rowCols);
  }
  colCount = clamp(colCount, 1, MAX_TABLE_COLS);
  const declaredTotal = declaredWidths.reduce((total, width) => total + width, 0);
  const fallbackWidth =
    declaredTotal > 0 ? declaredTotal / colCount : (frame.width * transform.scaleX) / colCount;
  const colWidths = Array.from({ length: colCount }, (_unused, index) => {
    const declared = declaredWidths[index];
    return (declared && declared > 0 ? declared * transform.scaleX : fallbackWidth);
  });

  return {
    kind: 'table',
    x: mapX(transform, frame.x),
    y: mapY(transform, frame.y),
    width: frame.width * transform.scaleX,
    height: frame.height * transform.scaleY,
    colWidths,
    rows,
  };
}

async function readPictureShape(
  node: unknown,
  transform: GroupTransform,
  resources: SlideResources,
): Promise<PptxShape | null> {
  const picture = asRecord(node);
  const frame = readFrame(asRecord(picture.spPr).xfrm);
  if (!frame) return null;

  const blip = asRecord(asRecord(picture.blipFill).blip);
  const embedId = attrString(blip['@_embed']);
  if (!embedId) return null;
  const target = resources.relationships.get(embedId);
  if (!target) return null;

  const path = resolveZipPath(dirname(resources.slidePath), target);
  const mime = imageMime(path);
  if (!mime) return null;
  const data = await readZipBytes(resources.zip, path, MAX_IMAGE_BYTES);
  if (!data) return null;

  return {
    kind: 'image',
    x: mapX(transform, frame.x),
    y: mapY(transform, frame.y),
    width: frame.width * transform.scaleX,
    height: frame.height * transform.scaleY,
    data,
    mime,
  };
}

async function extractGroup(
  node: unknown,
  transform: GroupTransform,
  resources: SlideResources,
  output: PptxShape[],
  depth: number,
  stats: PptxReadStats,
  orderPath = '',
): Promise<void> {
  const group = asRecord(node);
  const frame = asRecord(asRecord(group.grpSpPr).xfrm);
  const offset = asRecord(frame.off);
  const extent = asRecord(frame.ext);
  const childOffset = asRecord(frame.chOff);
  const childExtent = asRecord(frame.chExt);

  const x = attrNumber(offset['@_x']) ?? 0;
  const y = attrNumber(offset['@_y']) ?? 0;
  const width = attrNumber(extent['@_cx']) ?? 0;
  const height = attrNumber(extent['@_cy']) ?? 0;
  const childWidth = attrNumber(childExtent['@_cx']) ?? 0;
  const childHeight = attrNumber(childExtent['@_cy']) ?? 0;
  if (width <= 0 || height <= 0 || childWidth <= 0 || childHeight <= 0) return;

  const absoluteWidth = width * transform.scaleX;
  const absoluteHeight = height * transform.scaleY;
  const childTransform: GroupTransform = {
    offsetX: mapX(transform, x),
    offsetY: mapY(transform, y),
    scaleX: absoluteWidth / childWidth,
    scaleY: absoluteHeight / childHeight,
    childX: attrNumber(childOffset['@_x']) ?? 0,
    childY: attrNumber(childOffset['@_y']) ?? 0,
  };

  await extractShapes(group, childTransform, resources, output, depth + 1, stats, orderPath);
}

async function extractShapes(
  spTree: unknown,
  transform: GroupTransform,
  resources: SlideResources,
  output: PptxShape[],
  depth: number,
  stats: PptxReadStats,
  orderPath = '',
): Promise<void> {
  if (depth > MAX_GROUP_DEPTH) {
    // Everything under an over-deep group is dropped; count its top-level
    // shapes so the cap is visible in the warnings.
    const tree = asRecord(spTree);
    stats.droppedShapes +=
      asArray(tree.pic).length +
      asArray(tree.sp).length +
      asArray(tree.grpSp).length +
      asArray(tree.graphicFrame).length;
    return;
  }
  const tree = asRecord(spTree);
  const atCap = () => output.length >= MAX_SHAPES_PER_SLIDE;

  const byTag: Record<string, unknown[]> = {
    pic: asArray(tree.pic),
    sp: asArray(tree.sp),
    grpSp: asArray(tree.grpSp),
    graphicFrame: asArray(tree.graphicFrame),
  };
  // Preserve document (z-)order: the preserveOrder parse recorded how the
  // tags interleaved. Without it, fall back to pic/sp/grpSp/graphicFrame.
  const entries: ShapeOrderEntry[] =
    resources.orderedSequences?.get(orderPath) ??
    (['pic', 'sp', 'grpSp', 'graphicFrame'] as const).flatMap((tag) =>
      byTag[tag]!.map((_node, index) => ({ tag, index })),
    );

  for (let position = 0; position < entries.length; position += 1) {
    if (atCap()) {
      stats.droppedShapes += entries.length - position;
      break;
    }
    const { tag, index } = entries[position]!;
    const node = byTag[tag]?.[index];
    if (node === undefined) continue;
    if (tag === 'pic') {
      const shape = await readPictureShape(node, transform, resources);
      if (shape) output.push(shape);
      else stats.droppedImages += 1;
    } else if (tag === 'sp') {
      const shape = readTextShape(node, transform, resources.theme);
      if (shape) output.push(shape);
    } else if (tag === 'grpSp') {
      const childPath = orderPath ? `${orderPath}/${index}` : `${index}`;
      await extractGroup(node, transform, resources, output, depth + 1, stats, childPath);
    } else if (tag === 'graphicFrame') {
      const shape = readGraphicFrame(node, transform, resources.theme, stats);
      if (shape) output.push(shape);
    }
  }
}

function slideRelIds(xml: string): string[] {
  const list = /<(?:\w+:)?sldIdLst\b[^>]*>([\s\S]*?)<\/(?:\w+:)?sldIdLst>/i.exec(xml);
  const source = list ? list[1] : xml;
  const ids: string[] = [];
  const tag = /<(?:\w+:)?sldId\b([^>]*)\/?>/gi;
  for (const match of source.matchAll(tag)) {
    const attributes = match[1] ?? '';
    const prefixed = /\b[\w.-]+:id\s*=\s*"([^"]+)"/i.exec(attributes);
    const plain = /\bid\s*=\s*"([^"]+)"/i.exec(attributes);
    const id = prefixed?.[1] ?? plain?.[1];
    if (id) ids.push(decodeXmlEntities(id));
  }
  return ids;
}

type RelationshipRecord = { id?: string; target?: string; type?: string };

async function readRelationshipRecords(
  zip: ZipLike,
  path: string,
  parser: XmlParser,
): Promise<RelationshipRecord[]> {
  const xml = await readZipText(zip, path);
  if (!xml) return [];
  let root: XmlRecord;
  try {
    root = asRecord(asRecord(parser.parse(xml)).Relationships);
  } catch {
    return [];
  }
  return asArray(root.Relationship).map((rel) => {
    const record = asRecord(rel);
    return {
      id: attrString(record['@_Id']),
      target: attrString(record['@_Target']),
      type: attrString(record['@_Type']),
    };
  });
}

async function readRelationships(
  zip: ZipLike,
  path: string,
  parser: XmlParser,
): Promise<Map<string, string>> {
  const relationships = new Map<string, string>();
  for (const rel of await readRelationshipRecords(zip, path, parser)) {
    if (rel.id && rel.target) relationships.set(rel.id, rel.target);
  }
  return relationships;
}

/**
 * Theme for schemeClr resolution: clrScheme from the theme part reached via
 * the (first) slide master's relationships, clrMap from that master, with
 * the conventional ppt/theme/theme1.xml / slideMaster1.xml paths and the
 * built-in SCHEME_COLORS as fallbacks. Per-layout/multiple-master themes
 * are not distinguished.
 */
async function loadThemeContext(
  zip: ZipLike,
  parser: XmlParser,
  presentationRelRecords: RelationshipRecord[],
): Promise<ThemeContext> {
  const scheme: Record<string, string> = { ...SCHEME_COLORS };
  let clrMap: Record<string, string> = {};

  const masterTarget = presentationRelRecords.find((rel) => rel.type?.includes('slideMaster'))?.target;
  const masterPath = masterTarget
    ? resolveZipPath('ppt', masterTarget)
    : 'ppt/slideMasters/slideMaster1.xml';
  const masterXml = await readZipText(zip, masterPath);
  if (masterXml) {
    try {
      clrMap = parseClrMap(parser.parse(masterXml));
    } catch {
      clrMap = {};
    }
  }

  const masterRels = masterXml
    ? await readRelationshipRecords(zip, relsPathFor(masterPath), parser)
    : [];
  const themeTarget = masterRels.find((rel) => rel.type?.includes('/theme'))?.target;
  const themePath = themeTarget
    ? resolveZipPath(dirname(masterPath), themeTarget)
    : 'ppt/theme/theme1.xml';
  const themeXml = await readZipText(zip, themePath);
  if (themeXml) {
    try {
      Object.assign(scheme, parseThemeScheme(parser.parse(themeXml)));
    } catch {
      // Keep the built-in defaults.
    }
  }
  return { scheme, clrMap };
}

/**
 * Reads a .pptx/.pptm deck in the browser: slide size, background (theme
 * colors resolved via the slide master's clrMap), text runs, pictures,
 * simple groups and tables (a:tbl graphicFrames), in document order.
 * Charts, SmartArt and other graphicFrames are counted into `warnings`
 * rather than drawn; effects/animations are not expanded.
 */
export async function readPptx(file: File): Promise<PptxDeck> {
  if (!file || file.size === 0) {
    throw new PdfError('That file is empty. Choose a PowerPoint presentation with at least one slide.', 'empty');
  }
  if (file.size > MAX_OFFICE_BYTES) {
    throw new PdfError(
      'This presentation is larger than the 100 MB limit. Split it into smaller decks and try again.',
      'too-large',
    );
  }
  if (/\.ppt$/i.test(file.name)) {
    throw new PdfError(
      'This is an older PowerPoint format. Save the presentation as .pptx in PowerPoint, then try again.',
      'unsupported',
    );
  }

  let data: Uint8Array;
  try {
    data = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new PdfError('This presentation could not be read from your device.', 'invalid');
  }
  assertZipSignature(data, 'PowerPoint presentation');

  let zip: ZipLike;
  try {
    const { default: JSZip } = await import('jszip');
    zip = (await JSZip.loadAsync(data)) as unknown as ZipLike;
  } catch {
    throw new PdfError(
      'That file is not a valid PowerPoint presentation. It may be damaged or renamed from another format.',
      'invalid',
    );
  }

  const presentationXml = await readZipText(zip, 'ppt/presentation.xml');
  if (!presentationXml) {
    throw new PdfError(
      'This presentation does not contain a readable presentation part. It may be damaged.',
      'invalid',
    );
  }

  const { XMLParser } = await import('fast-xml-parser');
  const parser = new XMLParser({
    removeNSPrefix: true,
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    processEntities: false,
    allowBooleanAttributes: true,
    parseTagValue: false,
    trimValues: false,
  });
  // Second pass used only to recover sibling order (z-order), which the
  // grouped parse above loses.
  const orderedParser = new XMLParser({
    removeNSPrefix: true,
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    processEntities: false,
    allowBooleanAttributes: true,
    parseTagValue: false,
    trimValues: false,
    preserveOrder: true,
  });

  const presentation = asRecord(asRecord(parser.parse(presentationXml)).presentation);
  const size = asRecord(presentation.sldSz);
  let width = attrNumber(size['@_cx']) ?? DEFAULT_SLIDE_WIDTH;
  let height = attrNumber(size['@_cy']) ?? DEFAULT_SLIDE_HEIGHT;
  if (width <= 0 || width > 100_000_000) width = DEFAULT_SLIDE_WIDTH;
  if (height <= 0 || height > 100_000_000) height = DEFAULT_SLIDE_HEIGHT;

  const presentationRelRecords = await readRelationshipRecords(
    zip,
    'ppt/_rels/presentation.xml.rels',
    parser,
  );
  const relationships = new Map<string, string>();
  for (const rel of presentationRelRecords) {
    if (rel.id && rel.target) relationships.set(rel.id, rel.target);
  }
  const theme = await loadThemeContext(zip, parser, presentationRelRecords);
  const declaredIds = slideRelIds(presentationXml);
  let targets = declaredIds
    .map((id) => relationships.get(id))
    .filter((target): target is string => Boolean(target));

  if (targets.length === 0) {
    targets = [...relationships.entries()]
      .filter(([, target]) => /(^|\/)slides\/slide\d+\.xml$/i.test(target))
      .map(([, target]) => target);
  }

  const seen = new Set<string>();
  const allSlidePaths = targets
    .map((target) => resolveZipPath('ppt', target))
    .filter((path) => {
      if (seen.has(path)) return false;
      seen.add(path);
      return true;
    });
  const slidePaths = allSlidePaths.slice(0, MAX_SLIDES);
  const stats: PptxReadStats = {
    droppedSlides: Math.max(0, allSlidePaths.length - slidePaths.length),
    droppedShapes: 0,
    droppedImages: 0,
    unsupportedGraphics: 0,
  };

  const slides: PptxSlide[] = [];
  for (const slidePath of slidePaths) {
    const slideXml = await readZipText(zip, slidePath);
    if (!slideXml) continue;
    const slide = asRecord(asRecord(parser.parse(slideXml)).sld);
    const common = asRecord(slide.cSld);
    const background = readBackground(common.bg, theme);
    const slideRelationships = await readRelationships(zip, relsPathFor(slidePath), parser);
    let orderedSequences: Map<string, ShapeOrderEntry[]> | undefined;
    try {
      orderedSequences = buildOrderedSequences(orderedParser.parse(slideXml));
    } catch {
      orderedSequences = undefined;
    }
    const shapes: PptxShape[] = [];
    await extractShapes(
      common.spTree,
      IDENTITY,
      { zip, relationships: slideRelationships, slidePath, theme, orderedSequences },
      shapes,
      0,
      stats,
    );
    slides.push({
      width,
      height,
      ...(background ? { background } : {}),
      shapes,
    });
  }

  if (slides.length === 0) {
    throw new PdfError('This presentation has no slides to convert.', 'empty');
  }

  const warnings: string[] = [];
  if (stats.droppedSlides > 0) {
    warnings.push(
      `${stats.droppedSlides} ${stats.droppedSlides === 1 ? 'slide was' : 'slides were'} omitted because only the first ${MAX_SLIDES} slides are read.`,
    );
  }
  if (stats.droppedShapes > 0) {
    warnings.push(
      `${stats.droppedShapes} ${stats.droppedShapes === 1 ? 'shape was' : 'shapes were'} omitted because of the per-slide shape limit (${MAX_SHAPES_PER_SLIDE}).`,
    );
  }
  if (stats.droppedImages > 0) {
    warnings.push(
      `${stats.droppedImages} ${stats.droppedImages === 1 ? 'image was' : 'images were'} omitted because the picture was missing, in an unsupported format, or larger than the size limit.`,
    );
  }
  if (stats.unsupportedGraphics > 0) {
    warnings.push(
      `${stats.unsupportedGraphics} unsupported ${stats.unsupportedGraphics === 1 ? 'graphic was' : 'graphics were'} omitted (charts, SmartArt, and other embedded objects are not drawn).`,
    );
  }

  return { slides, warnings };
}
