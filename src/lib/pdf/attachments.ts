import type { PDFDict, PDFDocument, PDFStream } from 'pdf-lib';
import type { NamedBytes, PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { safeBaseName } from '@/lib/format';
import { PdfError } from './errors';
import { loadPdf, pruneUnreachableObjects, sealPdf } from './io';

/**
 * Document-level embedded files (PDF attachments) via the catalog
 * `/Names → /EmbeddedFiles` name tree. Page-level file-attachment
 * annotations are intentionally out of scope and stated in the UI copy.
 */

export type AttachmentInfo = {
  name: string;
  size: number;
  mimeType: string;
};

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const MAX_ATTACHMENTS = 50;

/** Runtime pdf-lib classes the sync helpers below need, passed in by callers. */
type AttachmentLib = Pick<
  Awaited<ReturnType<typeof loadPdfLib>>,
  'PDFArray' | 'PDFDict' | 'PDFHexString' | 'PDFName' | 'PDFNumber' | 'PDFStream' | 'PDFString'
>;

function embeddedFilesDict(document: PDFDocument, pdfLib: AttachmentLib): PDFDict | undefined {
  const { PDFDict, PDFName } = pdfLib;
  const names = document.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
  return names?.lookupMaybe(PDFName.of('EmbeddedFiles'), PDFDict);
}

function filespecStream(
  document: PDFDocument,
  fileSpec: PDFDict,
  pdfLib: AttachmentLib,
): PDFStream | undefined {
  const { PDFDict, PDFName, PDFStream } = pdfLib;
  const ef = document.context.lookup(fileSpec.get(PDFName.of('EF')));
  if (!(ef instanceof PDFDict)) return undefined;
  const resolved = document.context.lookup(ef.get(PDFName.of('F')) ?? ef.get(PDFName.of('UF')));
  return resolved instanceof PDFStream ? resolved : undefined;
}

/** Decodes an embedded-file stream (FlateDecode via the native zlib decoder). */
export async function decodeEmbeddedStream(stream: PDFStream): Promise<Uint8Array> {
  const { PDFArray, PDFName } = await loadPdfLib();
  const raw = stream.getContents();
  const filter = stream.dict.lookup(PDFName.of('Filter'));
  const isFlate =
    filter instanceof PDFName
      ? filter.decodeText() === 'FlateDecode'
      : filter instanceof PDFArray &&
        filter.asArray().some((entry) => entry instanceof PDFName && entry.decodeText() === 'FlateDecode');
  if (!isFlate) return raw;
  const copied = new Uint8Array(raw.byteLength);
  copied.set(raw);
  const reader = new Blob([copied.buffer as ArrayBuffer])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'))
    .getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function filespecInfo(
  document: PDFDocument,
  name: string,
  fileSpec: PDFDict,
  pdfLib: AttachmentLib,
): AttachmentInfo {
  const { PDFDict, PDFName, PDFNumber } = pdfLib;
  const stream = filespecStream(document, fileSpec, pdfLib);
  let size = 0;
  let mimeType = '';
  if (stream) {
    const params = stream.dict.lookupMaybe(PDFName.of('Params'), PDFDict);
    const declared = params?.get(PDFName.of('Size'));
    size = declared instanceof PDFNumber ? Math.max(0, Math.round(declared.asNumber())) : stream.getContents().length;
    const subtype = stream.dict.get(PDFName.of('Subtype'));
    if (subtype instanceof PDFName) {
      // Subtype is the MIME type as a PDF name (slashes are #2F-escaped in the
      // raw form and decoded by decodeText, e.g. "text/plain").
      mimeType = subtype.decodeText().replace(/^\//, '');
    }
  }
  return { name, size, mimeType };
}

/** Lists catalog-level embedded files without extracting their bytes. */
export async function listAttachments(input: PdfInput): Promise<AttachmentInfo[]> {
  const pdfLib = await loadPdfLib();
  const { PDFArray, PDFDict, PDFHexString, PDFName, PDFString } = pdfLib;
  const document = await loadPdf(input.data);
  const dict = embeddedFilesDict(document, pdfLib);
  const namesArray = dict?.lookupMaybe(PDFName.of('Names'), PDFArray);
  if (!namesArray) return [];

  const out: AttachmentInfo[] = [];
  for (let index = 0; index + 1 < namesArray.size(); index += 2) {
    const key = document.context.lookup(namesArray.get(index));
    const spec = document.context.lookup(namesArray.get(index + 1));
    if (!(key instanceof PDFString || key instanceof PDFHexString) || !(spec instanceof PDFDict)) continue;
    out.push(filespecInfo(document, key.decodeText(), spec, pdfLib));
  }
  return out;
}

/** Extracts every embedded file with its original bytes. */
export async function extractAttachments(input: PdfInput): Promise<NamedBytes[]> {
  const pdfLib = await loadPdfLib();
  const { PDFArray, PDFDict, PDFHexString, PDFName, PDFString } = pdfLib;
  const document = await loadPdf(input.data);
  const dict = embeddedFilesDict(document, pdfLib);
  const namesArray = dict?.lookupMaybe(PDFName.of('Names'), PDFArray);
  if (!namesArray) {
    throw new PdfError('This PDF has no embedded files to extract.', 'empty');
  }

  const used = new Set<string>();
  const outputs: NamedBytes[] = [];
  for (let index = 0; index + 1 < namesArray.size(); index += 2) {
    const key = document.context.lookup(namesArray.get(index));
    const spec = document.context.lookup(namesArray.get(index + 1));
    if (!(key instanceof PDFString || key instanceof PDFHexString) || !(spec instanceof PDFDict)) continue;
    const stream = filespecStream(document, spec, pdfLib);
    if (!stream) continue;
    let name = key.decodeText().replace(/[\\/:*?"<>|]/g, '_') || 'attachment';
    let candidate = name;
    let counter = 2;
    while (used.has(candidate)) {
      const dot = name.lastIndexOf('.');
      candidate = dot > 0 ? `${name.slice(0, dot)}-${counter}${name.slice(dot)}` : `${name}-${counter}`;
      counter += 1;
    }
    used.add(candidate);
    outputs.push({ name: candidate, data: await decodeEmbeddedStream(stream) });
  }
  if (!outputs.length) throw new PdfError('This PDF has no embedded files to extract.', 'empty');
  return outputs;
}

export type EmbedAttachmentFile = NamedBytes & { mimeType?: string };

function dedupeAttachmentName(name: string, taken: Set<string>): string {
  if (!taken.has(name)) {
    taken.add(name);
    return name;
  }
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : '';
  let counter = 2;
  let candidate = `${base}-${counter}${extension}`;
  while (taken.has(candidate)) {
    counter += 1;
    candidate = `${base}-${counter}${extension}`;
  }
  taken.add(candidate);
  return candidate;
}

/** Embeds files at document level. Duplicate names are renamed with -2, -3… */
export async function embedAttachments(input: PdfInput, files: EmbedAttachmentFile[]): Promise<Uint8Array> {
  if (!files.length) throw new PdfError('Choose at least one file to embed.', 'empty');
  if (files.length > MAX_ATTACHMENTS) throw new RangeError(`Embed ${MAX_ATTACHMENTS} files or fewer at a time.`);
  for (const file of files) {
    if (file.data.length === 0) throw new PdfError(`"${file.name}" is empty.`, 'empty');
    if (file.data.length > MAX_ATTACHMENT_BYTES) {
      throw new RangeError(`"${file.name}" is larger than the 25 MB per-file limit.`);
    }
  }

  const document = await loadPdf(input.data);
  const taken = new Set((await listAttachments(input)).map((item) => item.name));
  for (const file of files) {
    document.attach(file.data, dedupeAttachmentName(file.name, taken), {
      mimeType: file.mimeType || 'application/octet-stream',
      description: `Embedded with PDFNest`,
    });
  }
  return sealPdf(document, `${safeBaseName(input.name)} — with attachments`);
}

/**
 * Removes selected embedded files and prunes their bytes from the output so
 * they are genuinely absent, not merely unlinked.
 */
export async function removeAttachments(input: PdfInput, names: string[]): Promise<Uint8Array> {
  if (!names.length) throw new PdfError('Choose at least one embedded file to remove.', 'empty');
  const pdfLib = await loadPdfLib();
  const { PDFArray, PDFHexString, PDFName, PDFString } = pdfLib;
  const document = await loadPdf(input.data);
  const dict = embeddedFilesDict(document, pdfLib);
  const namesArray = dict?.lookupMaybe(PDFName.of('Names'), PDFArray);
  if (!dict || !namesArray) throw new PdfError('This PDF has no embedded files.', 'empty');

  const remove = new Set(names);
  const kept: unknown[] = [];
  let removed = 0;
  for (let index = 0; index + 1 < namesArray.size(); index += 2) {
    const key = document.context.lookup(namesArray.get(index));
    const name = key instanceof PDFString || key instanceof PDFHexString ? key.decodeText() : '';
    if (remove.has(name)) {
      removed += 1;
    } else {
      kept.push(namesArray.get(index), namesArray.get(index + 1));
    }
  }
  if (!removed) throw new PdfError('None of the selected files are embedded in this PDF.', 'invalid');

  if (!kept.length) {
    dict.delete(PDFName.of('Names'));
  } else {
    dict.set(PDFName.of('Names'), document.context.obj(kept as never));
  }

  await pruneUnreachableObjects(document);
  return document.save({ useObjectStreams: false });
}
