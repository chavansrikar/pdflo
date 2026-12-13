import { PDFDict, PDFDocument, PDFName, PDFString, StandardFonts } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { verifyRedaction } from '@/lib/pdf/redact-verify';
import { redactPdf } from '@/lib/pdf/redact';

/**
 * `src/lib/pdf/render.ts` targets the browser: it points pdf.js at
 * `/pdf.worker.min.mjs` and rasterizes through a DOM canvas, neither of
 * which exists under Node. Replace it with a Node stand-in that still uses
 * the real pdf.js text layer (so `extractText` sees genuine page text) and
 * hands `redactPdf` a fake canvas whose "JPEG" is a real 1x1 JPEG pdf-lib
 * can embed. The redaction math under test (grouping, rasterize-and-rebuild)
 * is unchanged.
 */
vi.mock('@/lib/pdf/render', () => {
  // A real 1x1 JPEG (base64 split into chunks so runs of `A` from zero
  // bytes stay auditable).
  const TINY_JPEG_BASE64 =
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6' +
    'PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWGkJ6jq62rZ4C8ybqmx5moq6T/2wBDARwe' +
    'HigjKE4rK06kbl1up' +
    'KSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSk' +
    'pKSkpKSkpKSkpKSkpKSkpKT/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQ' +
    'AAAAAAAAAA' +
    'AAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAA' +
    'AAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAA' +
    'D/2gAMAwEAAhEDEQA/AJkAH//Z';
  const binary = atob(TINY_JPEG_BASE64);
  const jpegBytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    jpegBytes[index] = binary.charCodeAt(index);
  }

  class FakeCanvas {
    width: number;
    height: number;

    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
    }

    getContext(kind: string): unknown {
      if (kind !== '2d') return null;
      return {
        fillStyle: '#ffffff',
        fillRect: () => undefined,
      };
    }

    toBlob(
      callback: (blob: Blob | null) => void,
      type = 'image/jpeg',
    ): void {
      callback(new Blob([new Uint8Array(jpegBytes)], { type }));
    }
  }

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

  function createCanvas(width: number, height: number) {
    const canvas = new FakeCanvas(width, height);
    return {
      canvas: canvas as unknown as HTMLCanvasElement,
      context: canvas.getContext('2d') as unknown as CanvasRenderingContext2D,
    };
  }

  async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', Math.min(0.98, Math.max(0.3, quality))),
    );
    if (!blob) throw new Error('Fake canvas could not encode a JPEG.');
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function renderPdfPage(
    page: Awaited<ReturnType<Awaited<ReturnType<typeof openPdfDocument>>['getPage']>>,
    scale: number,
  ) {
    const viewport = page.getViewport({ scale });
    const { canvas } = createCanvas(viewport.width, viewport.height);
    return { canvas, viewport };
  }

  return { openPdfDocument, createCanvas, canvasToJpegBytes, renderPdfPage };
});

const PHRASE = 'Secret Phrase';

async function buildSourcePdf(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);

  const first = document.addPage([400, 300]);
  first.drawText(`Page one: the ${PHRASE} lives here`, { x: 20, y: 200, size: 14, font });
  const second = document.addPage([400, 300]);
  second.drawText(`Page two also has ${PHRASE} text`, { x: 20, y: 200, size: 14, font });

  document.setTitle('Confidential title XYZ');
  await document.attach(new TextEncoder().encode('attachment-secret-bytes'), 'notes.txt', {
    mimeType: 'text/plain',
  });

  return document.save({ useObjectStreams: false });
}

describe('verifyRedaction', () => {
  it('flags the phrase on both pages, the attachment, and title metadata in the unredacted file', async () => {
    const source = await buildSourcePdf();

    const report = await verifyRedaction(source, [PHRASE, 'not present anywhere', 'secret   phrase']);

    expect(report.phraseResults).toEqual([
      { phrase: PHRASE, foundPages: [1, 2] },
      { phrase: 'not present anywhere', foundPages: [] },
      // Case- and whitespace-insensitive: still matches both pages.
      { phrase: 'secret   phrase', foundPages: [1, 2] },
    ]);
    expect(report.hasAttachments).toBe(true);
    expect(report.attachmentNames).toEqual(['notes.txt']);
    expect(report.hasMetadata).toBe(true);
    expect(report.hasJavaScript).toBe(false);
  });

  it('passes the text check after redactPdf rasterizes full-page boxes', async () => {
    const source = await buildSourcePdf();

    const redacted = await redactPdf(
      { name: 'secret.pdf', data: source },
      [
        { page: 1, xPct: 0, yPct: 0, widthPct: 1, heightPct: 1 },
        { page: 2, xPct: 0, yPct: 0, widthPct: 1, heightPct: 1 },
      ],
      { dpi: 150 },
    );

    const report = await verifyRedaction(redacted, [PHRASE]);
    expect(report.phraseResults).toEqual([{ phrase: PHRASE, foundPages: [] }]);
    // The rebuilt document is created fresh, so catalog attachments do not carry over.
    expect(report.hasAttachments).toBe(false);
    expect(report.attachmentNames).toEqual([]);

    // The unredacted copy still fails with the correct pages.
    const unredacted = await verifyRedaction(source, [PHRASE]);
    expect(unredacted.phraseResults).toEqual([{ phrase: PHRASE, foundPages: [1, 2] }]);
  });

  it('detects JavaScript in Names and an OpenAction in the catalog', async () => {
    const withNamesJavaScript = await PDFDocument.create();
    withNamesJavaScript.addPage([200, 200]);
    const names = PDFDict.withContext(withNamesJavaScript.context);
    names.set(PDFName.of('JavaScript'), PDFString.of('app.alert("NAMES_JS")'));
    withNamesJavaScript.catalog.set(PDFName.of('Names'), names);

    const namesReport = await verifyRedaction(
      await withNamesJavaScript.save({ useObjectStreams: false }),
      [],
    );
    expect(namesReport.hasJavaScript).toBe(true);
    expect(namesReport.phraseResults).toEqual([]);

    const withOpenAction = await PDFDocument.create();
    withOpenAction.addPage([200, 200]);
    const action = PDFDict.withContext(withOpenAction.context);
    action.set(PDFName.of('S'), PDFName.of('JavaScript'));
    action.set(PDFName.of('JS'), PDFString.of('app.alert("OPEN_ACTION")'));
    withOpenAction.catalog.set(
      PDFName.of('OpenAction'),
      withOpenAction.context.register(action),
    );

    const openActionReport = await verifyRedaction(
      await withOpenAction.save({ useObjectStreams: false }),
      [],
    );
    expect(openActionReport.hasJavaScript).toBe(true);
  });

  it('reports a clean file with no phrases, attachments, JavaScript, or metadata', async () => {
    const document = await PDFDocument.create();
    document.addPage([200, 200]);
    // pdf-lib stamps a default Producer/Creator/dates Info dict on save;
    // dropping the trailer Info yields a genuinely metadata-free file.
    document.context.trailerInfo.Info = undefined;

    const report = await verifyRedaction(
      await document.save({ useObjectStreams: false }),
      ['anything at all'],
    );

    expect(report.phraseResults).toEqual([{ phrase: 'anything at all', foundPages: [] }]);
    expect(report.hasAttachments).toBe(false);
    expect(report.hasJavaScript).toBe(false);
    expect(report.hasMetadata).toBe(false);
  });
});
