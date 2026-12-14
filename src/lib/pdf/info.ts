import type { PDFDocument } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { listAttachments } from './attachments';
import { PdfError } from './errors';

export type PdfInfo = {
  fileName: string;
  fileSize: number;
  pdfVersion: string;
  pageCount: number;
  pageSizes: { width: number; height: number; rotation: number }[];
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  creationDate: string | null;
  modificationDate: string | null;
  encrypted: boolean;
  fonts: string[];
  attachments: { name: string; size: number }[];
  hasForms: boolean;
  hasOutlines: boolean;
};

function headerVersion(data: Uint8Array): string {
  const head = new TextDecoder('latin1').decode(data.slice(0, 1024));
  const match = head.match(/%PDF-(\d\.\d)/);
  return match?.[1] ?? 'unknown';
}

function dateText(date: Date | undefined): string | null {
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
}

async function collectFonts(document: PDFDocument): Promise<string[]> {
  const { PDFArray, PDFDict, PDFName } = await loadPdfLib();
  const fonts = new Set<string>();
  for (const page of document.getPages()) {
    const resources = page.node.lookupMaybe(PDFName.of('Resources'), PDFDict);
    const fontDict = resources?.lookupMaybe(PDFName.of('Font'), PDFDict);
    if (!fontDict) continue;
    for (const value of fontDict.values()) {
      const font = document.context.lookup(value);
      if (!(font instanceof PDFDict)) continue;
      const base = font.get(PDFName.of('BaseFont'));
      if (base instanceof PDFName) fonts.add(base.decodeText());
      const descendant = font.get(PDFName.of('DescendantFonts'));
      if (descendant instanceof PDFArray) {
        for (const entry of descendant.asArray()) {
          const resolved = document.context.lookup(entry);
          if (resolved instanceof PDFDict) {
            const name = resolved.get(PDFName.of('BaseFont'));
            if (name instanceof PDFName) fonts.add(name.decodeText());
          }
        }
      }
    }
  }
  return [...fonts].sort();
}

/**
 * Reads document information locally. Encrypted files report what can be
 * read without a password (header version, size, encrypted flag) instead of
 * failing, mirroring the Unlock tool's tolerant intake.
 */
export async function getPdfInfo(input: PdfInput): Promise<PdfInfo> {
  if (input.data.length === 0) throw new PdfError('That file is empty.', 'empty');

  const { PDFDocument, PDFName } = await loadPdfLib();

  let document: PDFDocument;
  let encrypted = false;
  try {
    document = await PDFDocument.load(input.data, { ignoreEncryption: true, updateMetadata: false });
  } catch {
    throw new PdfError('This PDF could not be read. It may be damaged.', 'invalid');
  }
  try {
    await PDFDocument.load(input.data, { updateMetadata: false });
  } catch {
    encrypted = true;
  }

  const pages = document.getPages();
  const catalog = document.catalog;
  const hasForms = catalog.has(PDFName.of('AcroForm'));
  const hasOutlines = catalog.has(PDFName.of('Outlines'));

  let attachments: PdfInfo['attachments'] = [];
  if (!encrypted) {
    try {
      attachments = (await listAttachments(input)).map(({ name, size }) => ({ name, size }));
    } catch {
      attachments = [];
    }
  }

  const fonts = encrypted ? [] : await collectFonts(document);

  return {
    fileName: input.name,
    fileSize: input.data.byteLength,
    pdfVersion: headerVersion(input.data),
    pageCount: pages.length,
    pageSizes: pages.map((page) => {
      const { width, height } = page.getSize();
      return { width: Math.round(width), height: Math.round(height), rotation: page.getRotation().angle };
    }),
    title: document.getTitle() ?? '',
    author: document.getAuthor() ?? '',
    subject: document.getSubject() ?? '',
    keywords: document.getKeywords() ?? '',
    creator: document.getCreator() ?? '',
    producer: document.getProducer() ?? '',
    creationDate: dateText(document.getCreationDate()),
    modificationDate: dateText(document.getModificationDate()),
    encrypted,
    fonts,
    attachments,
    hasForms,
    hasOutlines,
  };
}

export function pdfInfoToJson(info: PdfInfo): string {
  return JSON.stringify(info, null, 2);
}
