import type { PDFDict, PDFField } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { PdfError } from './errors';
import { loadPdf } from './io';
import { loadPdfLib } from './pdf-lib-lazy';

export type SignatureInfo = {
  /** Fully qualified AcroForm field name; '' for a DocMDP-only signature with no field. */
  fieldName: string;
  /** True when the field carries a /V signature dictionary (an empty Sig field is a placeholder). */
  signed: boolean;
  /** Signature dictionary /Filter name (for example `Adobe.PPKLite`), when recorded. */
  filter: string | null;
  /** Signature dictionary /SubFilter name (for example `adbe.pkcs7.detached`), when recorded. */
  subFilter: string | null;
  /** Signature dictionary /ByteRange as four integers, when recorded and well-formed. */
  byteRange: [number, number, number, number] | null;
  /** Byte length of the /Contents value as stored (includes the zero padding signers add). */
  contentsLength: number;
  /**
   * True when /Contents holds at least one non-zero byte. An empty value, or
   * the all-zero placeholder a prepared-but-unsigned field carries, counts
   * as absent. This says nothing about whether the bytes are a real,
   * valid signature.
   */
  signerCertificatePresent: boolean;
  /** Signature dictionary /Name — unverified text written by whoever produced the file. */
  signerName: string | null;
  /** Signature dictionary /M date as an ISO string, when recorded and parseable. */
  signedAt: string | null;
  reason: string | null;
  location: string | null;
  contactInfo: string | null;
  /** True when /ByteRange covers from byte 0 to the last byte of this file. */
  coversWholeFile: boolean;
  /** True when the catalog /Perms /DocMDP entry points at this signature dictionary. */
  isDocMdp: boolean;
};

/** Runtime pdf-lib classes the helpers below need, passed in by the caller. */
type SigLib = Pick<
  Awaited<ReturnType<typeof loadPdfLib>>,
  | 'PDFArray'
  | 'PDFDict'
  | 'PDFHexString'
  | 'PDFName'
  | 'PDFNumber'
  | 'PDFRef'
  | 'PDFSignature'
  | 'PDFStream'
  | 'PDFString'
>;

/**
 * Parses a PDF date string (`D:YYYYMMDDHHmmSSOHH'mm'`) into a Date.
 *
 * Seconds, minutes, hours, the day, and the month may each be omitted
 * (defaults 01/01 00:00:00), and the `D:` prefix is optional. A `Z` zone, a
 * `+HH'mm'` / `-HH'mm'` offset (apostrophes optional), or no zone at all are
 * accepted; no zone is treated as UTC. Returns null for anything unparseable
 * or out of range (month 13, February 30, ...).
 */
export function parsePdfDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const text = value.trim().replace(/^D:/, '');
  const match = text.match(
    /^(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?\s*(.*)$/,
  );
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, zoneText] = match;

  const year = Number(yearText);
  const month = monthText === undefined ? 1 : Number(monthText);
  const day = dayText === undefined ? 1 : Number(dayText);
  const hour = hourText === undefined ? 0 : Number(hourText);
  const minute = minuteText === undefined ? 0 : Number(minuteText);
  const second = secondText === undefined ? 0 : Number(secondText);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 60
  ) {
    return null;
  }

  // Probe the naive UTC instant first so overflow dates (February 30 rolls
  // into March) are rejected instead of silently normalized.
  const probe = new Date(Date.UTC(2000, month - 1, day, hour, minute, second));
  probe.setUTCFullYear(year);
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day ||
    probe.getUTCHours() !== hour ||
    probe.getUTCMinutes() !== minute ||
    probe.getUTCSeconds() !== second
  ) {
    return null;
  }

  let offsetMinutes = 0;
  const zone = (zoneText ?? '').trim();
  if (zone && !zone.startsWith('Z') && !zone.startsWith('z')) {
    const zoneMatch = zone.match(/^([+-])(\d{2})(?::?'?(\d{2})'?)?/);
    if (!zoneMatch) return null;
    const zoneHour = Number(zoneMatch[2]);
    const zoneMinute = zoneMatch[3] === undefined ? 0 : Number(zoneMatch[3]);
    if (zoneHour > 23 || zoneMinute > 59) return null;
    offsetMinutes = zoneHour * 60 + zoneMinute;
    if (zoneMatch[1] === '-') offsetMinutes = -offsetMinutes;
  }

  // A local `+02'00'` instant is two hours ahead of UTC, so subtract the offset.
  return new Date(probe.getTime() - offsetMinutes * 60_000);
}

/**
 * True when a `/ByteRange` of `[a b c d]` (the signed bytes `a..a+b-1` and
 * `c..c+d-1`, with the /Contents hex string excluded in between) starts at
 * byte 0 and the second segment ends exactly at the end of a file of
 * `fileLength` bytes.
 */
export function coversWholeFile(
  byteRange: readonly number[] | null | undefined,
  fileLength: number,
): boolean {
  if (!byteRange || byteRange.length !== 4) return false;
  if (!Number.isFinite(fileLength) || fileLength <= 0) return false;
  if (!byteRange.every((value) => Number.isInteger(value))) return false;
  const [start, firstLength, secondStart, secondLength] = byteRange;
  return (
    start === 0 &&
    firstLength >= 0 &&
    secondLength >= 0 &&
    secondStart >= start + firstLength &&
    secondStart + secondLength === fileLength &&
    firstLength + secondLength > 0
  );
}

function decodeSafely(read: () => string): string {
  try {
    return read();
  } catch {
    return '';
  }
}

/** /Name-typed value (Filter/SubFilter), without the leading slash, or null. */
function nameValue(dict: PDFDict, key: string, pdfLib: SigLib): string | null {
  const { PDFHexString, PDFName, PDFString } = pdfLib;
  const name = dict.lookupMaybe(PDFName.of(key), PDFName);
  if (name) {
    const text = decodeSafely(() => name.decodeText())
      .replace(/^\//, '')
      .trim();
    return text || null;
  }
  const str = dict.lookupMaybe(PDFName.of(key), PDFString, PDFHexString);
  if (str) {
    const text = decodeSafely(() => str.decodeText()).trim();
    return text || null;
  }
  return null;
}

/** Text-string value (Name/Reason/Location/ContactInfo/M), or null when absent or empty. */
function textValue(dict: PDFDict, key: string, pdfLib: SigLib): string | null {
  const { PDFHexString, PDFName, PDFString } = pdfLib;
  const str = dict.lookupMaybe(PDFName.of(key), PDFString, PDFHexString);
  if (!str) return null;
  const text = decodeSafely(() => str.decodeText()).trim();
  return text || null;
}

/** Raw bytes of /Contents, or an empty array when it is missing or unreadable. */
function contentsBytes(dict: PDFDict, pdfLib: SigLib): Uint8Array {
  const { PDFHexString, PDFName, PDFString } = pdfLib;
  const contents = dict.lookupMaybe(PDFName.of('Contents'), PDFString, PDFHexString);
  if (!contents) return new Uint8Array(0);
  try {
    return contents.asBytes();
  } catch {
    return new Uint8Array(0);
  }
}

/** /ByteRange as four integers, or null when missing or malformed. */
function byteRangeValue(
  dict: PDFDict,
  pdfLib: SigLib,
): [number, number, number, number] | null {
  const { PDFArray, PDFName, PDFNumber } = pdfLib;
  const array = dict.lookupMaybe(PDFName.of('ByteRange'), PDFArray);
  if (!array || array.size() !== 4) return null;
  const values: number[] = [];
  for (let index = 0; index < 4; index += 1) {
    const entry = array.lookup(index);
    if (!(entry instanceof PDFNumber)) return null;
    const value = entry.asNumber();
    if (!Number.isInteger(value)) return null;
    values.push(value);
  }
  return [values[0]!, values[1]!, values[2]!, values[3]!];
}

/** The signature dictionary at a field's /V (dict or stream), or null for an unsigned field. */
function signatureDictOf(fieldDict: PDFDict, pdfLib: SigLib): PDFDict | null {
  const { PDFDict, PDFName, PDFStream } = pdfLib;
  const value = fieldDict.lookupMaybe(PDFName.of('V'), PDFDict, PDFStream);
  if (value instanceof PDFStream) return value.dict;
  return value ?? null;
}

function buildSignatureInfo(
  fieldName: string,
  sigDict: PDFDict | null,
  fileLength: number,
  isDocMdp: boolean,
  pdfLib: SigLib,
): SignatureInfo {
  if (!sigDict) {
    return {
      fieldName,
      signed: false,
      filter: null,
      subFilter: null,
      byteRange: null,
      contentsLength: 0,
      signerCertificatePresent: false,
      signerName: null,
      signedAt: null,
      reason: null,
      location: null,
      contactInfo: null,
      coversWholeFile: false,
      isDocMdp,
    };
  }

  const byteRange = byteRangeValue(sigDict, pdfLib);
  const contents = contentsBytes(sigDict, pdfLib);
  const signedAt = parsePdfDate(textValue(sigDict, 'M', pdfLib));

  return {
    fieldName,
    signed: true,
    filter: nameValue(sigDict, 'Filter', pdfLib),
    subFilter: nameValue(sigDict, 'SubFilter', pdfLib),
    byteRange,
    contentsLength: contents.byteLength,
    signerCertificatePresent: contents.some((byte) => byte !== 0),
    signerName: textValue(sigDict, 'Name', pdfLib),
    signedAt: signedAt ? signedAt.toISOString() : null,
    reason: textValue(sigDict, 'Reason', pdfLib),
    location: textValue(sigDict, 'Location', pdfLib),
    contactInfo: textValue(sigDict, 'ContactInfo', pdfLib),
    coversWholeFile: coversWholeFile(byteRange, fileLength),
    isDocMdp,
  };
}

/**
 * Lists the digital signature fields in a PDF, read from the AcroForm field
 * list plus the catalog `/Perms` `/DocMDP` entry when present. Empty
 * (unsigned) signature fields are included with `signed: false`.
 *
 * Presence and structure only — no cryptographic validation. The /Contents
 * bytes are not parsed as PKCS#7, no certificate chain is checked, no digest
 * is recomputed, and text such as /Name is whatever the file producer wrote.
 * A listed signature is not proof of who signed or that the file is unchanged.
 */
export async function inspectSignatures(input: PdfInput): Promise<SignatureInfo[]> {
  if (input.data.length === 0) throw new PdfError('That file is empty.', 'empty');

  const pdfLib = await loadPdfLib();
  const { PDFDict, PDFName, PDFRef, PDFSignature, PDFStream } = pdfLib;
  const document = await loadPdf(input.data);
  const fileLength = input.data.byteLength;
  const catalog = document.catalog;

  // Resolve the document-MDP signature first so each field can be marked
  // when /Perms /DocMDP points at its signature dictionary.
  const perms = catalog.lookupMaybe(PDFName.of('Perms'), PDFDict);
  let docMdpDict: PDFDict | null = null;
  let docMdpRefKey: string | null = null;
  if (perms) {
    const raw = perms.get(PDFName.of('DocMDP'));
    if (raw instanceof PDFRef) docMdpRefKey = raw.toString();
    const resolved = perms.lookupMaybe(PDFName.of('DocMDP'), PDFDict, PDFStream);
    docMdpDict = resolved instanceof PDFStream ? resolved.dict : (resolved ?? null);
    if (docMdpDict && !docMdpRefKey) {
      try {
        docMdpRefKey = document.context.getObjectRef(docMdpDict)?.toString() ?? null;
      } catch {
        docMdpRefKey = null;
      }
    }
  }

  const results: SignatureInfo[] = [];
  let docMdpMatched = false;

  let fields: PDFField[] = [];
  if (catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict)) {
    try {
      fields = document.getForm().getFields();
    } catch {
      fields = [];
    }
  }

  for (const field of fields) {
    if (!(field instanceof PDFSignature)) continue;

    let fieldName = '';
    try {
      fieldName = field.getName();
    } catch {
      fieldName = '';
    }

    const fieldDict = field.acroField.dict;
    const sigDict = signatureDictOf(fieldDict, pdfLib);

    const rawValue = fieldDict.get(PDFName.of('V'));
    const valueRefKey = rawValue instanceof PDFRef ? rawValue.toString() : null;
    let sigRefKey: string | null = valueRefKey;
    if (sigDict && !sigRefKey) {
      try {
        sigRefKey = document.context.getObjectRef(sigDict)?.toString() ?? null;
      } catch {
        sigRefKey = null;
      }
    }

    const isDocMdp =
      docMdpDict !== null &&
      ((sigDict !== null && sigDict === docMdpDict) ||
        (sigRefKey !== null && sigRefKey === docMdpRefKey));
    if (isDocMdp) docMdpMatched = true;

    results.push(buildSignatureInfo(fieldName, sigDict, fileLength, isDocMdp, pdfLib));
  }

  // A DocMDP signature no field references is still a signature in the file.
  if (docMdpDict && !docMdpMatched) {
    results.push(buildSignatureInfo('', docMdpDict, fileLength, true, pdfLib));
  }

  return results;
}

export function signaturesToJson(fileName: string, signatures: SignatureInfo[]): string {
  return JSON.stringify(
    {
      fileName,
      note: 'Presence/structure only — cryptographic validity was not checked.',
      signatures,
    },
    null,
    2,
  );
}
