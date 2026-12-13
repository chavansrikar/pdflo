import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFString,
  StandardFonts,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { pruneUnreachableObjects } from '@/lib/pdf/io';
import { sanitizePdf, type SanitizeOptions } from '@/lib/pdf/transform';

const ALL: SanitizeOptions = { annotations: true, attachments: true, outlines: true, forms: true };

function latin1(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes);
}

/**
 * A PDF carrying secrets in places the sanitizer must unlink: a custom Info
 * entry and an XMP stream (both stored as plain bytes, so a raw-byte search
 * is meaningful), plus an embedded attachment. The title is stored hex
 * encoded by pdf-lib, so it is asserted via reload instead of raw text.
 */
async function buildSecretPdf(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const page = document.addPage([200, 300]);
  page.drawText('visible content', { x: 20, y: 250, size: 14, font });

  document.setTitle('SECRET_TITLE_XYZ');
  document.setAuthor('SECRET_AUTHOR_XYZ');
  (document as unknown as { getInfoDict(): PDFDict }).getInfoDict().set(
    PDFName.of('CustomSecret'),
    PDFString.of('SECRET_CUSTOM_XYZ'),
  );

  const xmp = PDFRawStream.of(
    document.context.obj({ Type: 'Metadata', Subtype: 'XML' }),
    new TextEncoder().encode('<x:xmpmeta>SECRET_XMP_XYZ</x:xmpmeta>'),
  );
  document.catalog.set(PDFName.of('Metadata'), document.context.register(xmp));

  await document.attach(new TextEncoder().encode('SECRET_ATTACH_XYZ'), 'SECRETNAME.txt');

  return document.save({ useObjectStreams: false });
}

describe('sanitizePdf byte-level removal', () => {
  it('leaves no recoverable secret bytes in the output', async () => {
    const source = await buildSecretPdf();
    const before = latin1(source);
    // Sanity: the secrets really are in the input as plain bytes.
    expect(before).toContain('SECRET_CUSTOM_XYZ');
    expect(before).toContain('SECRET_XMP_XYZ');
    expect(before).toContain('SECRETNAME.txt');

    const output = await sanitizePdf({ name: 'secret.pdf', data: source }, ALL);
    const after = latin1(output);
    expect(after).not.toContain('SECRET_CUSTOM_XYZ');
    expect(after).not.toContain('SECRET_XMP_XYZ');
    expect(after).not.toContain('SECRETNAME.txt');
    expect(after).not.toContain('SECRET_ATTACH_XYZ');

    const document = await PDFDocument.load(output);
    expect(document.getPageCount()).toBe(1);
    expect(document.getTitle()).toBe('');
    expect(document.getAuthor()).toBe('');
    expect(document.catalog.has(PDFName.of('Metadata'))).toBe(false);
    const names = document.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
    expect(names?.has(PDFName.of('EmbeddedFiles')) ?? false).toBe(false);
  });

  it('strips annotation and page JavaScript actions', async () => {
    const document = await PDFDocument.create();
    const page = document.addPage([200, 300]);

    const action = PDFDict.withContext(document.context);
    action.set(PDFName.of('S'), PDFName.of('JavaScript'));
    action.set(PDFName.of('JS'), PDFString.of('ANNOT_JS_SECRET_XYZ'));
    const annot = PDFDict.withContext(document.context);
    annot.set(PDFName.of('Type'), PDFName.of('Annot'));
    annot.set(PDFName.of('Subtype'), PDFName.of('Text'));
    annot.set(PDFName.of('Contents'), PDFString.of('ANNOT_TEXT_XYZ'));
    annot.set(PDFName.of('A'), document.context.register(action));
    const annots = PDFArray.withContext(document.context);
    annots.push(document.context.register(annot));
    page.node.set(PDFName.of('Annots'), annots);

    const pageAction = PDFDict.withContext(document.context);
    pageAction.set(PDFName.of('JS'), PDFString.of('PAGE_AA_SECRET_XYZ'));
    page.node.set(PDFName.of('AA'), document.context.register(pageAction));

    const names = PDFDict.withContext(document.context);
    names.set(PDFName.of('JavaScript'), PDFString.of('NAMES_JS_SECRET_XYZ'));
    document.catalog.set(PDFName.of('Names'), names);

    const source = await document.save({ useObjectStreams: false });
    expect(latin1(source)).toContain('ANNOT_JS_SECRET_XYZ');
    expect(latin1(source)).toContain('PAGE_AA_SECRET_XYZ');

    // Annotations removed: annot, its action, page AA and Names/JavaScript —
    // and every orphaned object behind them — must be gone.
    const removed = await sanitizePdf({ name: 'annot.pdf', data: source }, ALL);
    const removedText = latin1(removed);
    expect(removedText).not.toContain('ANNOT_JS_SECRET_XYZ');
    expect(removedText).not.toContain('ANNOT_TEXT_XYZ');
    expect(removedText).not.toContain('PAGE_AA_SECRET_XYZ');
    expect(removedText).not.toContain('NAMES_JS_SECRET_XYZ');

    // Annotations kept (and forms, which would also delete them, off): the
    // note text stays, the JS actions do not.
    const kept = await sanitizePdf(
      { name: 'annot.pdf', data: source },
      { ...ALL, annotations: false, forms: false },
    );
    const keptText = latin1(kept);
    expect(keptText).toContain('ANNOT_TEXT_XYZ');
    expect(keptText).not.toContain('ANNOT_JS_SECRET_XYZ');
    expect(keptText).not.toContain('PAGE_AA_SECRET_XYZ');
  });
});

describe('pruneUnreachableObjects', () => {
  it('deletes indirect objects that are no longer reachable', async () => {
    const document = await PDFDocument.create();
    document.addPage([200, 300]);
    const orphan = PDFDict.withContext(document.context);
    orphan.set(PDFName.of('Secret'), PDFString.of('ORPHAN_SECRET_XYZ'));
    document.context.register(orphan);

    expect(pruneUnreachableObjects(document)).toBeGreaterThanOrEqual(1);

    const bytes = await document.save({ useObjectStreams: false });
    expect(latin1(bytes)).not.toContain('ORPHAN_SECRET_XYZ');
    // Reachable content survives the prune.
    const reloaded = await PDFDocument.load(bytes);
    expect(reloaded.getPageCount()).toBe(1);
  });

  it('keeps the trailer Info dictionary when it is still referenced', async () => {
    const document = await PDFDocument.create();
    document.addPage([200, 300]);
    document.setTitle('Reachable title');
    pruneUnreachableObjects(document);
    const bytes = await document.save({ useObjectStreams: false });
    const reloaded = await PDFDocument.load(bytes);
    expect(reloaded.getTitle()).toBe('Reachable title');
  });
});
