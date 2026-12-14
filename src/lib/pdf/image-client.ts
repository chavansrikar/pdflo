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

function isSvg(file: File): boolean {
  return file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
}

/** Longest edge kept when a decoded image is rasterized for a PDF. */
const MAX_RASTER_EDGE = 6000;
/** Raster size used for SVGs that report no intrinsic dimensions. */
const SVG_DEFAULT_EDGE = 1600;

function withExtension(name: string, extension: string): string {
  const stem = name.replace(/\.[a-z0-9]+$/i, '');
  return `${stem || 'image'}.${extension}`;
}

function decodeFailed(name: string): PdfError {
  return new PdfError(
    `“${name}” could not be decoded by your browser. If it is a HEIC or AVIF photo, export it as JPG or PNG and try again.`,
    'unsupported',
  );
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

type DecodedSource = {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
};

/**
 * Try-decode-first raster decode: `createImageBitmap` honouring EXIF
 * orientation, then a plain bitmap decode, then an `<img>` load. Every
 * failure ends in a loud `unsupported` error so callers never silently
 * accept a file the browser could not read.
 */
async function decodeSource(source: Blob, name: string): Promise<DecodedSource> {
  if (typeof createImageBitmap === 'function') {
    const attempts: (ImageBitmapOptions | undefined)[] = [
      { imageOrientation: 'from-image' },
      undefined,
    ];
    for (const options of attempts) {
      try {
        const bitmap = await createImageBitmap(source, options);
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => bitmap.close(),
        };
      } catch {
        // Try the next decode strategy.
      }
    }
  }

  let url: string | null = null;
  try {
    url = URL.createObjectURL(source);
    const objectUrl = url;
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(decodeFailed(name));
      image.src = objectUrl;
    });
    if (image.naturalWidth < 1 || image.naturalHeight < 1) throw decodeFailed(name);
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    if (url) URL.revokeObjectURL(url);
    throw decodeFailed(name);
  }
}

async function convertImageBlob(source: Blob, name: string): Promise<Uint8Array> {
  const decoded = await decodeSource(source, name);
  try {
    const longest = Math.max(decoded.width, decoded.height);
    const scale = longest > MAX_RASTER_EDGE ? MAX_RASTER_EDGE / longest : 1;
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    try {
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new PdfError('Your browser could not prepare this image.', 'internal');
      }

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(decoded.source, 0, 0, width, height);

      const converted = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92),
      );
      if (!converted) {
        throw new PdfError(`“${name}” could not be converted to an image.`, 'invalid');
      }
      return blobToBytes(converted);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    decoded.release();
  }
}

/**
 * Rasterizes an SVG through an `<img>` load. In an image context the browser
 * does not run scripts or event handlers inside the SVG, so drawing it to a
 * canvas cannot execute anything in the page. The 30 MB file guard in
 * `decodeImageFile` runs first, and the raster edge is capped here, so a
 * hostile intrinsic size cannot force a huge canvas. PNG keeps transparency
 * and crisp vector edges.
 */
async function convertSvgBlob(file: File): Promise<Uint8Array> {
  let url: string | null = null;
  try {
    url = URL.createObjectURL(file);
    const objectUrl = url;
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(decodeFailed(file.name));
      image.src = objectUrl;
    });

    let width = image.naturalWidth;
    let height = image.naturalHeight;
    if (width < 1 || height < 1) {
      width = SVG_DEFAULT_EDGE;
      height = SVG_DEFAULT_EDGE;
    }
    const longest = Math.max(width, height);
    if (longest > MAX_RASTER_EDGE) {
      const scale = MAX_RASTER_EDGE / longest;
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement('canvas');
    try {
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new PdfError('Your browser could not prepare this image.', 'internal');
      }
      context.drawImage(image, 0, 0, width, height);

      const converted = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      );
      if (!converted) {
        throw new PdfError(`“${file.name}” could not be converted to an image.`, 'invalid');
      }
      return blobToBytes(converted);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } catch (caught) {
    if (caught instanceof PdfError) throw caught;
    throw decodeFailed(file.name);
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}

/**
 * Reads an image in the browser. JPEG/PNG pass through untouched (with EXIF
 * orientation normalized for JPEGs); WebP and every other format the browser
 * can decode (AVIF, GIF, BMP, …) are converted to high-quality JPEG because
 * pdf-lib does not embed them; SVG is rasterized to PNG via an `<img>` load.
 * Formats the browser cannot decode — most HEIC stills, for example — are
 * attempted anyway and then fail loudly instead of being rejected by
 * extension alone.
 */
export async function decodeImageFile(file: File): Promise<DecodedImage> {
  if (file.size <= 0) {
    throw new PdfError(`“${file.name}” is empty.`, 'empty');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new PdfError(`“${file.name}” is larger than 30 MB. Resize it first.`, 'too-large');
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

  if (isSvg(file)) {
    const data = await convertSvgBlob(file);
    return {
      name: withExtension(file.name, 'png'),
      data,
      mime: 'image/png',
      size: data.byteLength,
    };
  }

  // Try-decode-first for everything else (AVIF, HEIC/HEIF, GIF, BMP, …):
  // whatever the browser can decode is re-encoded as JPEG, and whatever it
  // cannot fails loudly inside convertImageBlob.
  const data = await convertImageBlob(file, file.name);
  return {
    name: withExtension(file.name, 'jpg'),
    data,
    mime: 'image/jpeg',
    size: data.byteLength,
  };
}
