import { Buffer } from 'node:buffer';
import { PDFDocument, PDFName } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { MAX_SPLIT_BY_SIZE_PAGES, splitPdfBySize } from '@/lib/pdf/split-by-size';
import type { NamedBytes, PdfInput } from '@/types/pdf';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;

/** Deterministic PRNG so fixture bytes are stable and incompressible. */
function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a PDF whose pages carry large uncompressed content streams made of
 * random hex in PDF comments, so each page's byte size varies predictably
 * with `contentBytes` and cannot be compressed away by object streams.
 */
async function buildSizedPdf(contentBytes: number[], name = 'sized.pdf'): Promise<PdfInput> {
  const document = await PDFDocument.create();
  contentBytes.forEach((size, pageIndex) => {
    const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    const random = mulberry32(0x5eed + pageIndex * 7919);
    const rawBytes = Math.ceil(size / 2);
    const bytes = new Uint8Array(rawBytes);
    for (let index = 0; index < rawBytes; index += 1) {
      bytes[index] = Math.floor(random() * 256);
    }
    const hex = Buffer.from(bytes).toString('hex');
    const lines: string[] = [];
    for (let offset = 0; offset < hex.length; offset += 120) {
      lines.push(`%${hex.slice(offset, offset + 120)}`);
    }
    lines.push('q Q');
    const stream = document.context.stream(Buffer.from(lines.join('\n'), 'utf8'));
    page.node.set(PDFName.of('Contents'), document.context.register(stream));
  });
  return { name, data: await document.save() };
}

/** Builds a blank-page PDF (tiny pages) for the page-count cap check. */
async function buildBlankPdf(pageCount: number): Promise<PdfInput> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pageCount; index += 1) {
    document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  }
  return { name: 'blank.pdf', data: await document.save() };
}

async function pageCounts(outputs: NamedBytes[]): Promise<number[]> {
  return Promise.all(
    outputs.map(async (output) => (await PDFDocument.load(output.data)).getPageCount()),
  );
}

describe('splitPdfBySize', () => {
  it('packs pages greedily so every part fits the target and no page is lost', async () => {
    // ~32 KB of content in the first three pages exceeds a 40 KB target, so
    // greedy packing must close the first part after two pages.
    const input = await buildSizedPdf([30_000, 8_000, 8_000, 30_000]);
    const targetBytes = 40_000;

    const { outputs, oversizePages } = await splitPdfBySize(input, targetBytes);

    expect(oversizePages).toEqual([]);
    expect(outputs.length).toBeGreaterThan(1);
    for (const output of outputs) {
      expect(output.data.byteLength).toBeLessThanOrEqual(targetBytes);
    }
    expect(await pageCounts(outputs)).toEqual([2, 2]);
    expect((await pageCounts(outputs)).reduce((sum, count) => sum + count, 0)).toBe(4);
    expect(outputs.map((output) => output.name)).toEqual([
      'sized-part-001.pdf',
      'sized-part-002.pdf',
    ]);

    // Page fidelity: copied pages keep their original dimensions.
    const firstPart = await PDFDocument.load(outputs[0]!.data);
    for (const page of firstPart.getPages()) {
      expect(page.getWidth()).toBeCloseTo(PAGE_WIDTH, 2);
      expect(page.getHeight()).toBeCloseTo(PAGE_HEIGHT, 2);
    }
  });

  it('splits a uniform document into parts that each fit', async () => {
    const input = await buildSizedPdf([16_000, 16_000, 16_000, 16_000, 16_000, 16_000]);
    const targetBytes = 40_000;

    const { outputs, oversizePages } = await splitPdfBySize(input, targetBytes);

    expect(oversizePages).toEqual([]);
    expect(outputs).toHaveLength(3);
    for (const output of outputs) {
      expect(output.data.byteLength).toBeLessThanOrEqual(targetBytes);
    }
    expect(await pageCounts(outputs)).toEqual([2, 2, 2]);
    expect(outputs.map((output) => output.name)).toEqual([
      'sized-part-001.pdf',
      'sized-part-002.pdf',
      'sized-part-003.pdf',
    ]);
  });

  it('flags single pages that alone exceed the target as oversize', async () => {
    const input = await buildSizedPdf([12_000, 60_000, 12_000]);
    const targetBytes = 30_000;

    const { outputs, oversizePages } = await splitPdfBySize(input, targetBytes);

    expect(oversizePages).toEqual([2]);
    expect(await pageCounts(outputs)).toEqual([1, 1, 1]);
    expect(outputs[0]!.data.byteLength).toBeLessThanOrEqual(targetBytes);
    expect(outputs[1]!.data.byteLength).toBeGreaterThan(targetBytes);
    expect(outputs[2]!.data.byteLength).toBeLessThanOrEqual(targetBytes);
  });

  it('returns one part when the target covers the whole document', async () => {
    const input = await buildSizedPdf([8_000, 8_000, 8_000], 'my:report.pdf');

    const { outputs, oversizePages } = await splitPdfBySize(input, 5 * 1024 * 1024);

    expect(oversizePages).toEqual([]);
    expect(outputs).toHaveLength(1);
    expect(outputs[0]!.name).toBe('my-report-part-001.pdf');
    expect(await pageCounts(outputs)).toEqual([3]);
  });

  it('reports progress up to the full page count', async () => {
    const input = await buildSizedPdf([16_000, 16_000, 16_000]);
    const onProgress = vi.fn();

    await splitPdfBySize(input, 40_000, onProgress);

    expect(onProgress).toHaveBeenCalled();
    expect(onProgress.mock.calls.at(-1)).toEqual([3, 3]);
    const completed = onProgress.mock.calls.map(([done]) => done);
    expect([...completed].sort((a, b) => a - b)).toEqual(completed);
  });

  it('rejects non-positive or non-finite targets', async () => {
    const input = await buildSizedPdf([4_000]);

    for (const targetBytes of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(splitPdfBySize(input, targetBytes)).rejects.toThrow(RangeError);
      await expect(splitPdfBySize(input, targetBytes)).rejects.toThrow(/target file size/i);
    }
  });

  it(`rejects documents over the ${MAX_SPLIT_BY_SIZE_PAGES}-page cap`, async () => {
    const input = await buildBlankPdf(MAX_SPLIT_BY_SIZE_PAGES + 1);

    await expect(splitPdfBySize(input, 1024 * 1024)).rejects.toThrow(RangeError);
    await expect(splitPdfBySize(input, 1024 * 1024)).rejects.toThrow(/200 pages or fewer/i);
  });
});
