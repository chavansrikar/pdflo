import { Buffer } from 'node:buffer';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { PdfError } from '@/lib/pdf/errors';
import { pdfToPdfA } from '@/lib/pdf/pdfa';
import { protectPdf } from '@/lib/pdf/protect';
import { unlockPdf } from '@/lib/pdf/unlock';
import type { PdfInput } from '@/types/pdf';

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

/** Builds a small, deterministic fixture PDF with the requested page count. */
async function buildPdf(pageCount = 1): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);

  for (let index = 0; index < pageCount; index += 1) {
    const page = document.addPage([A4_WIDTH, A4_HEIGHT]);
    page.drawText(`Security fixture page ${index + 1}`, {
      x: 72,
      y: A4_HEIGHT - 100,
      size: 20,
      font,
    });
  }

  return document.save();
}

function input(name: string, data: Uint8Array): PdfInput {
  return { name, data };
}

/** Loads bytes with the same library the security modules use. */
async function loadWithCantoo(data: Uint8Array, password?: string) {
  const { PDFDocument: CantooPDFDocument } = await import('@cantoo/pdf-lib');
  return CantooPDFDocument.load(data, password === undefined ? undefined : { password });
}

async function protectFixture(pageCount = 2, password = 'correct-horse') {
  const source = await buildPdf(pageCount);
  const bytes = await protectPdf(input('fixture.pdf', source), {
    userPassword: password,
    ownerPassword: 'owner-secret',
  });
  return { source, bytes };
}

describe('protectPdf', () => {
  it('encrypts with AES-256 and requires the password to open the file', async () => {
    const { source, bytes } = await protectFixture(2);

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(Buffer.from(bytes).equals(Buffer.from(source))).toBe(false);

    const raw = Buffer.from(bytes).toString('latin1');
    expect(raw).toContain('/V 5');
    expect(raw).toContain('/R 6');
    expect(raw).toContain('/AESV3');

    await expect(loadWithCantoo(bytes)).rejects.toThrow(/encrypted|password/i);

    const opened = await loadWithCantoo(bytes, 'correct-horse');
    expect(opened.getPageCount()).toBe(2);
    expect(opened.isEncrypted).toBe(false);
  });

  it('accepts the owner password as well as the open password', async () => {
    const { bytes } = await protectFixture(1);

    const opened = await loadWithCantoo(bytes, 'owner-secret');
    expect(opened.getPageCount()).toBe(1);
  });

  it('maps the four permission checkboxes onto the encryption flags', async () => {
    const source = await buildPdf(1);
    const bytes = await protectPdf(input('fixture.pdf', source), {
      userPassword: 'correct-horse',
      allowPrinting: true,
      allowCopying: false,
      allowModifying: false,
      allowAnnotating: true,
    });

    const match = Buffer.from(bytes).toString('latin1').match(/\/P\s+(-?\d+)/);
    expect(match).not.toBeNull();
    const permissions = Number(match?.[1]);

    expect(permissions & 0b000000000100).toBe(0b000000000100); // printing
    expect(permissions & 0b000000010000).toBe(0); // copying
    expect(permissions & 0b000000001000).toBe(0); // modifying
    expect(permissions & 0b000000100000).toBe(0b000000100000); // annotating
    expect(permissions & 0b001000000000).toBe(0b001000000000); // accessibility stays on
  });

  it('rejects passwords shorter than four characters', async () => {
    const source = await buildPdf(1);

    const error = await protectPdf(input('fixture.pdf', source), { userPassword: 'abc' }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(PdfError);
    expect((error as PdfError).code).toBe('invalid');
    expect((error as Error).message).toMatch(/at least 4 characters/i);
  });

  it('rejects a blank password even when it is long enough', async () => {
    const source = await buildPdf(1);

    await expect(
      protectPdf(input('fixture.pdf', source), { userPassword: '    ' }),
    ).rejects.toThrow(/at least 4 characters|not a space/i);
  });

  it('refuses to re-protect an already encrypted PDF', async () => {
    const { bytes } = await protectFixture(1);

    const error = await protectPdf(input('protected.pdf', bytes), {
      userPassword: 'another-password',
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(PdfError);
    expect((error as PdfError).code).toBe('encrypted');
    expect((error as Error).message).toMatch(/already password-protected/i);
  });
});

describe('unlockPdf', () => {
  it('removes encryption so standard pdf-lib can open the result', async () => {
    const { bytes } = await protectFixture(2);

    const unlocked = await unlockPdf(input('protected.pdf', bytes), 'correct-horse');
    expect(Buffer.from(unlocked).equals(Buffer.from(bytes))).toBe(false);

    const document = await PDFDocument.load(unlocked);
    expect(document.getPageCount()).toBe(2);
  });

  it('returns a clean re-saved copy when the PDF was not encrypted', async () => {
    const source = await buildPdf(1);

    const unlocked = await unlockPdf(input('plain.pdf', source), 'any-password');
    const document = await PDFDocument.load(unlocked);

    expect(document.getPageCount()).toBe(1);
    expect(Buffer.from(unlocked).equals(Buffer.from(source))).toBe(false);
  });

  it('throws a clear PdfError for a wrong password', async () => {
    const { bytes } = await protectFixture(1);

    const error = await unlockPdf(input('protected.pdf', bytes), 'not-the-password').catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(PdfError);
    expect((error as PdfError).code).toBe('encrypted');
    expect((error as Error).message).toBe(
      'That password did not open this PDF. Check it and try again.',
    );
  });
});

describe('pdfToPdfA', () => {
  it('converts to PDF/A-2B by default and writes the conformance metadata', async () => {
    const source = await buildPdf(1);

    const result = await pdfToPdfA(input('fixture.pdf', source));

    expect(result.bytes).toBeInstanceOf(Uint8Array);
    expect(Buffer.from(result.bytes).equals(Buffer.from(source))).toBe(false);

    const raw = Buffer.from(result.bytes).toString('latin1');
    expect(raw).toContain('<pdfaid:part>2</pdfaid:part>');
    expect(raw).toContain('<pdfaid:conformance>B</pdfaid:conformance>');
    expect(raw).toContain('/OutputIntents');
    expect(raw).toContain('/Metadata');

    expect(result.note).toMatch(/validator/i);
    expect(result.note).toMatch(/keep the original/i);

    const document = await PDFDocument.load(result.bytes);
    expect(document.getPageCount()).toBe(1);
  });

  it('converts to PDF/A-3B when requested', async () => {
    const source = await buildPdf(1);

    const result = await pdfToPdfA(input('fixture.pdf', source), '3B');
    const raw = Buffer.from(result.bytes).toString('latin1');

    expect(raw).toContain('<pdfaid:part>3</pdfaid:part>');
    expect(raw).toContain('<pdfaid:conformance>B</pdfaid:conformance>');

    const document = await PDFDocument.load(result.bytes);
    expect(document.getPageCount()).toBe(1);
  });

  it('rejects an encrypted PDF with an actionable error', async () => {
    const { bytes } = await protectFixture(1);

    const error = await pdfToPdfA(input('protected.pdf', bytes)).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(PdfError);
    expect((error as PdfError).code).toBe('encrypted');
    expect((error as Error).message).toMatch(/unlock it first/i);
  });
});
