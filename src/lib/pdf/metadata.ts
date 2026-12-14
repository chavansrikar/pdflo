import type { PDFDocument } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { loadPdf, pruneUnreachableObjects } from './io';

/** The editable metadata fields, all stored as plain strings for form state. */
export type PdfMetadataFields = {
  title: string;
  author: string;
  subject: string;
  /** Comma-separated in the UI; parsed into an array when saved. */
  keywords: string;
  creator: string;
  producer: string;
};

export type PdfMetadata = PdfMetadataFields & {
  creationDate: Date | null;
  modificationDate: Date | null;
};

export type WriteMetadataOptions = PdfMetadataFields & {
  /** Stamp the modification date with the current time. */
  touchModificationDate: boolean;
};

function safeString(read: () => string | undefined): string {
  try {
    return read()?.trim() ?? '';
  } catch {
    return '';
  }
}

function safeDate(read: () => Date | undefined): Date | null {
  try {
    const value = read();
    return value instanceof Date && !Number.isNaN(value.getTime()) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Reads the classic PDF Info dictionary. XMP metadata is not parsed; some PDFs
 * carry both and disagree. The editor rewrites the Info dictionary and removes
 * the stale XMP stream so readers show one set of values.
 */
export async function readPdfMetadata(data: Uint8Array): Promise<PdfMetadata> {
  const document = await loadPdf(data);
  return {
    title: safeString(() => document.getTitle()),
    author: safeString(() => document.getAuthor()),
    subject: safeString(() => document.getSubject()),
    keywords: safeString(() => document.getKeywords()),
    creator: safeString(() => document.getCreator()),
    producer: safeString(() => document.getProducer()),
    creationDate: safeDate(() => document.getCreationDate()),
    modificationDate: safeDate(() => document.getModificationDate()),
  };
}

/**
 * Splits a keyword string on commas, semicolons, or newlines. Trims entries,
 * drops blanks, and removes duplicates case-insensitively while keeping the
 * first spelling the user typed.
 */
export function parseKeywords(raw: string): string[] {
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const keyword = part.trim();
    if (!keyword) continue;
    const key = keyword.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(keyword);
  }
  return keywords;
}

/**
 * Writes the editable fields into a new PDF. Page content is untouched. Empty
 * fields are cleared rather than left at their previous values, which is what
 * the form implies. The XMP stream is removed because it would otherwise keep
 * showing the old values in readers that prefer XMP over the Info dictionary.
 */
export async function writePdfMetadata(
  input: PdfInput,
  options: WriteMetadataOptions,
): Promise<Uint8Array> {
  const { PDFName } = await loadPdfLib();
  const document = await loadPdf(input.data);
  if (!document.getPageCount()) {
    throw new RangeError('This PDF has no pages to save.');
  }

  document.setTitle(options.title.trim());
  document.setAuthor(options.author.trim());
  document.setSubject(options.subject.trim());
  // pdf-lib stores keywords as one string and joins array entries with
  // spaces. Pass a single comma-separated entry so multi-word keywords can be
  // recovered reliably on the next read.
  const keywords = parseKeywords(options.keywords);
  document.setKeywords(keywords.length ? [keywords.join(', ')] : []);
  document.setCreator(options.creator.trim());
  document.setProducer(options.producer.trim());
  if (options.touchModificationDate) {
    document.setModificationDate(new Date());
  }
  document.catalog.delete(PDFName.of('Metadata'));

  // Drop the now-unreachable XMP stream (and any other orphaned objects) so
  // the old metadata bytes are not serialized back into the file, and save
  // without object streams so nothing removed can hide inside one.
  await pruneUnreachableObjects(document);
  return document.save({ useObjectStreams: false });
}

/**
 * Copies the readable Info fields and dates from one document to another. Used
 * by layout tools that rebuild pages but should not invent new authorship.
 */
export function copyPdfMetadata(source: PDFDocument, target: PDFDocument): void {
  const title = safeString(() => source.getTitle());
  if (title) target.setTitle(title);
  const author = safeString(() => source.getAuthor());
  if (author) target.setAuthor(author);
  const subject = safeString(() => source.getSubject());
  if (subject) target.setSubject(subject);
  const keywords = safeString(() => source.getKeywords());
  if (keywords) target.setKeywords([keywords]);
  const creator = safeString(() => source.getCreator());
  if (creator) target.setCreator(creator);
  const producer = safeString(() => source.getProducer());
  if (producer) target.setProducer(producer);
  const created = safeDate(() => source.getCreationDate());
  if (created) target.setCreationDate(created);
  const modified = safeDate(() => source.getModificationDate());
  if (modified) target.setModificationDate(modified);
}

/** True when the fields differ from the values read from the source PDF. */
export function metadataChanged(
  original: Pick<PdfMetadataFields, keyof PdfMetadataFields> | null,
  current: PdfMetadataFields,
): boolean {
  if (!original) return false;
  return (
    original.title !== current.title ||
    original.author !== current.author ||
    original.subject !== current.subject ||
    original.keywords !== current.keywords ||
    original.creator !== current.creator ||
    original.producer !== current.producer
  );
}
