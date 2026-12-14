import { PDFDocument, PDFName, PDFRawStream, PDFString, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { getPdfInfo, pdfInfoToJson, type PdfInfo, type PdfInfoCheck } from '@/lib/pdf/info';
import type { PdfInput } from '@/types/pdf';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';

type FixtureOptions = {
  title?: string;
  language?: string;
  tagged?: boolean;
  withText?: boolean;
  secondPageSize?: [number, number];
  withImage?: boolean;
  pdfA?: boolean;
};

async function buildPdf(options: FixtureOptions = {}): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const page = document.addPage([595, 842]);

  if (options.withText ?? true) {
    const font = await document.embedFont(StandardFonts.Helvetica);
    page.drawText('Hello from PDFNest', { x: 50, y: 700, size: 18, font });
  }
  if (options.withImage) {
    const png = await document.embedPng(Buffer.from(TINY_PNG_BASE64, 'base64'));
    page.drawImage(png, { x: 50, y: 600, width: 20, height: 20 });
  }
  if (options.secondPageSize) {
    document.addPage(options.secondPageSize);
  }

  if (options.title) document.setTitle(options.title);
  if (options.language) {
    document.catalog.set(PDFName.of('Lang'), PDFString.of(options.language));
  }
  if (options.tagged) {
    document.catalog.set(PDFName.of('MarkInfo'), document.context.obj({ Marked: true }));
  }
  if (options.pdfA) {
    const xmp = PDFRawStream.of(
      document.context.obj({ Type: 'Metadata', Subtype: 'XML' }),
      new TextEncoder().encode(
        '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
          '<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">' +
          '<pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance>' +
          '</rdf:Description></rdf:RDF></x:xmpmeta>',
      ),
    );
    document.catalog.set(PDFName.of('Metadata'), document.context.register(xmp));
  }

  return document.save({ useObjectStreams: false });
}

function input(data: Uint8Array): PdfInput {
  return { name: 'fixture.pdf', data };
}

function checkById(info: PdfInfo, idFragment: string): PdfInfoCheck {
  const found = info.checks.find((check) => check.id.includes(idFragment));
  expect(found, `expected a check whose id includes "${idFragment}"`).toBeDefined();
  return found as PdfInfoCheck;
}

describe('getPdfInfo checks', () => {
  it('reports warn for a plain untitled, unlabelled, untagged PDF and passes text/encryption', async () => {
    const info = await getPdfInfo(input(await buildPdf()));

    expect(info.checks.length).toBeGreaterThanOrEqual(8);
    expect(checkById(info, 'title').status).toBe('warn');
    expect(checkById(info, 'tagged').status).toBe('warn');
    expect(['warn', 'unknown']).toContain(checkById(info, 'language').status);
    expect(checkById(info, 'text').status).toBe('pass');
    expect(checkById(info, 'encrypt').status).toBe('pass');
    expect(['warn', 'unknown']).toContain(checkById(info, 'pdf-a').status);
    expect(checkById(info, 'page').status).toBe('pass');
    // Existing fields stay untouched alongside the new checks.
    expect(info.title).toBe('');
    expect(info.encrypted).toBe(false);
    expect(info.pageCount).toBe(1);
  });

  it('passes title, language, and tagged when the catalog/metadata provide them', async () => {
    const info = await getPdfInfo(
      input(await buildPdf({ title: 'Annual Report', language: 'en-GB', tagged: true })),
    );

    expect(checkById(info, 'title').status).toBe('pass');
    const language = checkById(info, 'language');
    expect(language.status).toBe('pass');
    expect(language.detail).toContain('en-GB');
    expect(checkById(info, 'tagged').status).toBe('pass');
  });

  it('detects a PDF/A XMP marker, mixed page sizes, and images without alt text', async () => {
    const info = await getPdfInfo(
      input(await buildPdf({ pdfA: true, secondPageSize: [420, 595], withImage: true })),
    );

    expect(checkById(info, 'pdf-a').status).toBe('pass');
    expect(checkById(info, 'page').status).toBe('warn');
    expect(checkById(info, 'page').detail).toMatch(/mixed/i);

    const images = checkById(info, 'image');
    // Exploratory count: an embedded image with no annotation /Alt entries.
    expect(['warn', 'unknown']).toContain(images.status);
    expect(images.detail.toLowerCase()).toContain('image');
    expect(images.detail.toLowerCase()).toMatch(/exploratory|proxy/);
  });

  it('includes the checks in the downloaded JSON report', async () => {
    const info = await getPdfInfo(input(await buildPdf({ title: 'JSON Check' })));
    const parsed = JSON.parse(pdfInfoToJson(info)) as PdfInfo;

    expect(Array.isArray(parsed.checks)).toBe(true);
    expect(parsed.checks).toHaveLength(info.checks.length);
    expect(parsed.title).toBe('JSON Check');
    expect(checkById(parsed, 'title').status).toBe('pass');
  });

  it('warns on text presence for a blank page with no drawn text', async () => {
    const info = await getPdfInfo(input(await buildPdf({ withText: false })));
    expect(['warn', 'fail', 'unknown']).toContain(checkById(info, 'text').status);
    expect(checkById(info, 'text').status).not.toBe('pass');
  });
});
