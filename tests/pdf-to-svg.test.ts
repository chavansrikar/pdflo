import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfError } from '@/lib/pdf/errors';
import type { PdfInput } from '@/types/pdf';

/**
 * The real `renderPdfToImages` needs a browser: pdf.js pointed at
 * `/pdf.worker.min.mjs` plus a canvas to rasterise pages, neither of which
 * exists under Node. So `pdfToSvg` integration here runs against a
 * controllable stand-in for that one function — it returns minimal PNG
 * fixtures (valid signature + IHDR) and reproduces the renderer's error
 * contract (empty document, 300-page cap). Everything `pdfToSvg` itself
 * does — IHDR dimension parsing, base64 embedding, SVG building, output
 * naming — runs for real. Browser-only rendering is exercised by the
 * tool's own UI/e2e path, not by this suite.
 */
const renderMock = vi.hoisted(() => ({
  impl: null as
    | ((
        input: PdfInput,
        options: { dpi: number; format: 'png' },
        onProgress?: (done: number, total: number) => void,
      ) => Promise<Array<{ name: string; data: Uint8Array }>>)
    | null,
  calls: [] as Array<{
    input: PdfInput;
    options: { dpi: number; format: 'png' };
  }>,
}));

vi.mock('@/lib/pdf/render', () => ({
  renderPdfToImages: async (
    input: PdfInput,
    options: { dpi: number; format: 'png' },
    onProgress?: (done: number, total: number) => void,
  ) => {
    renderMock.calls.push({ input, options });
    if (!renderMock.impl) throw new Error('renderPdfToImages mock was not configured');
    return renderMock.impl(input, options, onProgress);
  },
}));

import {
  buildSvg,
  bytesToBase64,
  escapeXml,
  pdfToSvg,
  pngDimensions,
} from '@/lib/convert/pdf-to-svg';

/** Minimal PNG header fixture: signature + IHDR chunk carrying width/height. */
function fakePng(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(8, 13); // IHDR chunk length
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // "IHDR"
  view.setUint32(16, width);
  view.setUint32(20, height);
  bytes[24] = 8; // bit depth
  bytes[25] = 2; // colour type: truecolour
  return bytes;
}

const sourcePdf: PdfInput = { name: 'report.pdf', data: new Uint8Array([1, 2, 3]) };

beforeEach(() => {
  renderMock.calls.length = 0;
  renderMock.impl = null;
});

describe('buildSvg', () => {
  it('wraps a base64 PNG in a page-sized SVG with a white background rect', () => {
    const svg = buildSvg('aGVsbG8=', 612, 792, 'My Title');

    expect(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(svg).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="612" height="792" viewBox="0 0 612 792">',
    );
    expect(svg).toContain('<title>My Title</title>');
    expect(svg).toContain('<rect width="612" height="792" fill="#ffffff"/>');
    expect(svg).toContain('<image href="data:image/png;base64,aGVsbG8=" width="612" height="792"/>');
    expect(svg.trimEnd().endsWith('</svg>')).toBe(true);

    // The white rect sits behind the image.
    expect(svg.indexOf('<rect')).toBeLessThan(svg.indexOf('<image'));
  });

  it('escapes the title so it can never become markup', () => {
    const svg = buildSvg('abc123', 10, 20, `A <B> & "C" 'D'`);

    expect(svg).toContain('<title>A &lt;B&gt; &amp; &quot;C&quot; &apos;D&apos;</title>');
    expect(svg).not.toContain('<B>');
    expect(escapeXml(`<a href="x">&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;',
    );
  });

  it('omits the title element when no title is given', () => {
    expect(buildSvg('abc123', 10, 20)).not.toContain('<title>');
    expect(buildSvg('abc123', 10, 20, '   ')).not.toContain('<title>');
  });

  it('accepts a data URL and strips whitespace from the payload', () => {
    const svg = buildSvg(' data:image/png;base64,aGVs\nbG8= ', 612.4, 792.6);
    expect(svg).toContain('width="612" height="793" viewBox="0 0 612 793"');
    expect(svg).toContain('<image href="data:image/png;base64,aGVsbG8="');
  });

  it('rejects an empty image payload instead of emitting a broken href', () => {
    expect(() => buildSvg('   ', 10, 10)).toThrow(/embedded PNG/i);
    expect(() => buildSvg('data:image/png;base64,', 10, 10)).toThrow(/embedded PNG/i);
  });
});

describe('pngDimensions', () => {
  it('reads big-endian width and height from the IHDR chunk', () => {
    expect(pngDimensions(fakePng(1260, 1680))).toEqual({ width: 1260, height: 1680 });
    expect(pngDimensions(fakePng(1680, 1260))).toEqual({ width: 1680, height: 1260 });
  });

  it('rejects bytes that are not a PNG', () => {
    expect(() => pngDimensions(new Uint8Array([1, 2, 3]))).toThrow(/PNG/i);
    const notPng = fakePng(10, 10);
    notPng[0] = 0x00;
    expect(() => pngDimensions(notPng)).toThrow(/PNG/i);
  });
});

describe('bytesToBase64', () => {
  it('matches Buffer encoding, including across chunk boundaries', () => {
    const small = new Uint8Array([0, 1, 2, 250, 251, 252]);
    expect(bytesToBase64(small)).toBe(Buffer.from(small).toString('base64'));

    const large = new Uint8Array(0x8000 * 3 + 17);
    for (let index = 0; index < large.length; index += 1) large[index] = index % 251;
    expect(bytesToBase64(large)).toBe(Buffer.from(large).toString('base64'));
  });
});

describe('pdfToSvg (mocked browser renderer)', () => {
  it('embeds each rendered PNG in its own SVG, named after the PNG', async () => {
    const first = fakePng(850, 1100);
    const second = fakePng(1100, 850);
    renderMock.impl = async () => [
      { name: 'report-01.png', data: first },
      { name: 'report-02.png', data: second },
    ];

    const result = await pdfToSvg(sourcePdf);

    expect(renderMock.calls).toHaveLength(1);
    expect(renderMock.calls[0]!.options).toEqual({ dpi: 150, format: 'png' });
    expect(result.pageCount).toBe(2);
    expect(result.files.map((file) => file.name)).toEqual(['report-01.svg', 'report-02.svg']);

    const firstSvg = new TextDecoder().decode(result.files[0]!.bytes);
    expect(firstSvg).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="850" height="1100" viewBox="0 0 850 1100">',
    );
    expect(firstSvg).toContain('<title>report — page 1</title>');
    expect(firstSvg).toContain(
      `<image href="data:image/png;base64,${Buffer.from(first).toString('base64')}" width="850" height="1100"/>`,
    );

    const secondSvg = new TextDecoder().decode(result.files[1]!.bytes);
    expect(secondSvg).toContain('width="1100" height="850" viewBox="0 0 1100 850"');
    expect(secondSvg).toContain('<title>report — page 2</title>');
    expect(secondSvg).toContain(
      `<image href="data:image/png;base64,${Buffer.from(second).toString('base64')}" width="1100" height="850"/>`,
    );
  });

  it('keeps the renderer numbering for a single page', async () => {
    renderMock.impl = async () => [{ name: 'report-1.png', data: fakePng(612, 792) }];

    const result = await pdfToSvg(sourcePdf);

    expect(result.pageCount).toBe(1);
    expect(result.files.map((file) => file.name)).toEqual(['report-1.svg']);
  });

  it('forwards an explicit DPI, clamps out-of-range values, and reports progress', async () => {
    const progress = vi.fn();
    renderMock.impl = async (_input, _options, onProgress) => {
      onProgress?.(1, 2);
      onProgress?.(2, 2);
      return [
        { name: 'report-01.png', data: fakePng(10, 10) },
        { name: 'report-02.png', data: fakePng(10, 10) },
      ];
    };

    await pdfToSvg(sourcePdf, { dpi: 300 }, progress);
    expect(renderMock.calls[0]!.options.dpi).toBe(300);
    expect(progress).toHaveBeenCalledWith(1, 2);
    expect(progress).toHaveBeenCalledWith(2, 2);

    renderMock.calls.length = 0;
    await pdfToSvg(sourcePdf, { dpi: 9999 });
    expect(renderMock.calls[0]!.options.dpi).toBe(400);

    renderMock.calls.length = 0;
    await pdfToSvg(sourcePdf, { dpi: Number.NaN });
    expect(renderMock.calls[0]!.options.dpi).toBe(150);
  });

  it('propagates the renderer rejection for a PDF with no pages', async () => {
    renderMock.impl = async () => {
      throw new PdfError('This PDF has no pages.', 'empty');
    };

    await expect(pdfToSvg(sourcePdf)).rejects.toMatchObject({
      name: 'PdfError',
      code: 'empty',
      message: 'This PDF has no pages.',
    });
    expect(renderMock.calls).toHaveLength(1);
  });

  it('propagates the 300-page export cap from the renderer', async () => {
    renderMock.impl = async () => {
      throw new RangeError('Export 300 pages or fewer at a time.');
    };

    await expect(pdfToSvg(sourcePdf)).rejects.toThrow('Export 300 pages or fewer at a time.');
  });

  it('rejects a rendered page that is not a readable PNG', async () => {
    renderMock.impl = async () => [{ name: 'report-1.png', data: new Uint8Array([1, 2, 3]) }];

    await expect(pdfToSvg(sourcePdf)).rejects.toThrow(/PNG/i);
  });
});
