import {
  decodePDFRawStream,
  PDFArray,
  PDFDocument,
  PDFRawStream,
  PDFStream,
  StandardFonts,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { PdfError } from '@/lib/pdf/errors';
import { loadPdf } from '@/lib/pdf/io';
import {
  bestDeskewAngle,
  deskewPdf,
  rebuildWithJpegs,
  scoreAngles,
} from '@/lib/pdf/deskew';
import { batesLabel, stampBates } from '@/lib/pdf/bates';
import type { PdfInput } from '@/types/pdf';

/**
 * Decoded content-stream text of a page, with Flate streams inflated.
 * pdf-lib writes `drawText` strings as hex (`<30323530> Tj` for `0250`),
 * so hex string operands are decoded back to characters and appended.
 */
function pageContentText(document: PDFDocument, pageIndex: number): string {
  const resolved = document.context.lookup(document.getPage(pageIndex)!.node.Contents()!);
  const streams =
    resolved instanceof PDFArray
      ? resolved.asArray().map((ref) => document.context.lookup(ref))
      : [resolved];
  const raw = streams
    .filter((stream): stream is PDFStream => stream instanceof PDFStream)
    .map((stream) =>
      new TextDecoder('latin1').decode(decodePDFRawStream(stream as PDFRawStream).decode()),
    )
    .join('\n');
  const decodedHex = [...raw.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g)]
    .map((match) => {
      const hex = match[1]!;
      let text = '';
      for (let i = 0; i + 1 < hex.length; i += 2) {
        text += String.fromCharCode(Number.parseInt(hex.slice(i, i + 2), 16));
      }
      return text;
    })
    .join('\n');
  return `${raw}\n${decodedHex}`;
}

/**
 * Builds a grayscale page: white background with three horizontal rules
 * (like lines of text) tilted by `tiltDegrees` — positive tilts the rules
 * down to the right, i.e. the page is visually rotated clockwise. A
 * deskewer should therefore report a correction of about `-tiltDegrees`.
 */
function tiltedLines(
  w: number,
  h: number,
  tiltDegrees: number,
): Uint8ClampedArray {
  const gray = new Uint8ClampedArray(w * h).fill(255);
  const centerX = (w - 1) / 2;
  const centerY = (h - 1) / 2;
  const slope = Math.tan((tiltDegrees * Math.PI) / 180);
  const thickness = 2;
  for (const offsetY of [-80, 0, 80]) {
    for (let x = 0; x < w; x += 1) {
      const lineY = centerY + offsetY + slope * (x - centerX);
      for (let dy = -thickness; dy <= thickness; dy += 1) {
        const y = Math.round(lineY) + dy;
        if (y >= 0 && y < h) gray[y * w + x] = 0;
      }
    }
  }
  return gray;
}

async function buildThreePagePdf(): Promise<PdfInput> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 3; i += 1) {
    const page = doc.addPage([400, 400]);
    page.drawText(`Content ${i + 1}`, { x: 50, y: 200, size: 14, font });
  }
  return { name: 'bates-fixture.pdf', data: await doc.save() };
}

describe('batesLabel', () => {
  it('pads the counter and prepends the prefix', () => {
    expect(batesLabel(0, { start: 1, padTo: 6, prefix: 'CASE-' })).toBe('CASE-000001');
    expect(batesLabel(2, { start: 1, padTo: 6, prefix: 'CASE-' })).toBe('CASE-000003');
    expect(batesLabel(0, { start: 42, padTo: 4, prefix: '' })).toBe('0042');
    expect(batesLabel(9, { start: 1, padTo: 8, prefix: 'SMITH' })).toBe('SMITH00000010');
  });

  it('defaults to start 1, six digits, no prefix', () => {
    expect(batesLabel(0)).toBe('000001');
    expect(batesLabel(41)).toBe('000042');
  });

  it('widens past the pad width instead of truncating', () => {
    expect(batesLabel(1, { start: 999999, padTo: 6, prefix: '' })).toBe('1000000');
    expect(batesLabel(0, { start: 0, padTo: 4, prefix: 'X' })).toBe('X0000');
  });

  it('clamps the pad width to 1–12 digits', () => {
    expect(batesLabel(5, { start: 1, padTo: 99, prefix: '' })).toBe('000000000006');
    expect(batesLabel(5, { start: 1, padTo: 0, prefix: '' })).toBe('6');
  });
});

describe('stampBates', () => {
  it('stamps sequential labels on every page in order', async () => {
    const input = await buildThreePagePdf();
    const out = await stampBates(input, {
      start: 1,
      padTo: 6,
      prefix: 'CASE-',
      position: 'bottom-right',
      fontSize: 10,
    });

    const reloaded = await loadPdf(out);
    expect(reloaded.getPageCount()).toBe(3);
    expect(pageContentText(reloaded, 0)).toContain('CASE-000001');
    expect(pageContentText(reloaded, 1)).toContain('CASE-000002');
    expect(pageContentText(reloaded, 2)).toContain('CASE-000003');
    // Original content is preserved alongside the stamps.
    expect(pageContentText(reloaded, 0)).toContain('Content 1');
    expect(out.byteLength).toBeGreaterThan(input.data.byteLength);
  });

  it('honours a non-default start and pad width', async () => {
    const input = await buildThreePagePdf();
    const out = await stampBates(input, { start: 250, padTo: 4, prefix: '' });
    const reloaded = await loadPdf(out);
    expect(pageContentText(reloaded, 0)).toContain('0250');
    expect(pageContentText(reloaded, 2)).toContain('0252');
  });

  it('rejects empty input before opening the PDF', async () => {
    await expect(stampBates({ name: 'empty.pdf', data: new Uint8Array(0) }, {})).rejects.toBeInstanceOf(
      PdfError,
    );
  });
});

describe('deskew scoring', () => {
  it('detects the correction for lines tilted +3° as ≈ −3°', () => {
    const w = 400;
    const h = 300;
    const gray = tiltedLines(w, h, 3);

    const best = bestDeskewAngle(gray, w, h, 10);
    expect(best.angle).toBeGreaterThanOrEqual(-4);
    expect(best.angle).toBeLessThanOrEqual(-2);
    expect(best.score).toBeGreaterThan(0);
  });

  it('scores the straightening angle above leaving the page tilted', () => {
    const w = 400;
    const h = 300;
    const gray = tiltedLines(w, h, 3);

    const scores = scoreAngles(gray, w, h, [-6, -3, 0, 3]);
    expect(scores.map((entry) => entry.angle)).toEqual([-6, -3, 0, 3]);
    const byAngle = new Map(scores.map((entry) => [entry.angle, entry.score]));
    expect(byAngle.get(-3)!).toBeGreaterThan(byAngle.get(0)!);
    expect(byAngle.get(-3)!).toBeGreaterThan(byAngle.get(3)!);
    expect(byAngle.get(3)!).toBeLessThan(byAngle.get(0)!);
  });

  it('reports ≈ 0° for already-straight lines', () => {
    const w = 400;
    const h = 300;
    const gray = tiltedLines(w, h, 0);

    const best = bestDeskewAngle(gray, w, h, 10);
    expect(Math.abs(best.angle)).toBeLessThan(0.6);
  });

  it('detects the opposite tilt with the opposite sign', () => {
    const w = 400;
    const h = 300;
    const gray = tiltedLines(w, h, -4);

    const best = bestDeskewAngle(gray, w, h, 10);
    expect(best.angle).toBeGreaterThanOrEqual(3);
    expect(best.angle).toBeLessThanOrEqual(5);
  });

  it('returns 0° for a blank page instead of a trial boundary', () => {
    const gray = new Uint8ClampedArray(200 * 150).fill(255);
    const best = bestDeskewAngle(gray, 200, 150, 10);
    expect(best.angle).toBe(0);
    expect(best.score).toBe(0);
  });

  it('rejects a buffer smaller than width × height', () => {
    expect(() => scoreAngles(new Uint8ClampedArray(10), 100, 100, [0])).toThrow(RangeError);
  });
});

describe('deskewPdf validation and rebuild', () => {
  it('rejects empty input with a PdfError before touching pdf.js/canvas', async () => {
    const promise = deskewPdf({ name: 'empty.pdf', data: new Uint8Array(0) });
    await expect(promise).rejects.toBeInstanceOf(PdfError);
    await expect(promise).rejects.toMatchObject({ code: 'empty' });
  });

  it('rebuildWithJpegs builds a PDF with one page per image', async () => {
    // 1×1 white JPEG.
    const jpeg = new Uint8Array(
      Buffer.from(
        '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAAQABADAREAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAD8AKp//2Q==',
        'base64',
      ),
    );
    const out = await rebuildWithJpegs(
      [
        { jpeg, w: 200, h: 280 },
        { jpeg, w: 200, h: 280 },
      ],
      { name: 'scan.pdf', data: new Uint8Array(0) },
    );
    const reloaded = await loadPdf(out);
    expect(reloaded.getPageCount()).toBe(2);
    expect(reloaded.getPage(0)!.getSize()).toEqual({ width: 200, height: 280 });
  });

  it('rebuildWithJpegs rejects an empty page list', async () => {
    await expect(
      rebuildWithJpegs([], { name: 'scan.pdf', data: new Uint8Array(0) }),
    ).rejects.toThrow(RangeError);
  });
});
