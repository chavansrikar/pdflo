import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';

/**
 * `src/lib/pdf/render.ts` targets the browser: it points pdf.js at
 * `/pdf.worker.min.mjs`, which does not exist under Node. Replace it with a
 * Node stand-in that still uses the real pdf.js (so `extractText` sees the
 * genuine text layer with real geometry); no canvas exports are needed
 * because PDF-to-HTML never rasterises a page.
 */
vi.mock('@/lib/pdf/render', () => {
  async function openPdfDocument(data: Uint8Array) {
    const pdfjs = await import('pdfjs-dist');
    // No workerSrc here: under Node pdf.js falls back to its fake worker on
    // the main thread, which is enough for getTextContent.
    return pdfjs.getDocument({
      data: new Uint8Array(data),
      useSystemFonts: true,
      verbosity: 0,
    }).promise;
  }

  function unsupported(name: string): never {
    throw new Error(`${name} is not available in the pdf-to-html Node tests.`);
  }

  return {
    openPdfDocument,
    createCanvas: () => unsupported('createCanvas'),
    canvasToJpegBytes: () => unsupported('canvasToJpegBytes'),
    renderPdfPage: () => unsupported('renderPdfPage'),
  };
});

import {
  buildHtml,
  escapeHtml,
  pdfToHtml,
  pdfToHtmlDetailed,
  sanitizeHtmlTitle,
} from '@/lib/convert/pdf-to-html';
import type { ExtractedPage, TextLine } from '@/lib/convert/text-extract';

function makeLine(text: string, options: Partial<TextLine> = {}): TextLine {
  return {
    text,
    x: options.x ?? 60,
    y: options.y ?? 700,
    width: options.width ?? text.length * 6,
    height: options.height ?? 12,
    fontSize: options.fontSize ?? 10,
    runs: options.runs ?? [{ text, x: options.x ?? 60, width: options.width ?? text.length * 6 }],
  };
}

function makePage(lines: TextLine[], pageNumber = 1, width = 612, height = 792): ExtractedPage {
  return {
    pageNumber,
    width,
    height,
    lines,
    text: lines.map((line) => line.text).join('\n'),
  };
}

describe('buildHtml', () => {
  it('emits a standalone document with absolutely positioned line spans', () => {
    const html = buildHtml(
      [
        makePage([
          makeLine('Hello HTML', { x: 50, y: 700, fontSize: 14, width: 120, height: 14 }),
          makeLine('Second line', { x: 36, y: 650, fontSize: 10, width: 90, height: 10 }),
        ]),
      ],
      { title: 'My Report' },
    );

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain('<title>My Report</title>');
    expect(html).toContain('<section class="page" style="width:612pt;height:792pt">');
    // top = pageHeight - baseline y - fontSize (792-700-14=78, 792-650-10=132).
    expect(html).toContain(
      '<span class="line" style="left:50pt;top:78pt;font-size:14pt">Hello HTML</span>',
    );
    expect(html).toContain(
      '<span class="line" style="left:36pt;top:132pt;font-size:10pt">Second line</span>',
    );
    expect(html).toContain('page-break-after:always');
    expect(html).toContain('break-after:page');
    expect(html).toContain('position:absolute');
  });

  it('escapes HTML specials in line text', () => {
    const html = buildHtml([
      makePage([makeLine(`A <B> & "C" 'D'`, { x: 60, y: 700, fontSize: 10 })]),
    ]);

    expect(html).toContain('A &lt;B&gt; &amp; &quot;C&quot; &#39;D&#39;');
    expect(html).not.toContain('<B>');
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;',
    );
  });

  it('sanitises the title and defaults it when absent', () => {
    const page = makePage([makeLine('Text', { y: 700 })]);

    const hostile = buildHtml([page], {
      title: '  <script>alert(1)</script>  & "quoted"\n\tname  ',
    });
    expect(hostile).toContain(
      '<title>&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;quoted&quot; name</title>',
    );
    expect(hostile).not.toContain('<script>alert(1)</script>');

    expect(buildHtml([page])).toContain('<title>PDF document</title>');
    expect(sanitizeHtmlTitle(undefined)).toBe('PDF document');
    expect(sanitizeHtmlTitle('   ', 'fallback')).toBe('fallback');
    expect(sanitizeHtmlTitle('a\u0000b\nc')).toBe('a b c');
  });

  it('keeps one section per page with that page size, and skips empty lines', () => {
    const html = buildHtml([
      makePage([makeLine('Page one', { y: 700 }), makeLine('   ', { y: 660 })], 1),
      makePage([makeLine('Page two', { y: 200, x: 20, fontSize: 12 })], 2, 400, 300),
    ]);

    expect(html.match(/<section class="page"/g)).toHaveLength(2);
    expect(html).toContain('<section class="page" style="width:400pt;height:300pt">');
    // Second page: top = 300-200-12=88.
    expect(html).toContain('left:20pt;top:88pt;font-size:12pt');
    expect(html).toContain('Page one');
    expect(html).toContain('Page two');
  });

  it('falls back to Letter size and 10pt for hand-built sparse data', () => {
    const html = buildHtml([{ lines: [{ text: 'Sparse', x: 10, y: 700 }] }]);

    expect(html).toContain('<section class="page" style="width:612pt;height:792pt">');
    expect(html).toContain('left:10pt;top:82pt;font-size:10pt'); // 792-700-10
    expect(html).toContain('>Sparse</span>');
  });
});

describe('pdfToHtml (integration via the real pdf.js text layer)', () => {
  async function buildSourcePdf(): Promise<Uint8Array> {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);
    const page = document.addPage([612, 792]);
    page.drawText('Hello HTML', { x: 50, y: 700, size: 14, font });
    page.drawText('Second line', { x: 50, y: 650, size: 12, font });
    return document.save({ useObjectStreams: false });
  }

  it('places the two drawn lines at their known positions', async () => {
    const data = await buildSourcePdf();
    const bytes = await pdfToHtml({ name: 'sample.pdf', data });
    const html = new TextDecoder().decode(bytes);

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<title>sample</title>');
    expect(html).toMatch(/left:50(\.0+)?pt;top:78(\.0+)?pt;font-size:14(\.0+)?pt">Hello HTML/);
    expect(html).toMatch(/left:50(\.0+)?pt;top:130(\.0+)?pt;font-size:12(\.0+)?pt">Second line/);
    expect(html.match(/<section class="page"/g)).toHaveLength(1);
  });

  it('reports page and line counts via the detailed result', async () => {
    const data = await buildSourcePdf();
    const result = await pdfToHtmlDetailed({ name: 'sample.pdf', data });

    expect(result.pageCount).toBe(1);
    expect(result.lineCount).toBe(2);
    expect(result.meta).toEqual({ pageCount: 1, lineCount: 2 });
    expect(new TextDecoder().decode(result.bytes)).toBe(result.html);
  });

  it('rejects a PDF with no selectable text instead of emitting empty HTML', async () => {
    const document = await PDFDocument.create();
    document.addPage([612, 792]);
    const data = await document.save({ useObjectStreams: false });

    await expect(pdfToHtml({ name: 'blank.pdf', data })).rejects.toThrow(/no selectable text/i);
  });
});
