import { PdfError } from '@/lib/pdf/errors';

export type PptxSlideImage = {
  data: Uint8Array;
  mime: 'image/jpeg' | 'image/png';
};

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

// Embedded JPEG/PNG pages are already compressed; XML parts benefit from DEFLATE.
const MEDIA_COMPRESSION = { compression: 'STORE' } as const;
const XML_COMPRESSION = { compression: 'DEFLATE', compressionOptions: { level: 6 } } as const;

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const NS_PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';

const SLIDE_WIDTH = 12192000;
const SLIDE_HEIGHT = 6858000;

function readUint32(data: Uint8Array, offset: number): number {
  return (
    ((data[offset] ?? 0) * 0x1000000 +
      ((data[offset + 1] ?? 0) << 16) +
      ((data[offset + 2] ?? 0) << 8) +
      (data[offset + 3] ?? 0)) >>>
    0
  );
}

function readPngSize(data: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (data.length < 24 || signature.some((byte, index) => data[index] !== byte)) return null;
  const width = readUint32(data, 16);
  const height = readUint32(data, 20);
  return width > 0 && height > 0 ? { width, height } : null;
}

function readJpegSize(data: Uint8Array): { width: number; height: number } | null {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;

  let offset = 2;
  while (offset + 3 < data.length) {
    if (data[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    let marker = data[offset + 1] ?? 0;
    while (marker === 0xff && offset + 2 < data.length) {
      offset += 1;
      marker = data[offset + 1] ?? 0;
    }

    // Standalone markers have no length payload.
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    if (offset + 4 > data.length) break;
    const length = ((data[offset + 2] ?? 0) << 8) | (data[offset + 3] ?? 0);
    if (length < 2) break;

    const isStartOfFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;

    if (isStartOfFrame) {
      if (offset + 9 > data.length) break;
      const height = ((data[offset + 5] ?? 0) << 8) | (data[offset + 6] ?? 0);
      const width = ((data[offset + 7] ?? 0) << 8) | (data[offset + 8] ?? 0);
      return width > 0 && height > 0 ? { width, height } : null;
    }

    offset += 2 + length;
  }

  return null;
}

/** Reads pixel dimensions from a JPEG or PNG so slides can fit without distortion. */
export function readImageSize(
  data: Uint8Array,
  mime: 'image/jpeg' | 'image/png',
): { width: number; height: number } | null {
  return mime === 'image/png' ? readPngSize(data) : readJpegSize(data);
}

function fitImage(width: number, height: number) {
  const safeWidth = width > 0 ? width : 16;
  const safeHeight = height > 0 ? height : 9;
  const scale = Math.min(SLIDE_WIDTH / safeWidth, SLIDE_HEIGHT / safeHeight);
  const fittedWidth = Math.max(1, Math.round(safeWidth * scale));
  const fittedHeight = Math.max(1, Math.round(safeHeight * scale));
  return {
    x: Math.round((SLIDE_WIDTH - fittedWidth) / 2),
    y: Math.round((SLIDE_HEIGHT - fittedHeight) / 2),
    width: fittedWidth,
    height: fittedHeight,
  };
}

function slideXml(
  pageNumber: number,
  relationshipId: string,
  box: { x: number; y: number; width: number; height: number },
): string {
  return (
    `${XML_HEADER}<p:sld xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}">` +
    `<p:cSld name="Page ${pageNumber}">` +
    '<p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></p:bgPr></p:bg>' +
    '<p:spTree>' +
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    '<p:pic>' +
    `<p:nvPicPr><p:cNvPr id="2" name="Page ${pageNumber}" descr="Page ${pageNumber} from the PDF"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${relationshipId}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr><a:xfrm><a:off x="${box.x}" y="${box.y}"/><a:ext cx="${box.width}" cy="${box.height}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>` +
    '</p:pic>' +
    '</p:spTree>' +
    '</p:cSld>' +
    '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>' +
    '</p:sld>'
  );
}

function slideRelsXml(imageTarget: string): string {
  return (
    `${XML_HEADER}<Relationships xmlns="${NS_PKG_REL}">` +
    `<Relationship Id="rId1" Type="${NS_R}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>` +
    `<Relationship Id="rId2" Type="${NS_R}/image" Target="${imageTarget}"/>` +
    '</Relationships>'
  );
}

async function loadTemplate(templateBytes: Uint8Array) {
  const { default: JSZip } = await import('jszip');
  try {
    return await JSZip.loadAsync(templateBytes);
  } catch {
    throw new PdfError('The PowerPoint template could not be read.', 'internal');
  }
}

/**
 * Builds a 16:9 PowerPoint deck from page images. The supplied template is
 * used for its master, layout, theme, and document properties; every slide is
 * replaced with a single centered, aspect-fit picture.
 */
export async function buildPptxFromImages(
  slides: PptxSlideImage[],
  templateBytes: Uint8Array,
): Promise<Uint8Array> {
  if (!slides.length) throw new RangeError('Add at least one page.');
  if (!templateBytes.length) {
    throw new PdfError('The PowerPoint template is missing.', 'internal');
  }

  const zip = await loadTemplate(templateBytes);
  const presentationFile = zip.file('ppt/presentation.xml');
  const presentationRelsFile = zip.file('ppt/_rels/presentation.xml.rels');
  const contentTypesFile = zip.file('[Content_Types].xml');

  if (!presentationFile || !presentationRelsFile || !contentTypesFile) {
    throw new PdfError('The PowerPoint template is missing required parts.', 'internal');
  }

  const [presentation, presentationRels, contentTypes] = await Promise.all([
    presentationFile.async('string'),
    presentationRelsFile.async('string'),
    contentTypesFile.async('string'),
  ]);

  // Drop the template's example slide and its notes. New slides are written
  // from scratch below so no stale relationships survive.
  for (const name of Object.keys(zip.files)) {
    if (
      /^ppt\/slides\/slide\d+\.xml$/.test(name) ||
      /^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(name) ||
      /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name) ||
      /^ppt\/notesSlides\/_rels\/notesSlide\d+\.xml\.rels$/.test(name)
    ) {
      zip.remove(name);
    }
  }

  const slideIds = slides
    .map((_, index) => `<p:sldId id="${256 + index}" r:id="rId${100 + index}"/>`)
    .join('');

  let nextPresentation = presentation.replace(
    /<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/,
    `<p:sldIdLst>${slideIds}</p:sldIdLst>`,
  );
  if (!nextPresentation.includes('<p:sldIdLst>')) {
    throw new PdfError('The PowerPoint template has an unexpected slide list.', 'internal');
  }
  if (!/<p:sldSz[^>]*\/>/.test(nextPresentation)) {
    throw new PdfError('The PowerPoint template has no slide size.', 'internal');
  }
  nextPresentation = nextPresentation.replace(
    /<p:sldSz[^>]*\/>/,
    `<p:sldSz cx="${SLIDE_WIDTH}" cy="${SLIDE_HEIGHT}"/>`,
  );
  zip.file('ppt/presentation.xml', nextPresentation, XML_COMPRESSION);

  const slideRelationships = slides
    .map(
      (_, index) =>
        `<Relationship Id="rId${100 + index}" Type="${NS_R}/slide" Target="slides/slide${index + 1}.xml"/>`,
    )
    .join('');
  const nextPresentationRels = presentationRels
    .replace(/<Relationship[^>]*Type="[^"]*\/slide"[^>]*\/>/g, '')
    .replace('</Relationships>', `${slideRelationships}</Relationships>`);
  zip.file('ppt/_rels/presentation.xml.rels', nextPresentationRels, XML_COMPRESSION);

  const slideOverrides = slides
    .map(
      (_, index) =>
        `<Override PartName="/ppt/slides/slide${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
    )
    .join('');
  const nextContentTypes = contentTypes
    .replace(/<Override PartName="\/ppt\/slides\/slide\d+\.xml"[^>]*\/>/g, '')
    .replace(/<Override PartName="\/ppt\/notesSlides\/notesSlide\d+\.xml"[^>]*\/>/g, '')
    .replace('</Types>', `${slideOverrides}</Types>`);
  zip.file('[Content_Types].xml', nextContentTypes, XML_COMPRESSION);

  const appFile = zip.file('docProps/app.xml');
  if (appFile) {
    const app = await appFile.async('string');
    zip.file(
      'docProps/app.xml',
      app
        .replace(/<Slides>\d+<\/Slides>/, `<Slides>${slides.length}</Slides>`)
        .replace(/<Notes>\d+<\/Notes>/, '<Notes>0</Notes>'),
      XML_COMPRESSION,
    );
  }

  slides.forEach((slide, index) => {
    const pageNumber = index + 1;
    const extension = slide.mime === 'image/png' ? 'png' : 'jpg';
    const mediaName = `page-${pageNumber}.${extension}`;
    const size = readImageSize(slide.data, slide.mime) ?? { width: 16, height: 9 };
    const box = fitImage(size.width, size.height);

    zip.file(`ppt/media/${mediaName}`, slide.data, MEDIA_COMPRESSION);
    zip.file(`ppt/slides/slide${pageNumber}.xml`, slideXml(pageNumber, 'rId2', box), XML_COMPRESSION);
    zip.file(
      `ppt/slides/_rels/slide${pageNumber}.xml.rels`,
      slideRelsXml(`../media/${mediaName}`),
      XML_COMPRESSION,
    );
  });

  // Global DEFLATE is only a fallback for untouched template parts; parts
  // written above carry their own STORE/DEFLATE option, which JSZip prefers.
  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
