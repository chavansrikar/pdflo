import { XMLParser } from 'fast-xml-parser';
import JSZip from 'jszip';
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { docxToPdf, parseDocxXml } from '@/lib/pdf/docx';

/**
 * `src/lib/pdf/docx.ts` uses the browser's DOMParser. Node has none, so
 * install a minimal DOMParser backed by fast-xml-parser (already a project
 * dependency) that implements just the traversal surface docx.ts uses.
 * The fixtures below are hand-rolled and well-formed, which is all this
 * shim needs to handle.
 */
type FakeNode = FakeElement | { nodeType: 3; textContent: string };

class FakeElement {
  readonly nodeType = 1;
  readonly nodeName: string;
  readonly localName: string;
  private readonly attrs: Record<string, string>;
  private readonly childList: FakeNode[];

  constructor(tagName: string, attrs: Record<string, string>, childList: FakeNode[]) {
    this.nodeName = tagName;
    this.localName = tagName.split(':').pop() ?? tagName;
    this.attrs = attrs;
    this.childList = childList;
  }

  get childNodes(): FakeNode[] {
    return this.childList;
  }

  get children(): FakeElement[] {
    return this.childList.filter((node) => node instanceof FakeElement);
  }

  get textContent(): string {
    return this.childList.map((node) => node.textContent).join('');
  }

  getAttribute(name: string): string | null {
    return name in this.attrs ? this.attrs[name]! : null;
  }

  getAttributeNS(_ns: string, name: string): string | null {
    for (const key of Object.keys(this.attrs)) {
      if ((key.split(':').pop() ?? key) === name) return this.attrs[key]!;
    }
    return null;
  }

  getElementsByTagName(tag: string): FakeElement[] {
    const found: FakeElement[] = [];
    const walk = (element: FakeElement): void => {
      for (const child of element.childList) {
        if (child instanceof FakeElement) {
          if (tag === '*' || child.nodeName === tag || child.localName === tag) found.push(child);
          walk(child);
        }
      }
    };
    walk(this);
    return found;
  }
}

type PreserveOrderNode = Record<string, unknown>;

function buildFakeNodes(items: PreserveOrderNode[]): FakeNode[] {
  const nodes: FakeNode[] = [];
  for (const item of items) {
    if ('#text' in item) {
      nodes.push({ nodeType: 3, textContent: String(item['#text'] ?? '') });
      continue;
    }
    const tag = Object.keys(item).find((key) => key !== ':@');
    if (!tag || tag.startsWith('?') || tag.startsWith('!')) continue;
    const rawAttrs = (item[':@'] ?? {}) as Record<string, unknown>;
    const attrs: Record<string, string> = {};
    for (const [key, value] of Object.entries(rawAttrs)) {
      attrs[key.replace(/^@_/, '')] = String(value);
    }
    const rawChildren = item[tag];
    const children = Array.isArray(rawChildren) ? buildFakeNodes(rawChildren as PreserveOrderNode[]) : [];
    nodes.push(new FakeElement(tag, attrs, children));
  }
  return nodes;
}

class FakeDocument {
  readonly documentElement: FakeElement;

  constructor(root: FakeElement) {
    this.documentElement = root;
  }

  getElementsByTagName(tag: string): FakeElement[] {
    const found: FakeElement[] = [];
    const root = this.documentElement;
    if (root.nodeName === tag || root.localName === tag || tag === '*') found.push(root);
    return found.concat(root.getElementsByTagName(tag));
  }
}

class FakeDOMParser {
  parseFromString(xml: string): FakeDocument {
    try {
      const parser = new XMLParser({
        preserveOrder: true,
        ignoreAttributes: false,
        parseTagValue: false,
        parseAttributeValue: false,
        trimValues: false,
      });
      const nodes = buildFakeNodes(parser.parse(xml) as PreserveOrderNode[]);
      const root = nodes.find((node): node is FakeElement => node instanceof FakeElement);
      if (!root) throw new Error('no root element');
      return new FakeDocument(root);
    } catch {
      return new FakeDocument(new FakeElement('parsererror', {}, []));
    }
  }
}

(globalThis as Record<string, unknown>).DOMParser = FakeDOMParser;

// ---------------------------------------------------------------------------
// Hand-rolled minimal .docx fixtures (same idea as pptx/excel fidelity tests)
// ---------------------------------------------------------------------------

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function run(text: string, rPrInner = ''): string {
  return `<w:r>${rPrInner ? `<w:rPr>${rPrInner}</w:rPr>` : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
}

function para(inner: string, pPrInner = ''): string {
  return `<w:p>${pPrInner ? `<w:pPr>${pPrInner}</w:pPr>` : ''}${inner}</w:p>`;
}

function textPara(text: string): string {
  return para(run(text));
}

function listPara(numId: number, ilvl: number, text: string): string {
  return para(
    run(text),
    `<w:numPr><w:ilvl w:val="${ilvl}"/><w:numId w:val="${numId}"/></w:numPr>`,
  );
}

function headingPara(styleId: string, text: string): string {
  return para(run(text), `<w:pStyle w:val="${styleId}"/>`);
}

const NUMBERING_XML =
  `${XML_HEADER}<w:numbering xmlns:w="${W_NS}">` +
  '<w:abstractNum w:abstractNumId="0">' +
  '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl>' +
  '<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%2)"/></w:lvl>' +
  '</w:abstractNum>' +
  '<w:abstractNum w:abstractNumId="1">' +
  '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2022"/></w:lvl>' +
  '<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u00B7"/></w:lvl>' +
  '</w:abstractNum>' +
  '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>' +
  '<w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>' +
  // A second num instance over the same abstractNum: counters restart.
  '<w:num w:numId="3"><w:abstractNumId w:val="0"/></w:num>' +
  // A num instance whose level-0 start is overridden to 5.
  '<w:num w:numId="4"><w:abstractNumId w:val="0"/>' +
  '<w:lvlOverride w:ilvl="0"><w:startOverride w:val="5"/></w:lvlOverride></w:num>' +
  '</w:numbering>';

const STYLES_XML =
  `${XML_HEADER}<w:styles xmlns:w="${W_NS}">` +
  '<w:style w:type="paragraph" w:styleId="Heading1">' +
  '<w:name w:val="heading 1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr>' +
  '<w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Heading3">' +
  '<w:name w:val="heading 3"/><w:pPr><w:outlineLvl w:val="2"/></w:pPr>' +
  '<w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>' +
  // No "heading" pattern in id or name: the level comes from outlineLvl alone.
  '<w:style w:type="paragraph" w:styleId="CustomHead">' +
  '<w:name w:val="Custom Heading"/><w:pPr><w:outlineLvl w:val="2"/></w:pPr></w:style>' +
  // A list paragraph style carrying its own numPr (no direct numPr in the body).
  '<w:style w:type="paragraph" w:styleId="ListDecimal">' +
  '<w:name w:val="List Decimal"/><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr></w:style>' +
  '</w:styles>';

async function makeDocx(bodyInner: string): Promise<{ data: ArrayBuffer; documentXml: string }> {
  const documentXml =
    `${XML_HEADER}<w:document xmlns:w="${W_NS}"><w:body>${bodyInner}</w:body></w:document>`;
  const zip = new JSZip();
  zip.file('word/document.xml', documentXml);
  zip.file('word/numbering.xml', NUMBERING_XML);
  zip.file('word/styles.xml', STYLES_XML);
  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return { data: data as ArrayBuffer, documentXml };
}

function parseFixture(documentXml: string) {
  return parseDocxXml(documentXml, undefined, {
    numberingXml: NUMBERING_XML,
    stylesXml: STYLES_XML,
  });
}

type PdfTextItem = { str: string; transform: number[] };

async function openPdf(bytes: Uint8Array) {
  const pdfjs = await import('pdfjs-dist');
  // No workerSrc under Node: pdf.js falls back to a fake worker, enough for text/operators.
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  return { pdfjs, doc };
}

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const { doc } = await openPdf(bytes);
  let text = '';
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    text += content.items.map((item) => ('str' in item ? item.str : '')).join(' ') + '\n';
  }
  return text;
}

async function extractPdfTextItems(bytes: Uint8Array): Promise<PdfTextItem[]> {
  const { doc } = await openPdf(bytes);
  const items: PdfTextItem[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    for (const item of content.items) {
      if ('str' in item) {
        items.push({ str: item.str, transform: item.transform as number[] });
      }
    }
  }
  return items;
}

/** BaseFont names of every font dictionary in the PDF (object streams included). */
async function pdfFontBaseNames(bytes: Uint8Array): Promise<string[]> {
  const pdf = await PDFDocument.load(bytes);
  const names: string[] = [];
  for (const [, object] of pdf.context.enumerateIndirectObjects()) {
    if (object instanceof PDFDict) {
      const baseFont = object.get(PDFName.of('BaseFont'));
      if (baseFont) names.push(baseFont.toString().replace(/^\//, ''));
    }
  }
  return names;
}

async function extractPdfFillColors(bytes: Uint8Array): Promise<Array<[number, number, number]>> {
  const { pdfjs, doc } = await openPdf(bytes);
  const page = await doc.getPage(1);
  const operators = await page.getOperatorList();
  const fillOp = (pdfjs.OPS as Record<string, number>)['setFillRGBColor'];
  const colors: Array<[number, number, number]> = [];
  operators.fnArray.forEach((fn, index) => {
    if (fn !== fillOp) return;
    const args = operators.argsArray[index] as unknown[];
    if (typeof args[0] === 'string' && /^#[0-9a-f]{6}$/i.test(args[0])) {
      const int = Number.parseInt(args[0].slice(1), 16);
      colors.push([((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255]);
    } else if (args.length >= 3 && args.every((arg) => typeof arg === 'number')) {
      colors.push([args[0] as number, args[1] as number, args[2] as number]);
    }
  });
  return colors;
}

const CONVERT_OPTIONS = { pageSize: 'a4', margin: 48, fontSize: 11 } as const;

/** pdf.js folds the font size into the text matrix; recover its magnitude. */
function itemScale(item: PdfTextItem): number {
  const [a, b, , d] = item.transform;
  return Math.hypot(a ?? 0, b ?? 0) || Math.abs(d ?? 0);
}

describe('docx lists, headings and run formatting', () => {
  it('numbers list items per numId+level, formats sub-levels with lowerLetter, and restarts on a new num instance', async () => {
    const body =
      textPara('Intro') +
      listPara(1, 0, 'One') +
      listPara(1, 0, 'Two') +
      listPara(1, 1, 'SubAlpha') +
      listPara(1, 1, 'SubBeta') +
      listPara(1, 0, 'Three') +
      textPara('Middle') +
      listPara(3, 0, 'AgainOne');
    const { data, documentXml } = await makeDocx(body);

    const { blocks } = parseFixture(documentXml);
    expect(blocks.map((block) => block.text)).toEqual([
      'Intro',
      '1. One',
      '2. Two',
      'a) SubAlpha',
      'b) SubBeta',
      '3. Three',
      'Middle',
      '1. AgainOne',
    ]);
    expect(blocks[3]?.indentLevel).toBe(1);
    expect(blocks[1]?.listMarker).toBe('1. ');

    const bytes = await docxToPdf(data, CONVERT_OPTIONS);
    const text = await extractPdfText(bytes);
    const positions = ['One', 'Two', 'SubAlpha', 'SubBeta', 'Three', 'AgainOne'].map((word) =>
      text.indexOf(word),
    );
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((x, y) => x - y)).toEqual(positions);
    expect(text).toContain('1.');
    expect(text).toContain('2.');
    expect(text).toContain('3.');
    expect(text).toContain('a)');
  });

  it('honours a lvlOverride startOverride for a num instance', async () => {
    const body = listPara(4, 0, 'Five') + listPara(4, 0, 'Six');
    const { data, documentXml } = await makeDocx(body);

    const { blocks } = parseFixture(documentXml);
    expect(blocks.map((block) => block.text)).toEqual(['5. Five', '6. Six']);

    const bytes = await docxToPdf(data, CONVERT_OPTIONS);
    const text = await extractPdfText(bytes);
    expect(text).toContain('5.');
    expect(text).toContain('Six');
  });

  it('renders bullet items with a bullet marker', async () => {
    const body = listPara(2, 0, 'BulletAlpha') + listPara(2, 0, 'BulletBeta');
    const { data, documentXml } = await makeDocx(body);

    const { blocks } = parseFixture(documentXml);
    expect(blocks.map((block) => block.text)).toEqual(['\u2022 BulletAlpha', '\u2022 BulletBeta']);

    const bytes = await docxToPdf(data, CONVERT_OPTIONS);
    const text = await extractPdfText(bytes);
    expect(text).toContain('BulletAlpha');
    expect(text).toContain('BulletBeta');
    expect(text).toContain('\u2022');
  });

  it('applies a list numPr carried by the paragraph style when the paragraph has none', async () => {
    const body =
      para(run('StyledOne'), '<w:pStyle w:val="ListDecimal"/>') +
      para(run('StyledTwo'), '<w:pStyle w:val="ListDecimal"/>');
    const { data, documentXml } = await makeDocx(body);

    const { blocks } = parseFixture(documentXml);
    expect(blocks.map((block) => block.text)).toEqual(['1. StyledOne', '2. StyledTwo']);

    const bytes = await docxToPdf(data, CONVERT_OPTIONS);
    expect(await extractPdfText(bytes)).toContain('StyledOne');
  });

  it('maps Heading3-6 and outlineLvl-only styles to heading blocks, with H3 drawn larger than body text', async () => {
    const body =
      headingPara('Heading3', 'SectionThree') +
      headingPara('Heading6', 'SectionSix') +
      headingPara('CustomHead', 'CustomThree') +
      textPara('BodyWord');
    const { data, documentXml } = await makeDocx(body);

    const { blocks } = parseFixture(documentXml);
    expect(blocks.map((block) => block.style)).toEqual([
      'heading3',
      'heading6',
      'heading3',
      'body',
    ]);

    const bytes = await docxToPdf(data, CONVERT_OPTIONS);
    const text = await extractPdfText(bytes);
    expect(text).toContain('SectionThree');
    expect(text).toContain('SectionSix');
    expect(text).toContain('CustomThree');

    const items = await extractPdfTextItems(bytes);
    const scaleOf = (needle: string): number => {
      const item = items.find((candidate) => candidate.str.includes(needle));
      if (!item) throw new Error(`no text item containing ${needle}`);
      return itemScale(item);
    };
    expect(scaleOf('SectionThree')).toBeGreaterThan(scaleOf('BodyWord'));
  });

  it('uses the bold/oblique standard fonts for bold/italic runs and honours run color and size', async () => {
    const body = para(
      run('Plain ') +
        run('BoldWord', '<w:b/>') +
        run(' ItalicWord', '<w:i/>') +
        run(' RedBig', '<w:color w:val="FF0000"/><w:sz w:val="28"/>') +
        run(' BoldItalic', '<w:b/><w:i/>'),
    );
    const { data, documentXml } = await makeDocx(body);

    const { blocks } = parseFixture(documentXml);
    const runs = blocks[0]?.runs ?? [];
    expect(runs.map((token) => token.text.trim())).toEqual([
      'Plain',
      'BoldWord',
      'ItalicWord',
      'RedBig',
      'BoldItalic',
    ]);
    expect(runs[1]?.bold).toBe(true);
    expect(runs[2]?.italic).toBe(true);
    expect(runs[3]?.color).toEqual([1, 0, 0]);
    expect(runs[3]?.size).toBe(14); // w:sz 28 half-points -> 14pt
    expect(runs[4]?.bold).toBe(true);
    expect(runs[4]?.italic).toBe(true);

    const bytes = await docxToPdf(data, CONVERT_OPTIONS);
    const text = await extractPdfText(bytes);
    for (const word of ['Plain', 'BoldWord', 'ItalicWord', 'RedBig', 'BoldItalic']) {
      expect(text).toContain(word);
    }

    // pdf-lib packs the standard-font dictionaries into an object stream, so
    // read their BaseFont names through pdf-lib rather than raw bytes.
    const fontNames = await pdfFontBaseNames(bytes);
    expect(fontNames).toContain('Helvetica-Bold');
    expect(fontNames).toContain('Helvetica-Oblique');
    expect(fontNames).toContain('Helvetica-BoldOblique');

    const fills = await extractPdfFillColors(bytes);
    const closeToRed = fills.some(
      (color) => Math.abs(color[0] - 1) < 0.02 && color[1] < 0.02 && color[2] < 0.02,
    );
    expect(closeToRed).toBe(true);

    const items = await extractPdfTextItems(bytes);
    const scaleOf = (needle: string): number => {
      const item = items.find((candidate) => candidate.str.includes(needle));
      if (!item) throw new Error(`no text item containing ${needle}`);
      return itemScale(item);
    };
    expect(scaleOf('RedBig')).toBeGreaterThan(scaleOf('Plain'));
  });
});
