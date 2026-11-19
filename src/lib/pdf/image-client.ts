import { PdfError } from './errors';
import type { ImageMime } from './images';

export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;
export const MAX_IMAGES = 50;

export type DecodedImage = {
  name: string;
  data: Uint8Array;
  mime: ImageMime;
  size: number;
};

function isJpeg(file: File): boolean {
  return file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name);
}

function isPng(file: File): boolean {
  return file.type === 'image/png' || /\.png$/i.test(file.name);
}

function isWebp(file: File): boolean {
  return file.type === 'image/webp' || /\.webp$/i.test(file.name);
}

function isHeic(file: File): boolean {
  return /image\/(hei[cf]|heif)/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

async function blobToBytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Reads the EXIF orientation tag from a JPEG. Phone cameras often store
 * pixels sideways and rely on this tag; PDF viewers do not rotate them, so
 * affected images are normalized through a canvas before embedding.
 * Returns 1 when there is no orientation tag or it cannot be parsed.
 */
export function getJpegOrientation(data: Uint8Array): number {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return 1;

  let offset = 2;
  while (offset + 4 <= data.length) {
    if (data[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = data[offset + 1]!;
    if (marker === 0xda || marker === 0xd9) break; // start of scan / end of image
    const size = (data[offset + 2]! << 8) | data[offset + 3]!;
    if (size < 2 || offset + 2 + size > data.length) break;

    if (marker === 0xe1) {
      const start = offset + 4;
      const hasExif =
        data[start] === 0x45 &&
        data[start + 1] === 0x78 &&
        data[start + 2] === 0x69 &&
        data[start + 3] === 0x66 &&
        data[start + 4] === 0x00 &&
        data[start + 5] === 0x00;
      if (hasExif) {
        const tiff = start + 6;
        if (tiff + 8 > data.length) return 1;
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const little = data[tiff] === 0x49 && data[tiff + 1] === 0x49;
        const big = data[tiff] === 0x4d && data[tiff + 1] === 0x4d;
        if (!little && !big) return 1;
        const read16 = (at: number) => view.getUint16(at, little);
        const read32 = (at: number) => view.getUint32(at, little);
        if (read16(tiff + 2) !== 42) return 1;
        const ifdOffset = read32(tiff + 4);
        const ifd = tiff + ifdOffset;
        if (ifd + 2 > data.length) return 1;
        const entries = read16(ifd);
        for (let index = 0; index < entries; index += 1) {
          const entry = ifd + 2 + index * 12;
          if (entry + 12 > data.length) break;
          if (read16(entry) === 0x0112) {
            const type = read16(entry + 2);
            const count = read32(entry + 4);
            if (type === 3 && count === 1) {
              const value = read16(entry + 8);
              return value >= 1 && value <= 8 ? value : 1;
            }
            return 1;
          }
        }
        return 1;
      }
    }

    offset += 2 + size;
  }
  return 1;
}

async function convertImageBlob(source: Blob, name: string): Promise<Uint8Array> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  } catch {
    throw new PdfError(
      `“${name}” could not be decoded by your browser. Try exporting it as JPG or PNG first.`,
      'unsupported',
    );
  }

  const maxEdge = 6000;
  const longest = Math.max(bitmap.width, bitmap.height);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new PdfError('Your browser could not prepare this image.', 'internal');
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const converted = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.92),
  );
  canvas.width = 0;
  canvas.height = 0;

  if (!converted) {
    throw new PdfError(`“${name}” could not be converted to an image.`, 'invalid');
  }
  return blobToBytes(converted);
}

/**
 * Reads an image in the browser. JPEG/PNG pass through untouched; WebP is
 * converted to high-quality JPEG because pdf-lib does not embed WebP.
 */
export async function decodeImageFile(file: File): Promise<DecodedImage> {
  if (file.size <= 0) {
    throw new PdfError(`“${file.name}” is empty.`, 'empty');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new PdfError(`“${file.name}” is larger than 30 MB. Resize it first.`, 'too-large');
  }
  if (isHeic(file)) {
    throw new PdfError(
      `“${file.name}” is a HEIC photo. Most browsers cannot decode HEIC — export it as JPG from Photos and try again.`,
      'unsupported',
    );
  }

  if (isJpeg(file)) {
    const data = new Uint8Array(await file.arrayBuffer());
    // Browsers ignore EXIF orientation when the raw bytes are embedded in a
    // PDF, so phone photos would appear sideways. Normalize only those.
    if (getJpegOrientation(data) !== 1) {
      const converted = await convertImageBlob(file, file.name);
      return {
        name: file.name.replace(/\.jpe?g$/i, '.jpg'),
        data: converted,
        mime: 'image/jpeg',
        size: converted.byteLength,
      };
    }
    return {
      name: file.name,
      data,
      mime: 'image/jpeg',
      size: file.size,
    };
  }

  if (isPng(file)) {
    return {
      name: file.name,
      data: new Uint8Array(await file.arrayBuffer()),
      mime: 'image/png',
      size: file.size,
    };
  }

  if (isWebp(file)) {
    const data = await convertImageBlob(file, file.name);
    return {
      name: file.name.replace(/\.webp$/i, '.jpg'),
      data,
      mime: 'image/jpeg',
      size: data.byteLength,
    };
  }

  throw new PdfError(
    `“${file.name}” is not a supported image. Use JPG, PNG, or WebP.`,
    'unsupported',
  );
}
