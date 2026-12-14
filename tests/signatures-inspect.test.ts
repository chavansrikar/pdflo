import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  coversWholeFile,
  inspectSignatures,
  parsePdfDate,
  signaturesToJson,
} from '@/lib/pdf/signatures-inspect';
import type { PdfInput } from '@/types/pdf';

async function unsignedPdf(): Promise<PdfInput> {
  const doc = await PDFDocument.create();
  doc.addPage([595, 842]);
  return { name: 'unsigned.pdf', data: await doc.save({ useObjectStreams: false }) };
}

/**
 * pdf-lib cannot create signature fields, so this hand-builds one: a /Sig
 * AcroForm field whose /V points at a fake signature dictionary. The
 * /Contents bytes are not a real PKCS#7 blob — enough for structure checks.
 */
async function fakeSignedPdf(options: {
  byteRange?: [number, number, number, number];
  contentsHex?: string;
  withValue?: boolean;
  docMdp?: boolean;
  fieldOnly?: boolean;
}): Promise<PdfInput> {
  const doc = await PDFDocument.create();
  doc.addPage([595, 842]);
  const context = doc.context;

  const sigDict = PDFDict.withContext(context);
  sigDict.set(PDFName.of('Type'), PDFName.of('Sig'));
  sigDict.set(PDFName.of('Filter'), PDFName.of('Adobe.PPKLite'));
  sigDict.set(PDFName.of('SubFilter'), PDFName.of('adbe.pkcs7.detached'));
  const byteRange = PDFArray.withContext(context);
  for (const value of options.byteRange ?? [0, 100, 200, 300]) {
    byteRange.push(PDFNumber.of(value));
  }
  sigDict.set(PDFName.of('ByteRange'), byteRange);
  sigDict.set(
    PDFName.of('Contents'),
    PDFHexString.of(options.contentsHex ?? '00FF10'),
  );
  sigDict.set(PDFName.of('M'), PDFString.of("D:20240101120000+02'00'"));
  sigDict.set(PDFName.of('Name'), PDFString.of('Ada Example'));
  sigDict.set(PDFName.of('Reason'), PDFString.of('Approval'));
  sigDict.set(PDFName.of('Location'), PDFString.of('Office'));
  sigDict.set(PDFName.of('ContactInfo'), PDFString.of('ada@example.com'));
  const sigRef = context.register(sigDict);

  if (!options.fieldOnly) {
    const field = PDFDict.withContext(context);
    field.set(PDFName.of('FT'), PDFName.of('Sig'));
    field.set(PDFName.of('T'), PDFString.of('Signature1'));
    if (options.withValue !== false) field.set(PDFName.of('V'), sigRef);
    const fieldRef = context.register(field);
    doc.getForm().acroForm.addField(fieldRef);
  }

  if (options.docMdp) {
    const perms = PDFDict.withContext(context);
    perms.set(PDFName.of('DocMDP'), sigRef);
    doc.catalog.set(PDFName.of('Perms'), context.register(perms));
  }

  const data = await doc.save({ useObjectStreams: false });
  return { name: 'signed.pdf', data };
}

describe('parsePdfDate', () => {
  it('parses Z, offset, and partial PDF dates', () => {
    expect(parsePdfDate('D:20240101120000Z')?.toISOString()).toBe('2024-01-01T12:00:00.000Z');
    expect(parsePdfDate("D:20240101120000+02'00'")?.toISOString()).toBe(
      '2024-01-01T10:00:00.000Z',
    );
    expect(parsePdfDate("D:20240101120000-05'00'")?.toISOString()).toBe(
      '2024-01-01T17:00:00.000Z',
    );
    expect(parsePdfDate("D:20240101120000+05'30'")?.toISOString()).toBe(
      '2024-01-01T06:30:00.000Z',
    );
    expect(parsePdfDate('D:20240101')?.toISOString()).toBe('2024-01-01T00:00:00.000Z');
    expect(parsePdfDate('D:2024')?.toISOString()).toBe('2024-01-01T00:00:00.000Z');
    expect(parsePdfDate('20240101120000Z')?.toISOString()).toBe('2024-01-01T12:00:00.000Z');
    expect(parsePdfDate('D:20240101120000')?.toISOString()).toBe('2024-01-01T12:00:00.000Z');
  });

  it('rejects empty and out-of-range dates', () => {
    expect(parsePdfDate('')).toBeNull();
    expect(parsePdfDate(null)).toBeNull();
    expect(parsePdfDate(undefined)).toBeNull();
    expect(parsePdfDate('not a date')).toBeNull();
    expect(parsePdfDate('D:20241301120000Z')).toBeNull();
    expect(parsePdfDate('D:20240230120000Z')).toBeNull();
    expect(parsePdfDate('D:20240101250000Z')).toBeNull();
  });
});

describe('coversWholeFile', () => {
  it('requires byte 0 through the exact end of file', () => {
    expect(coversWholeFile([0, 100, 200, 300], 500)).toBe(true);
    expect(coversWholeFile([0, 100, 200, 299], 500)).toBe(false);
    expect(coversWholeFile([10, 100, 200, 300], 500)).toBe(false);
    expect(coversWholeFile([0, 200, 150, 350], 500)).toBe(false);
    expect(coversWholeFile([0, 100, 200, 300], 501)).toBe(false);
  });

  it('rejects malformed ranges', () => {
    expect(coversWholeFile(null, 500)).toBe(false);
    expect(coversWholeFile(undefined, 500)).toBe(false);
    expect(coversWholeFile([0, 100, 200], 500)).toBe(false);
    expect(coversWholeFile([0, 100.5, 200, 300], 500)).toBe(false);
    expect(coversWholeFile([0, 100, 200, 300], 0)).toBe(false);
  });
});

describe('inspectSignatures', () => {
  it('returns an empty list for an unsigned PDF', async () => {
    await expect(inspectSignatures(await unsignedPdf())).resolves.toEqual([]);
  });

  it('reads a hand-built signature field and its DocMDP marker', async () => {
    const signatures = await inspectSignatures(await fakeSignedPdf({ docMdp: true }));
    expect(signatures).toHaveLength(1);
    expect(signatures[0]).toMatchObject({
      fieldName: 'Signature1',
      signed: true,
      filter: 'Adobe.PPKLite',
      subFilter: 'adbe.pkcs7.detached',
      byteRange: [0, 100, 200, 300],
      contentsLength: 3,
      signerCertificatePresent: true,
      signerName: 'Ada Example',
      signedAt: '2024-01-01T10:00:00.000Z',
      reason: 'Approval',
      location: 'Office',
      contactInfo: 'ada@example.com',
      coversWholeFile: false,
      isDocMdp: true,
    });
  });

  it('reports whole-file coverage when the byte range ends at EOF', async () => {
    // First save measures the file; the same-length digits keep it stable.
    const probe = await fakeSignedPdf({ byteRange: [0, 100, 200, 9999] });
    const last = probe.data.byteLength - 200;
    const input = await fakeSignedPdf({ byteRange: [0, 100, 200, last] });
    expect(input.data.byteLength).toBe(probe.data.byteLength);

    const signatures = await inspectSignatures(input);
    expect(signatures).toHaveLength(1);
    expect(signatures[0]!.coversWholeFile).toBe(true);
    expect(signatures[0]!.isDocMdp).toBe(false);
  });

  it('lists an unsigned signature field with no signature dictionary', async () => {
    const signatures = await inspectSignatures(
      await fakeSignedPdf({ withValue: false }),
    );
    expect(signatures).toHaveLength(1);
    expect(signatures[0]).toMatchObject({
      fieldName: 'Signature1',
      signed: false,
      filter: null,
      byteRange: null,
      contentsLength: 0,
      signerCertificatePresent: false,
      signedAt: null,
      coversWholeFile: false,
    });
  });

  it('treats an all-zero Contents placeholder as no signature contents', async () => {
    const signatures = await inspectSignatures(
      await fakeSignedPdf({ contentsHex: '0000' }),
    );
    expect(signatures[0]!.signerCertificatePresent).toBe(false);
    expect(signatures[0]!.contentsLength).toBe(2);
  });

  it('surfaces a DocMDP signature that no field references', async () => {
    const signatures = await inspectSignatures(
      await fakeSignedPdf({ docMdp: true, fieldOnly: true }),
    );
    expect(signatures).toHaveLength(1);
    expect(signatures[0]).toMatchObject({
      fieldName: '',
      signed: true,
      isDocMdp: true,
      signerCertificatePresent: true,
    });
  });

  it('rejects an empty file', async () => {
    await expect(
      inspectSignatures({ name: 'x.pdf', data: new Uint8Array(0) }),
    ).rejects.toThrow(/empty/);
  });
});

describe('signaturesToJson', () => {
  it('includes the file name, the non-cryptographic note, and the list', async () => {
    const signatures = await inspectSignatures(await fakeSignedPdf({}));
    const parsed = JSON.parse(signaturesToJson('signed.pdf', signatures));
    expect(parsed.fileName).toBe('signed.pdf');
    expect(parsed.note).toMatch(/cryptographic validity was not checked/);
    expect(parsed.signatures).toHaveLength(1);
    expect(parsed.signatures[0].fieldName).toBe('Signature1');
  });
});
