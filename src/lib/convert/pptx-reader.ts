import { clamp } from '@/lib/format';
import { PdfError } from '@/lib/pdf/errors';

export type PptxTextRun = { text: string; fontSize?: number; bold?: boolean; italic?: boolean; color?: string };
export type PptxShape =
  | { kind: 'text'; x: number; y: number; width: number; height: number; runs: PptxTextRun[]; align?: 'left' | 'center' | 'right' }
  | { kind: 'image'; x: number; y: number; width: number; height: number; data: Uint8Array; mime: 'image/png' | 'image/jpeg' };
export type PptxSlide = { width: number; height: number; background?: string; shapes: PptxShape[]; notes?: string };
export type PptxDeck = {
  slides: PptxSlide[];
  /** Human-readable truncation notes (slides/shapes/images dropped at caps). */
  warnings: string[];
};

type PptxReadStats = { droppedSlides: number; droppedShapes: number; droppedImages: number };

const MAX_OFFICE_BYTES = 100 * 1024 * 1024;
const MAX_SLIDES = 100;
const MAX_SHAPES_PER_SLIDE = 500;
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_GROUP_DEPTH = 8;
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

function readSolidFill(fill: unknown): string | undefined {
  const record = asRecord(fill);
  const direct = normalizeColor(asRecord(record.srgbClr)['@_val']);
  if (direct) return direct;
  const scheme = attrString(asRecord(record.schemeClr)['@_val']);
  return scheme ? SCHEME_COLORS[scheme] : undefined;
}

function readBackground(background: unknown): string | undefined {
  const record = asRecord(background);
  return readSolidFill(asRecord(record.bgPr).solidFill);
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

function readRun(node: unknown): PptxTextRun | null {
  const run = asRecord(node);
  const text = decodeXmlEntities(textOf(run.t));
  if (!text) return null;
  const properties = asRecord(run.rPr);
  const sizeRaw = attrNumber(properties['@_sz']);
  const fontSize = sizeRaw !== undefined ? clamp(sizeRaw / 100, 1, 400) : undefined;
  const bold = attrBool(properties['@_b']);
  const italic = attrBool(properties['@_i']);
  const color = readSolidFill(properties.solidFill);
  return {
    text,
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(bold !== undefined ? { bold } : {}),
    ...(italic !== undefined ? { italic } : {}),
    ...(color ? { color } : {}),
  };
}

function readTextBody(txBody: unknown): {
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
      const run = readRun(runNode);
      if (run) paragraphRuns.push(run);
    }
    for (const fieldNode of asArray(paragraph.fld)) {
      const run = readRun(fieldNode);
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

type SlideResources = { zip: ZipLike; relationships: Map<string, string>; slidePath: string };

function readTextShape(node: unknown, transform: GroupTransform): PptxShape | null {
  const shape = asRecord(node);
  const frame = readFrame(asRecord(shape.spPr).xfrm);
  if (!frame) return null;
  const { runs, align } = readTextBody(shape.txBody);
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

  await extractShapes(group, childTransform, resources, output, depth + 1, stats);
}

async function extractShapes(
  spTree: unknown,
  transform: GroupTransform,
  resources: SlideResources,
  output: PptxShape[],
  depth: number,
  stats: PptxReadStats,
): Promise<void> {
  if (depth > MAX_GROUP_DEPTH) {
    // Everything under an over-deep group is dropped; count its top-level
    // shapes so the cap is visible in the warnings.
    const tree = asRecord(spTree);
    stats.droppedShapes +=
      asArray(tree.pic).length + asArray(tree.sp).length + asArray(tree.grpSp).length;
    return;
  }
  const tree = asRecord(spTree);
  const atCap = () => output.length >= MAX_SHAPES_PER_SLIDE;

  // Pictures first so text boxes end up on top, which matches most decks.
  const pictureNodes = asArray(tree.pic);
  for (let index = 0; index < pictureNodes.length; index += 1) {
    if (atCap()) {
      stats.droppedShapes += pictureNodes.length - index;
      break;
    }
    const shape = await readPictureShape(pictureNodes[index], transform, resources);
    if (shape) output.push(shape);
    else stats.droppedImages += 1;
  }

  const shapeNodes = asArray(tree.sp);
  for (let index = 0; index < shapeNodes.length; index += 1) {
    if (atCap()) {
      stats.droppedShapes += shapeNodes.length - index;
      break;
    }
    const shape = readTextShape(shapeNodes[index], transform);
    if (shape) output.push(shape);
  }

  const groupNodes = asArray(tree.grpSp);
  for (let index = 0; index < groupNodes.length; index += 1) {
    if (atCap()) {
      stats.droppedShapes += groupNodes.length - index;
      break;
    }
    await extractGroup(groupNodes[index], transform, resources, output, depth + 1, stats);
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

async function readRelationships(
  zip: ZipLike,
  path: string,
  parser: XmlParser,
): Promise<Map<string, string>> {
  const xml = await readZipText(zip, path);
  const relationships = new Map<string, string>();
  if (!xml) return relationships;
  const root = asRecord(asRecord(parser.parse(xml)).Relationships);
  for (const rel of asArray(root.Relationship)) {
    const record = asRecord(rel);
    const id = attrString(record['@_Id']);
    const target = attrString(record['@_Target']);
    if (id && target) relationships.set(id, target);
  }
  return relationships;
}

/**
 * Reads a .pptx/.pptm deck in the browser: slide size, background, text runs,
 * pictures and simple groups. Charts, SmartArt, effects and theme inheritance
 * are intentionally not expanded.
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

  const presentation = asRecord(asRecord(parser.parse(presentationXml)).presentation);
  const size = asRecord(presentation.sldSz);
  let width = attrNumber(size['@_cx']) ?? DEFAULT_SLIDE_WIDTH;
  let height = attrNumber(size['@_cy']) ?? DEFAULT_SLIDE_HEIGHT;
  if (width <= 0 || width > 100_000_000) width = DEFAULT_SLIDE_WIDTH;
  if (height <= 0 || height > 100_000_000) height = DEFAULT_SLIDE_HEIGHT;

  const relationships = await readRelationships(zip, 'ppt/_rels/presentation.xml.rels', parser);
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
  };

  const slides: PptxSlide[] = [];
  for (const slidePath of slidePaths) {
    const slideXml = await readZipText(zip, slidePath);
    if (!slideXml) continue;
    const slide = asRecord(asRecord(parser.parse(slideXml)).sld);
    const common = asRecord(slide.cSld);
    const background = readBackground(common.bg);
    const slideRelationships = await readRelationships(zip, relsPathFor(slidePath), parser);
    const shapes: PptxShape[] = [];
    await extractShapes(
      common.spTree,
      IDENTITY,
      { zip, relationships: slideRelationships, slidePath },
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

  return { slides, warnings };
}
