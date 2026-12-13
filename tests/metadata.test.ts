import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  metadataChanged,
  parseKeywords,
  readPdfMetadata,
  writePdfMetadata,
  type PdfMetadataFields,
} from '@/lib/pdf/metadata';
import type { PdfInput } from '@/types/pdf';

async function buildPdf(withMetadata = false): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.addPage([595.28, 841.89]);
  document.addPage([595.28, 841.89]);
  if (withMetadata) {
    document.setTitle('Quarterly report');
    document.setAuthor('Ada Lovelace');
    document.setSubject('Finance');
    document.setKeywords(['finance', 'quarterly']);
    document.setCreator('Writer 3000');
    document.setProducer('Printer 4000');
    document.setCreationDate(new Date('2024-01-02T03:04:05Z'));
    document.setModificationDate(new Date('2024-02-03T04:05:06Z'));
  } else {
    document.context.trailerInfo.Info = undefined;
  }
  return document.save();
}

function input(data: Uint8Array): PdfInput {
  return { name: 'report.pdf', data };
}

const EMPTY_FIELDS: PdfMetadataFields = {
  title: '',
  author: '',
  subject: '',
  keywords: '',
  creator: '',
  producer: '',
};

describe('parseKeywords', () => {
  it('splits on commas, semicolons, and newlines and trims entries', () => {
    expect(parseKeywords(' finance, quarterly; invoices\n2024 ')).toEqual([
      'finance',
      'quarterly',
      'invoices',
      '2024',
    ]);
  });

  it('drops blanks and duplicate entries regardless of case', () => {
    expect(parseKeywords('Invoice, , invoice, INVOICE; receipt')).toEqual(['Invoice', 'receipt']);
  });

  it('returns an empty list for an empty string', () => {
    expect(parseKeywords('   ')).toEqual([]);
  });
});

describe('readPdfMetadata', () => {
  it('reads the Info dictionary and dates', async () => {
    const metadata = await readPdfMetadata(await buildPdf(true));
    expect(metadata).toMatchObject({
      title: 'Quarterly report',
      author: 'Ada Lovelace',
      subject: 'Finance',
      keywords: 'finance quarterly',
      creator: 'Writer 3000',
      producer: 'Printer 4000',
    });
    expect(metadata.creationDate?.toISOString()).toBe('2024-01-02T03:04:05.000Z');
    expect(metadata.modificationDate?.toISOString()).toBe('2024-02-03T04:05:06.000Z');
  });

  it('returns empty strings and null dates when the PDF has no metadata', async () => {
    const metadata = await readPdfMetadata(await buildPdf());
    expect(metadata).toEqual({
      ...EMPTY_FIELDS,
      creationDate: null,
      modificationDate: null,
    });
  });
});

describe('writePdfMetadata', () => {
  it('writes every field and preserves page count and creation date', async () => {
    const source = await buildPdf(true);
    const output = await writePdfMetadata(input(source), {
      title: '  Annual report  ',
      author: 'Grace Hopper',
      subject: 'Operations',
      keywords: 'annual, report; operations',
      creator: 'PDFNest',
      producer: 'pdf-lib',
      touchModificationDate: false,
    });

    const metadata = await readPdfMetadata(output);
    expect(metadata).toMatchObject({
      title: 'Annual report',
      author: 'Grace Hopper',
      subject: 'Operations',
      keywords: 'annual, report, operations',
      creator: 'PDFNest',
      producer: 'pdf-lib',
    });
    expect(metadata.creationDate?.toISOString()).toBe('2024-01-02T03:04:05.000Z');
    expect(metadata.modificationDate?.toISOString()).toBe('2024-02-03T04:05:06.000Z');

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(2);
  });

  it('clears fields when the form values are empty', async () => {
    const output = await writePdfMetadata(input(await buildPdf(true)), {
      ...EMPTY_FIELDS,
      touchModificationDate: false,
    });
    const metadata = await readPdfMetadata(output);
    expect(metadata).toMatchObject(EMPTY_FIELDS);
  });

  it('updates the modification date only when asked', async () => {
    const source = await buildPdf(true);
    const untouched = await readPdfMetadata(
      await writePdfMetadata(input(source), {
        ...EMPTY_FIELDS,
        touchModificationDate: false,
      }),
    );
    expect(untouched.modificationDate?.toISOString()).toBe('2024-02-03T04:05:06.000Z');

    const before = Date.now();
    const touched = await readPdfMetadata(
      await writePdfMetadata(input(source), {
        ...EMPTY_FIELDS,
        touchModificationDate: true,
      }),
    );
    expect(touched.modificationDate?.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('removes an existing XMP metadata stream', async () => {
    const source = await buildPdf(true);
    const document = await PDFDocument.load(source);
    document.catalog.set(
      PDFName.of('Metadata'),
      PDFRawStream.of(
        document.context.obj({ Type: 'Metadata', Subtype: 'XML' }),
        new TextEncoder().encode('<x:xmpmeta/>'),
      ),
    );
    const withXmp = await document.save();
    const output = await writePdfMetadata(input(withXmp), {
      ...EMPTY_FIELDS,
      touchModificationDate: false,
    });
    const saved = await PDFDocument.load(output);
    expect(saved.catalog.has(PDFName.of('Metadata'))).toBe(false);
  });

  it('prunes the removed XMP stream so its secret bytes do not survive', async () => {
    const source = await buildPdf(true);
    const document = await PDFDocument.load(source);
    const xmp = PDFRawStream.of(
      document.context.obj({ Type: 'Metadata', Subtype: 'XML' }),
      new TextEncoder().encode('<x:xmpmeta>SECRET_XMP_BYTES_XYZ</x:xmpmeta>'),
    );
    document.catalog.set(PDFName.of('Metadata'), document.context.register(xmp));
    const withXmp = await document.save({ useObjectStreams: false });
    expect(new TextDecoder('latin1').decode(withXmp)).toContain('SECRET_XMP_BYTES_XYZ');

    const output = await writePdfMetadata(input(withXmp), {
      ...EMPTY_FIELDS,
      touchModificationDate: false,
    });
    // The catalog entry is deleted by writePdfMetadata; the prune must also
    // delete the orphaned stream object pdf-lib would otherwise serialize.
    expect(new TextDecoder('latin1').decode(output)).not.toContain('SECRET_XMP_BYTES_XYZ');
    const saved = await PDFDocument.load(output);
    expect(saved.catalog.has(PDFName.of('Metadata'))).toBe(false);
    expect(saved.getPageCount()).toBe(2);
  });
});

describe('metadataChanged', () => {
  it('detects edits and treats a null original as unchanged', () => {
    const original = { ...EMPTY_FIELDS, title: 'Old' };
    expect(metadataChanged(original, { ...EMPTY_FIELDS, title: 'Old' })).toBe(false);
    expect(metadataChanged(original, { ...EMPTY_FIELDS, title: 'New' })).toBe(true);
    expect(metadataChanged(null, { ...EMPTY_FIELDS, title: 'New' })).toBe(false);
  });
});
