import type { PDFDocument, PDFStream } from 'pdf-lib';
import type { PdfInput } from '@/types/pdf';
import { loadPdfLib } from './pdf-lib-lazy';
import { decodeEmbeddedStream, listAttachments } from './attachments';
import { PdfError } from './errors';

export type PdfInfoCheckStatus = 'pass' | 'warn' | 'fail' | 'unknown';

export type PdfInfoCheck = {
  id: string;
  label: string;
  status: PdfInfoCheckStatus;
  detail: string;
};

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
  checks: PdfInfoCheck[];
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

/** Decodes a stream's bytes as latin1 text (FlateDecode via the shared helper). */
async function decodeStreamText(stream: PDFStream): Promise<string> {
  try {
    return new TextDecoder('latin1').decode(await decodeEmbeddedStream(stream));
  } catch {
    try {
      return new TextDecoder('latin1').decode(stream.getContents());
    } catch {
      return '';
    }
  }
}

const TEXT_SHOWING_OPERATOR = /(^|[^A-Za-z0-9])(Tj|TJ|'|")([^A-Za-z0-9]|$)/;

/**
 * Exploratory document checks built from the pdf-lib document structure.
 *
 * Text presence is a content-stream proxy: this tool loads pdf-lib only, so
 * it looks for text-showing operators (falling back to a non-empty content
 * stream on a page with fonts) in decoded page content streams rather than
 * extracting text with pdf.js. Form XObjects drawn with `/Do` are not
 * followed. The image/alt-text check is likewise a rough count of distinct
 * image XObjects on pages vs `/Alt` entries on page annotations; structure
 * tree alternate text is not inspected. Neither is a PDF/A or PDF/UA
 * validation.
 */
async function collectChecks(args: {
  document: PDFDocument;
  encrypted: boolean;
  title: string;
  hasForms: boolean;
  hasOutlines: boolean;
  pageSizes: PdfInfo['pageSizes'];
}): Promise<PdfInfoCheck[]> {
  const { document, encrypted, title, hasForms, hasOutlines, pageSizes } = args;
  const { PDFArray, PDFBool, PDFDict, PDFHexString, PDFName, PDFStream, PDFString } = await loadPdfLib();
  const catalog = document.catalog;
  const pages = document.getPages();

  const languageObject = catalog.lookup(PDFName.of('Lang'));
  let language = '';
  if (languageObject instanceof PDFString || languageObject instanceof PDFHexString) {
    language = languageObject.decodeText().trim();
  } else if (languageObject instanceof PDFName) {
    language = languageObject.decodeText().trim();
  }

  const markInfo = catalog.lookupMaybe(PDFName.of('MarkInfo'), PDFDict);
  const marked = markInfo?.lookupMaybe(PDFName.of('Marked'), PDFBool)?.asBoolean() ?? false;

  let textPages = 0;
  let imageCount = 0;
  let altCount = 0;
  if (!encrypted) {
    const imageObjects = new Set<unknown>();
    for (const page of pages) {
      const resources = page.node.lookupMaybe(PDFName.of('Resources'), PDFDict);

      const contents = document.context.lookup(page.node.get(PDFName.of('Contents')));
      const streams: InstanceType<typeof PDFStream>[] = [];
      if (contents instanceof PDFStream) {
        streams.push(contents);
      } else if (contents instanceof PDFArray) {
        for (const entry of contents.asArray()) {
          const resolved = document.context.lookup(entry);
          if (resolved instanceof PDFStream) streams.push(resolved);
        }
      }

      let pageHasText = false;
      let hasNonEmptyContent = false;
      for (const stream of streams) {
        let rawLength = 0;
        try {
          rawLength = stream.getContents().length;
        } catch {
          rawLength = 0;
        }
        if (!rawLength) continue;
        hasNonEmptyContent = true;
        const decoded = await decodeStreamText(stream);
        if (TEXT_SHOWING_OPERATOR.test(decoded)) {
          pageHasText = true;
          break;
        }
      }
      if (!pageHasText && hasNonEmptyContent) {
        // Fallback proxy for streams we could not decode (unsupported filter
        // or text drawn inside a form XObject): a page with fonts and
        // content is counted as possibly carrying text objects.
        const fontDict = resources?.lookupMaybe(PDFName.of('Font'), PDFDict);
        if (fontDict && fontDict.values().length > 0) pageHasText = true;
      }
      if (pageHasText) textPages += 1;

      const xobjects = resources?.lookupMaybe(PDFName.of('XObject'), PDFDict);
      if (xobjects) {
        for (const [, value] of xobjects.entries()) {
          const resolved = document.context.lookup(value);
          const dict =
            resolved instanceof PDFStream ? resolved.dict : resolved instanceof PDFDict ? resolved : undefined;
          const subtype = dict?.lookupMaybe(PDFName.of('Subtype'), PDFName);
          if (subtype?.decodeText() === 'Image') imageObjects.add(resolved);
        }
      }

      const annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
      if (annots) {
        for (const entry of annots.asArray()) {
          const annot = document.context.lookup(entry);
          if (!(annot instanceof PDFDict)) continue;
          const alt = annot.lookup(PDFName.of('Alt'));
          if (
            (alt instanceof PDFString || alt instanceof PDFHexString) &&
            alt.decodeText().trim()
          ) {
            altCount += 1;
          }
        }
      }
    }
    imageCount = imageObjects.size;
  }

  let pdfACheck: PdfInfoCheck;
  if (encrypted) {
    pdfACheck = {
      id: 'pdf-a',
      label: 'PDF/A XMP marker',
      status: 'unknown',
      detail: 'Could not inspect the XMP metadata stream without a password.',
    };
  } else {
    const metadata = catalog.lookupMaybe(PDFName.of('Metadata'), PDFStream);
    if (!metadata) {
      pdfACheck = {
        id: 'pdf-a',
        label: 'PDF/A XMP marker',
        status: 'warn',
        detail: 'No XMP metadata stream found in the catalog.',
      };
    } else {
      const xmp = await decodeStreamText(metadata);
      const part = xmp.match(/pdfaid:part[^0-9]{0,8}([0-9])/);
      pdfACheck = part
        ? {
            id: 'pdf-a',
            label: 'PDF/A XMP marker',
            status: 'pass',
            detail: `XMP metadata contains a pdfaid:part marker (part ${part[1]}) — marker presence only, not a PDF/A conformance validation.`,
          }
        : {
            id: 'pdf-a',
            label: 'PDF/A XMP marker',
            status: 'warn',
            detail: 'XMP metadata stream found, but no pdfaid:part marker was detected.',
          };
    }
  }

  const distinctSizes = new Map<string, number>();
  for (const size of pageSizes) {
    const key = `${size.width}x${size.height}@${size.rotation}`;
    distinctSizes.set(key, (distinctSizes.get(key) ?? 0) + 1);
  }
  let pageSizeCheck: PdfInfoCheck;
  if (!pageSizes.length) {
    pageSizeCheck = {
      id: 'page-size-consistency',
      label: 'Page size consistency',
      status: 'unknown',
      detail: 'No pages to compare.',
    };
  } else if (distinctSizes.size === 1) {
    const only = pageSizes[0];
    pageSizeCheck = {
      id: 'page-size-consistency',
      label: 'Page size consistency',
      status: 'pass',
      detail: `All ${pageSizes.length} page(s) share one size (${only.width} × ${only.height} pt${only.rotation ? `, rotated ${only.rotation}°` : ''}).`,
    };
  } else {
    const examples = [...distinctSizes.keys()]
      .slice(0, 3)
      .map((key) => {
        const [dims, rotation] = key.split('@');
        const [width, height] = dims.split('x');
        return `${width} × ${height} pt${rotation && rotation !== '0' ? ` (${rotation}°)` : ''}`;
      })
      .join(', ');
    const extra = distinctSizes.size > 3 ? `, +${distinctSizes.size - 3} more` : '';
    pageSizeCheck = {
      id: 'page-size-consistency',
      label: 'Page size consistency',
      status: 'warn',
      detail: `Mixed page sizes: ${distinctSizes.size} distinct size(s) across ${pageSizes.length} pages (${examples}${extra}).`,
    };
  }

  const textPercent = pages.length ? Math.round((100 * textPages) / pages.length) : 0;
  const textCheck: PdfInfoCheck = encrypted
    ? {
        id: 'text-present',
        label: 'Text present (text objects on pages)',
        status: 'unknown',
        detail: 'Could not inspect page content without a password (content-stream proxy).',
      }
    : !pages.length
      ? {
          id: 'text-present',
          label: 'Text present (text objects on pages)',
          status: 'unknown',
          detail: 'No pages to inspect.',
        }
      : textPages === pages.length
        ? {
            id: 'text-present',
            label: 'Text present (text objects on pages)',
            status: 'pass',
            detail: `Text objects present on ${textPages} of ${pages.length} pages (${textPercent}%) — content-stream proxy (text-showing operators), not extracted-text proof.`,
          }
        : textPages > 0
          ? {
              id: 'text-present',
              label: 'Text present (text objects on pages)',
              status: 'warn',
              detail: `Text objects present on ${textPages} of ${pages.length} pages (${textPercent}%) — content-stream proxy (text-showing operators); the remaining pages may be scanned images or blank.`,
            }
          : {
              id: 'text-present',
              label: 'Text present (text objects on pages)',
              status: 'warn',
              detail: `No text-showing operators found on any of ${pages.length} pages — pages may be scanned images (content-stream proxy).`,
            };

  const imagesCheck: PdfInfoCheck = encrypted
    ? {
        id: 'images-alt-text',
        label: 'Images without alt text (exploratory)',
        status: 'unknown',
        detail: 'Could not inspect page images without a password (exploratory count).',
      }
    : imageCount === 0
      ? {
          id: 'images-alt-text',
          label: 'Images without alt text (exploratory)',
          status: 'pass',
          detail: 'No image XObjects found on pages (exploratory count).',
        }
      : altCount >= imageCount
        ? {
            id: 'images-alt-text',
            label: 'Images without alt text (exploratory)',
            status: 'pass',
            detail: `${imageCount} image XObject(s) and ${altCount} annotation Alt entrie(s) found (exploratory count of page image XObjects vs annotation /Alt entries; structure-tree alt text is not checked).`,
          }
        : {
            id: 'images-alt-text',
            label: 'Images without alt text (exploratory)',
            status: 'warn',
            detail: `${imageCount} image XObject(s) found but only ${altCount} annotation Alt entrie(s) — some images may lack alt text (exploratory count of page image XObjects vs annotation /Alt entries; structure-tree alt text is not checked).`,
          };

  return [
    textCheck,
    imagesCheck,
    {
      id: 'document-language',
      label: 'Document language',
      status: language ? 'pass' : 'warn',
      detail: language
        ? `Catalog /Lang is set to "${language}".`
        : 'Catalog /Lang is not set — the document language is unspecified.',
    },
    {
      id: 'tagged',
      label: 'Tagged PDF (MarkInfo)',
      status: marked ? 'pass' : 'warn',
      detail: marked
        ? 'MarkInfo/Marked is true — the document declares itself tagged.'
        : 'MarkInfo/Marked is not true — the document does not declare itself tagged.',
    },
    {
      id: 'title',
      label: 'Document title',
      status: title.trim() ? 'pass' : 'warn',
      detail: title.trim()
        ? `Title metadata is present ("${title.trim()}").`
        : 'No title metadata found.',
    },
    {
      id: 'outline',
      label: 'Outline present',
      status: hasOutlines ? 'pass' : 'warn',
      detail: hasOutlines
        ? 'An outline (bookmarks) dictionary is present in the catalog.'
        : 'No outline (bookmarks) dictionary found in the catalog.',
    },
    {
      id: 'acroform',
      label: 'AcroForm present',
      status: hasForms ? 'pass' : 'warn',
      detail: hasForms
        ? 'An AcroForm dictionary is present — fillable form fields may be present.'
        : 'No AcroForm dictionary found — no fillable form fields detected.',
    },
    {
      id: 'encrypted',
      label: 'Encrypted',
      status: encrypted ? 'fail' : 'pass',
      detail: encrypted
        ? 'Encrypted — the file could not be loaded normally without a password.'
        : 'Not encrypted — the file loaded without a password.',
    },
    pdfACheck,
    pageSizeCheck,
  ];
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
  const pageSizes: PdfInfo['pageSizes'] = pages.map((page) => {
    const { width, height } = page.getSize();
    return { width: Math.round(width), height: Math.round(height), rotation: page.getRotation().angle };
  });
  const title = document.getTitle() ?? '';

  // Never let an exploratory check break the plain info report.
  let checks: PdfInfoCheck[];
  try {
    checks = await collectChecks({ document, encrypted, title, hasForms, hasOutlines, pageSizes });
  } catch {
    checks = [
      {
        id: 'encrypted',
        label: 'Encrypted',
        status: encrypted ? 'fail' : 'pass',
        detail: encrypted
          ? 'Encrypted — the file could not be loaded normally without a password.'
          : 'Not encrypted — the file loaded without a password.',
      },
    ];
  }

  return {
    fileName: input.name,
    fileSize: input.data.byteLength,
    pdfVersion: headerVersion(input.data),
    pageCount: pages.length,
    pageSizes,
    title,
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
    checks,
  };
}

/** Serializes the full info result, including the checks section. */
export function pdfInfoToJson(info: PdfInfo): string {
  return JSON.stringify(info, null, 2);
}
