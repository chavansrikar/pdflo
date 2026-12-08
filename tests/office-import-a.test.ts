import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { DOMParser as LinkedomDOMParser } from 'linkedom';
import { PDFDocument } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import { htmlToPdf } from '@/lib/convert/html-layout';
import { markdownToPdf } from '@/lib/convert/markdown-to-pdf';
import { textToPdf } from '@/lib/convert/text-to-pdf';
import { wordToPdf } from '@/lib/convert/word-to-pdf';
import { PdfError } from '@/lib/pdf/errors';

const root = fileURLToPath(new URL('..', import.meta.url));

function readFont(name: string): Uint8Array {
  return new Uint8Array(readFileSync(new URL(`../public/fonts/${name}`, import.meta.url)));
}

const fontBytes = {
  regular: readFont('NotoSans-Regular.ttf'),
  bold: readFont('NotoSans-Bold.ttf'),
  italic: readFont('NotoSans-Italic.ttf'),
  boldItalic: readFont('NotoSans-BoldItalic.ttf'),
};

// 1x1 transparent PNG used to exercise the data: image path.
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function pageCount(bytes: Uint8Array): Promise<number> {
  const document = await PDFDocument.load(bytes);
  return document.getPageCount();
}

beforeAll(() => {
  (globalThis as unknown as { DOMParser: typeof LinkedomDOMParser }).DOMParser = LinkedomDOMParser;
});

describe('htmlToPdf', () => {
  it('creates a one-page PDF for a short document', async () => {
    const bytes = await htmlToPdf(
      '<h1>Quarterly report</h1><p>Hello from <strong>Sheaf</strong>.</p>',
      { fontBytes, title: 'Quarterly report' },
    );
    expect(bytes.byteLength).toBeGreaterThan(1000);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');

    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(1);
    expect(document.getTitle()).toBe('Quarterly report');
  });

  it('paginates long content onto more than one page', async () => {
    const body = Array.from(
      { length: 140 },
      (_, index) =>
        `<p>Paragraph ${index + 1}. ${'This sentence is long enough to wrap across the content width. '.repeat(3)}</p>`,
    ).join('');
    const bytes = await htmlToPdf(`<h1>Long document</h1>${body}`, { fontBytes });
    expect(await pageCount(bytes)).toBeGreaterThan(1);
  });

  it('renders headings, lists, quotes, code, rules, tables, and images', async () => {
    const html = `
      <h1>Heading one</h1>
      <h2>Heading two</h2>
      <p>Text with <strong>bold</strong>, <em>italic</em>, <strong><em>both</em></strong>,
      and a <a href="https://example.com">link</a>.</p>
      <ul>
        <li>First item</li>
        <li>Second item
          <ul><li>Nested item</li></ul>
        </li>
      </ul>
      <ol start="3"><li>Third</li><li>Fourth</li></ol>
      <blockquote><p>A quoted paragraph.</p></blockquote>
      <pre>const value = 42;\nconsole.log(value);</pre>
      <hr />
      <table>
        <thead><tr><th>Name</th><th>Value</th></tr></thead>
        <tbody>
          <tr><td>Alpha</td><td>1</td></tr>
          <tr><td>Beta with a longer cell</td><td>2</td></tr>
        </tbody>
      </table>
      <p><img src="${TINY_PNG}" alt="pixel" /></p>
      <p><img src="https://other.example/image.png" alt="remote" /></p>
      <script>throw new Error('ignored');</script>
      <style>p { color: red; }</style>
    `;

    const bytes = await htmlToPdf(html, { fontBytes });
    expect(await pageCount(bytes)).toBeGreaterThan(0);
  });

  it('splits a table row that is taller than a page', async () => {
    const cell = `<td>${'Long table cell content that wraps. '.repeat(600)}</td>`;
    const html = `<table><thead><tr><th>Header</th></tr></thead><tbody><tr>${cell}</tr><tr><td>Tail</td></tr></tbody></table>`;
    const bytes = await htmlToPdf(html, { fontBytes });
    expect(await pageCount(bytes)).toBeGreaterThan(1);
  });

  it('rejects empty, oversized, and unparseable input', async () => {
    await expect(htmlToPdf('   ')).rejects.toBeInstanceOf(PdfError);
    await expect(htmlToPdf(`<p>${'a'.repeat(2 * 1024 * 1024)}</p>`, { fontBytes })).rejects.toBeInstanceOf(
      PdfError,
    );
  });

  it('throws a clear error when DOMParser is unavailable', async () => {
    const saved = (globalThis as unknown as { DOMParser?: typeof LinkedomDOMParser }).DOMParser;
    delete (globalThis as unknown as { DOMParser?: typeof LinkedomDOMParser }).DOMParser;
    try {
      await expect(htmlToPdf('<p>x</p>', { fontBytes })).rejects.toBeInstanceOf(PdfError);
    } finally {
      (globalThis as unknown as { DOMParser: typeof LinkedomDOMParser }).DOMParser = saved!;
    }
  });
});

describe('textToPdf', () => {
  it('wraps and paginates long plain text', async () => {
    const long = Array.from(
      { length: 240 },
      (_, index) => `Line ${index + 1}: ${'word '.repeat(24)}`,
    ).join('\n');
    const bytes = await textToPdf(long);
    expect(await pageCount(bytes)).toBeGreaterThan(1);
  });

  it('keeps short text on one page and supports page options', async () => {
    const bytes = await textToPdf('Hello\n\nWorld', { pageSize: 'letter', fontSize: 12, margin: 40 });
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(1);
    expect(document.getTitle()).toBe('Text document');
  });

  it('rejects empty and oversized text', async () => {
    await expect(textToPdf('   ')).rejects.toBeInstanceOf(PdfError);
    await expect(textToPdf('a'.repeat(1024 * 1024 + 1))).rejects.toBeInstanceOf(PdfError);
  });
});

describe('markdownToPdf', () => {
  it('converts headings, lists, emphasis, and tables', async () => {
    const bytes = await markdownToPdf(
      '# Title\n\n- one\n- two\n\n**bold** and *italic*\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n> quote',
    );
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(0);
    expect(document.getTitle()).toBe('Markdown document');
  });

  it('rejects empty Markdown', async () => {
    await expect(markdownToPdf('')).rejects.toBeInstanceOf(PdfError);
  });
});

describe('wordToPdf', () => {
  it('converts a generated DOCX file', async () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: 'Project plan', heading: HeadingLevel.HEADING_1 }),
            new Paragraph({
              children: [new TextRun({ text: 'Hello ', bold: true }), new TextRun('from Word.')],
            }),
            new Paragraph({ text: 'First item', bullet: { level: 0 } }),
            new Paragraph({ text: 'Second item', bullet: { level: 0 } }),
          ],
        },
      ],
    });
    const buffer = await Packer.toBuffer(doc);
    const file = new File([new Uint8Array(buffer)], 'test.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const bytes = await wordToPdf(file);
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBeGreaterThan(0);
    expect(document.getTitle()).toBe('test');
  });

  it('rejects .doc files and damaged .docx files with clear errors', async () => {
    const legacy = new File([new Uint8Array([1, 2, 3])], 'old.doc');
    await expect(wordToPdf(legacy)).rejects.toBeInstanceOf(PdfError);

    const broken = new File([new Uint8Array([1, 2, 3, 4])], 'broken.docx');
    await expect(wordToPdf(broken)).rejects.toBeInstanceOf(PdfError);
  });
});
