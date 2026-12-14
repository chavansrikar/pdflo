import type { PDFDict, PDFDocument } from 'pdf-lib';
import { extractText } from '@/lib/convert/text-extract';
import { loadPdfLib } from './pdf-lib-lazy';
import { listAttachments } from './attachments';
import { loadPdf } from './io';

export type PhraseVerificationResult = {
  phrase: string;
  /** One-based page numbers where the phrase is still in the text layer. */
  foundPages: number[];
};

export type RedactionVerification = {
  phraseResults: PhraseVerificationResult[];
  hasAttachments: boolean;
  attachmentNames: string[];
  hasMetadata: boolean;
  hasJavaScript: boolean;
};

/** Runtime pdf-lib classes the sync helpers below need, passed in by the caller. */
type RedactVerifyLib = Pick<
  Awaited<ReturnType<typeof loadPdfLib>>,
  'PDFArray' | 'PDFBool' | 'PDFDict' | 'PDFHexString' | 'PDFName' | 'PDFNull' | 'PDFNumber' | 'PDFString'
>;

/** Lowercases and collapses whitespace so line breaks/hyphen spacing do not hide a phrase. */
function normalizeForSearch(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function hasEntry(dict: PDFDict, key: string, pdfLib: RedactVerifyLib): boolean {
  const { PDFName, PDFNull } = pdfLib;
  const value = dict.lookup(PDFName.of(key));
  // pdf-lib exports `PDFNull` as a singleton instance, not a class.
  return value !== undefined && value !== PDFNull;
}

/**
 * True when the trailer Info dictionary carries at least one non-empty value
 * (a title, author, date, ...). Empty strings left behind by a cleaner do
 * not count.
 */
function infoHasNonEmptyValue(document: PDFDocument, pdfLib: RedactVerifyLib): boolean {
  const { PDFArray, PDFBool, PDFDict, PDFHexString, PDFName, PDFNull, PDFNumber, PDFString } =
    pdfLib;
  const infoRef = document.context.trailerInfo.Info;
  if (!infoRef) return false;
  const info = document.context.lookup(infoRef);
  if (!(info instanceof PDFDict)) return false;

  for (const [, rawValue] of info.entries()) {
    const value = document.context.lookup(rawValue);
    if (!value || value === PDFNull) continue;
    if (value instanceof PDFString || value instanceof PDFHexString) {
      if (value.decodeText().trim()) return true;
    } else if (value instanceof PDFName) {
      if (value.decodeText().replace(/^\//, '').trim()) return true;
    } else if (value instanceof PDFArray) {
      if (value.size() > 0) return true;
    } else if (value instanceof PDFNumber || value instanceof PDFBool) {
      return true;
    }
  }
  return false;
}

/**
 * Post-redaction sanity report for an output file. This checks the
 * selectable text layer for phrases that should be gone, the embedded-file
 * list, document metadata (catalog XMP `/Metadata` plus non-empty trailer
 * Info values), and JavaScript/automatic actions (`/OpenAction`, `/AA`,
 * `/JavaScript` in the catalog or its `/Names` dictionary — the same places
 * `sanitizePdf` strips).
 *
 * It is an honest, limited check, never a guarantee: it cannot see text
 * that only exists as pixels (scans or images of text), and a clean report
 * here does not prove such image text is gone.
 */
export async function verifyRedaction(
  bytes: Uint8Array,
  phrases: string[],
): Promise<RedactionVerification> {
  const pdfLib = await loadPdfLib();
  const { PDFDict, PDFName } = pdfLib;
  const input = { name: 'redacted.pdf', data: bytes };
  const trimmedPhrases = phrases
    .map((phrase) => phrase.trim())
    .filter((phrase) => phrase.length > 0);

  let phraseResults: PhraseVerificationResult[] = [];
  if (trimmedPhrases.length > 0) {
    const extracted = await extractText(input);
    const normalizedPages = extracted.pages.map((page) => ({
      pageNumber: page.pageNumber,
      text: normalizeForSearch(page.text),
    }));
    phraseResults = trimmedPhrases.map((phrase) => {
      const needle = normalizeForSearch(phrase);
      return {
        phrase,
        foundPages: needle
          ? normalizedPages
              .filter((page) => page.text.includes(needle))
              .map((page) => page.pageNumber)
          : [],
      };
    });
  }

  const attachments = await listAttachments(input);
  const document = await loadPdf(bytes);

  const catalogNames = document.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
  const hasJavaScript =
    hasEntry(document.catalog, 'OpenAction', pdfLib) ||
    hasEntry(document.catalog, 'AA', pdfLib) ||
    hasEntry(document.catalog, 'JavaScript', pdfLib) ||
    (catalogNames ? hasEntry(catalogNames, 'JavaScript', pdfLib) : false);

  const hasMetadata =
    hasEntry(document.catalog, 'Metadata', pdfLib) || infoHasNonEmptyValue(document, pdfLib);

  return {
    phraseResults,
    hasAttachments: attachments.length > 0,
    attachmentNames: attachments.map((attachment) => attachment.name),
    hasMetadata,
    hasJavaScript,
  };
}
