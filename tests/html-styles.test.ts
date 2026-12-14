import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFStream,
  decodePDFRawStream,
  type PDFRawStream,
} from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { htmlToPdf } from '@/lib/convert/html-layout';

/**
 * `html-layout` uses the browser's global `DOMParser`, which does not exist
 * under Node (and this repo has no jsdom/linkedom dependency). Install a
 * minimal parser implementing only the DOM surface the layout walk uses:
 * childNodes/children, tagName, getAttribute/hasAttribute, textContent,
 * parentElement, appendChild, createElement, and tag querySelectorAll.
 * The snippets below are well-formed, so no error recovery is needed.
 */

type MockNode = MockText | MockElement;

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);
const RAW_TEXT_TAGS = new Set(['script', 'style', 'title', 'textarea']);

class MockText {
  readonly nodeType = 3;
  parentElement: MockElement | null = null;
  childNodes: MockNode[] = [];

  constructor(public nodeValue: string) {}

  get textContent(): string {
    return this.nodeValue;
  }
}

class MockElement {
  readonly nodeType = 1;
  readonly tagName: string;
  readonly nodeName: string;
  parentElement: MockElement | null = null;
  childNodes: MockNode[] = [];
  private readonly attributes = new Map<string, string>();

  constructor(tag: string, attrs?: Record<string, string>) {
    this.tagName = tag.toUpperCase();
    this.nodeName = this.tagName;
    if (attrs) {
      for (const [name, value] of Object.entries(attrs)) {
        this.attributes.set(name.toLowerCase(), value);
      }
    }
  }

  get children(): MockElement[] {
    return this.childNodes.filter((node): node is MockElement => node.nodeType === 1);
  }

  get textContent(): string {
    return this.childNodes.map((node) => node.textContent).join('');
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name.toLowerCase()) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name.toLowerCase());
  }

  appendChild<T extends MockNode>(child: T): T {
    const oldParent = child.parentElement;
    if (oldParent) {
      const index = oldParent.childNodes.indexOf(child);
      if (index >= 0) oldParent.childNodes.splice(index, 1);
    }
    child.parentElement = this;
    this.childNodes.push(child);
    return child;
  }

  querySelectorAll(selector: string): MockElement[] {
    const wanted = selector.trim().toLowerCase();
    const out: MockElement[] = [];
    const visit = (element: MockElement) => {
      for (const child of element.childNodes) {
        if (child.nodeType !== 1) continue;
        if (wanted === '*' || child.tagName.toLowerCase() === wanted) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

class MockDocument {
  readonly nodeType = 9;
  childNodes: MockNode[] = [];
  documentElement!: MockElement;
  body!: MockElement;

  createElement(tag: string): MockElement {
    return new MockElement(tag);
  }

  appendChild(child: MockNode): MockNode {
    this.childNodes.push(child);
    return child;
  }

  querySelectorAll(selector: string): MockElement[] {
    return this.documentElement ? this.documentElement.querySelectorAll(selector) : [];
  }
}

function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/g,
    (whole: string, entity: string) => {
      switch (entity) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
          return "'";
        case 'nbsp':
          return '\u00a0';
        default: {
          const code = entity.startsWith('#x')
            ? Number.parseInt(entity.slice(2), 16)
            : Number.parseInt(entity.slice(1), 10);
          return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
        }
      }
    },
  );
}

function parseAttributes(text: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    attrs[match[1]!.toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attrs;
}

function parseHtml(html: string): MockDocument {
  const root = new MockElement('div');
  const stack: MockElement[] = [root];
  let i = 0;

  const appendText = (raw: string) => {
    if (!raw) return;
    const text = decodeEntities(raw);
    if (text) stack[stack.length - 1]!.appendChild(new MockText(text));
  };

  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) {
      appendText(html.slice(i));
      break;
    }
    if (lt > i) appendText(html.slice(i, lt));

    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith('<!', lt) || html.startsWith('<?', lt)) {
      const end = html.indexOf('>', lt + 2);
      i = end < 0 ? html.length : end + 1;
      continue;
    }

    const gt = html.indexOf('>', lt + 1);
    if (gt < 0) {
      appendText(html.slice(lt));
      break;
    }
    const inside = html.slice(lt + 1, gt);
    const closing = /^\s*\//.test(inside);
    const tagMatch = /^\s*\/?\s*([a-zA-Z][\w-]*)/.exec(inside);
    if (!tagMatch) {
      i = gt + 1;
      continue;
    }
    const tag = tagMatch[1]!.toLowerCase();

    if (closing) {
      for (let depth = stack.length - 1; depth >= 1; depth -= 1) {
        if (stack[depth]!.tagName.toLowerCase() === tag) {
          stack.length = depth;
          break;
        }
      }
      i = gt + 1;
      continue;
    }

    const selfClosing = /\/\s*$/.test(inside) || VOID_TAGS.has(tag);
    const element = new MockElement(tag, parseAttributes(inside.slice(tagMatch[0].length)));
    stack[stack.length - 1]!.appendChild(element);
    i = gt + 1;

    if (RAW_TEXT_TAGS.has(tag) && !selfClosing) {
      const rest = html.slice(i);
      const close = new RegExp(`</${tag}\\s*>`, 'i').exec(rest);
      const raw = close ? rest.slice(0, close.index) : rest;
      if (raw) element.appendChild(new MockText(raw));
      i = close ? i + close.index + close[0].length : html.length;
      continue;
    }
    if (!selfClosing) stack.push(element);
  }

  const doc = new MockDocument();
  let htmlElement =
    root.children.find((child) => child.tagName === 'HTML') ?? null;
  if (!htmlElement) {
    htmlElement = new MockElement('html');
    const head = new MockElement('head');
    const body = new MockElement('body');
    htmlElement.appendChild(head);
    htmlElement.appendChild(body);
    doc.documentElement = htmlElement;
    doc.body = body;
    for (const child of [...root.childNodes]) body.appendChild(child);
  } else {
    let head = htmlElement.children.find((child) => child.tagName === 'HEAD') ?? null;
    let body = htmlElement.children.find((child) => child.tagName === 'BODY') ?? null;
    if (!head) {
      head = new MockElement('head');
      head.parentElement = htmlElement;
      htmlElement.childNodes.unshift(head);
    }
    if (!body) {
      body = new MockElement('body');
      htmlElement.appendChild(body);
    }
    for (const child of [...htmlElement.childNodes]) {
      if (child !== head && child !== body) body.appendChild(child);
    }
    doc.documentElement = htmlElement;
    doc.body = body;
  }
  doc.appendChild(doc.documentElement);
  return doc;
}

class MockDOMParser {
  parseFromString(html: string): MockDocument {
    return parseHtml(html);
  }
}

vi.stubGlobal('DOMParser', MockDOMParser);

/* -------------------------------------------------------------------------- */
/* PDF inspection helpers                                                      */
/* -------------------------------------------------------------------------- */

type PdfTextItem = {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName: string;
};

async function extractItems(bytes: Uint8Array): Promise<PdfTextItem[]> {
  const pdfjs = await import('pdfjs-dist');
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
    verbosity: 0,
  });
  const doc = await loadingTask.promise;
  try {
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    return (content.items as unknown as PdfTextItem[]).filter(
      (item) => typeof item?.str === 'string',
    );
  } finally {
    await loadingTask.destroy();
  }
}

async function contentStreamText(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes);
  const parts: string[] = [];
  for (const page of doc.getPages()) {
    const contents = page.node.Contents();
    if (!contents) continue;
    const resolved = doc.context.lookup(contents);
    const streams =
      resolved instanceof PDFArray
        ? resolved.asArray().map((entry) => doc.context.lookup(entry))
        : [resolved];
    for (const stream of streams) {
      if (!(stream instanceof PDFStream)) continue;
      try {
        parts.push(
          new TextDecoder('latin1').decode(
            decodePDFRawStream(stream as PDFRawStream).decode(),
          ),
        );
      } catch {
        parts.push(new TextDecoder('latin1').decode(stream.getContents()));
      }
    }
  }
  return parts.join('\n');
}

async function embeddedFontNames(bytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(bytes);
  const fonts = new Set<string>();
  const addBaseFont = (dict: PDFDict) => {
    const name = dict.get(PDFName.of('BaseFont'));
    if (name instanceof PDFName) fonts.add(name.decodeText());
  };
  for (const page of doc.getPages()) {
    const resources = page.node.lookupMaybe(PDFName.of('Resources'), PDFDict);
    const fontDict = resources?.lookupMaybe(PDFName.of('Font'), PDFDict);
    if (!fontDict) continue;
    for (const value of fontDict.values()) {
      const font = doc.context.lookup(value);
      if (!(font instanceof PDFDict)) continue;
      addBaseFont(font);
      const descendants = font.get(PDFName.of('DescendantFonts'));
      if (descendants instanceof PDFArray) {
        for (const entry of descendants.asArray()) {
          const resolved = doc.context.lookup(entry);
          if (resolved instanceof PDFDict) addBaseFont(resolved);
        }
      }
    }
  }
  return [...fonts];
}

/* -------------------------------------------------------------------------- */
/* Tests                                                                       */
/* -------------------------------------------------------------------------- */

describe('htmlToPdf bounded styles', () => {
  it('applies inline colour/align/weight and single-class rules', async () => {
    const bytes = await htmlToPdf(
      '<!DOCTYPE html><html><head><style>' +
        '.accent { color: #0000ff; font-weight: bold; font-style: italic; }' +
        '</style></head><body>' +
        '<p style="color:#FF0000;text-align:center">Hello <b>bold</b></p>' +
        '<p class="accent">Classy words</p>' +
        '<p style="text-align:right">Rightward</p>' +
        '<p>Plainleft ' +
        '<span style="font-weight:700;color:green">greenbold</span> ' +
        '<em>emph</em> ' +
        '<span style="font-size:2em">bigem</span> ' +
        '<span style="font-size:20px">pxsize</span></p>' +
        '<p style="color:#FF0000"><a href="https://example.invalid">linkword</a></p>' +
        '</body></html>',
    );

    const items = await extractItems(bytes);
    const text = items.map((item) => item.str).join(' ');
    expect(text).toContain('Hello');
    expect(text).toContain('bold');
    expect(text).toContain('Classy');
    expect(text).toContain('Rightward');
    expect(text).toContain('greenbold');
    expect(text).toContain('emph');
    expect(text).toContain('bigem');
    expect(text).toContain('pxsize');
    expect(text).toContain('linkword');

    // Content-stream colour operators: inline red, class blue, named green.
    const stream = await contentStreamText(bytes);
    expect(stream).toContain('1 0 0 rg');
    expect(stream).toContain('0 0 1 rg');
    expect(stream).toMatch(/0 0\.50\d* 0 rg/);
    // A link keeps the link colour even inside a red paragraph.
    expect(stream).toContain('0.13 0.32 0.6 rg');

    // Font sizes: 2em of the 11pt base is 22pt; 20px is 15pt.
    expect(stream).toMatch(/(^|\s)22 Tf/);
    expect(stream).toMatch(/(^|\s)15 Tf/);

    // Bold (from <b>/700/.accent), italic (<em>), bold-italic (.accent).
    const fonts = await embeddedFontNames(bytes);
    expect(fonts.some((name) => name.includes('NotoSans-Bold'))).toBe(true);
    expect(fonts.some((name) => name.includes('NotoSans-Italic'))).toBe(true);
    expect(fonts.some((name) => name.includes('NotoSans-BoldItalic'))).toBe(true);

    const itemFor = (needle: string) => items.find((item) => item.str.includes(needle));
    const hello = itemFor('Hello');
    const rightward = itemFor('Rightward');
    const plain = itemFor('Plainleft');
    expect(hello).toBeDefined();
    expect(rightward).toBeDefined();
    expect(plain).toBeDefined();
    // Default margin is 48pt: left-aligned text starts there, the centred
    // line is pushed well right of it, and right-aligned further still.
    expect(Math.abs(plain!.transform[4]! - 48)).toBeLessThan(2);
    expect(hello!.transform[4]).toBeGreaterThan(200);
    expect(rightward!.transform[4]).toBeGreaterThan(hello!.transform[4]!);
  });

  it('resolves em against the heading size and clamps font-size to 6..72pt', async () => {
    const bytes = await htmlToPdf(
      '<h2 style="font-size:2em;color:#f00">Headtwo ' +
        '<span style="font-size:0.5em">headsmall</span></h2>' +
        '<p style="font-size:200pt">Huge</p>' +
        '<p>tiny <span style="font-size:1pt">tinyspan</span> ' +
        '<span style="font-size:1px">pxclamp</span></p>',
    );

    const items = await extractItems(bytes);
    const text = items.map((item) => item.str).join(' ');
    expect(text).toContain('Headtwo');
    expect(text).toContain('headsmall');
    expect(text).toContain('Huge');
    expect(text).toContain('tinyspan');

    const stream = await contentStreamText(bytes);
    // #rgb short hex expands to pure red.
    expect(stream).toContain('1 0 0 rg');
    // h2 is 19pt by default: 2em = 38pt, and 0.5em inside it is 19pt.
    expect(stream).toMatch(/(^|\s)38 Tf/);
    expect(stream).toMatch(/(^|\s)19 Tf/);
    // 200pt clamps to 72pt; 1pt and 1px (0.75pt) clamp up to 6pt.
    expect(stream).toMatch(/(^|\s)72 Tf/);
    expect(stream).toMatch(/(^|\s)6 Tf/);
  });

  it('still lays out unstyled structure (heading, list, quote, pre, table)', async () => {
    const bytes = await htmlToPdf(
      '<h1>Titlehead</h1><p>Para text</p>' +
        '<ul><li>itemone</li><li>itemtwo</li></ul>' +
        '<blockquote><p>quoted words</p></blockquote>' +
        '<pre>preline</pre>' +
        '<table><tr><th>headcell</th></tr><tr><td>datacell</td></tr></table>' +
        '<center>centredtag</center>',
    );

    const items = await extractItems(bytes);
    const text = items.map((item) => item.str).join(' ');
    expect(text).toContain('Titlehead');
    expect(text).toContain('Para text');
    expect(text).toContain('itemone');
    expect(text).toContain('itemtwo');
    expect(text).toContain('quoted');
    expect(text).toContain('preline');
    expect(text).toContain('headcell');
    expect(text).toContain('datacell');
    expect(text).toContain('centredtag');
  });

  it('lets inline style beat a class and ignores combinator/pseudo rules', async () => {
    const bytes = await htmlToPdf(
      '<style>' +
        '.picked { color: #0000ff; }' +
        '.picked:hover { color: #ff0000; }' +
        '.ancestor .child { color: #ff0000; }' +
        '</style>' +
        '<p class="picked" style="color:#00ff00">Bothwins</p>' +
        '<p class="child">Combinator</p>' +
        '<p class="picked">Plainclass</p>' +
        '<p style="color:notacolor;font-size:banana">Stillhere</p>',
    );

    const items = await extractItems(bytes);
    const text = items.map((item) => item.str).join(' ');
    expect(text).toContain('Bothwins');
    expect(text).toContain('Combinator');
    expect(text).toContain('Plainclass');
    expect(text).toContain('Stillhere');

    const stream = await contentStreamText(bytes);
    // Inline lime wins over the class blue for Bothwins; Plainclass is blue.
    expect(stream).toContain('0 1 0 rg');
    expect(stream).toContain('0 0 1 rg');
    // Pure red only appears in the ignored pseudo/combinator rules.
    expect(stream).not.toContain('1 0 0 rg');
  });
});
