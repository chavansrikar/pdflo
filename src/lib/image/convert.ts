import { PdfError } from '@/lib/pdf/errors';

/**
 * Browser-only image conversion. The source never leaves the tab: the image is
 * decoded, drawn onto an off-screen canvas, and encoded again with
 * `canvas.toBlob`. Nothing here touches the network.
 */

export const IMAGE_FORMATS = ['png', 'jpg', 'webp'] as const;

export type ImageFormat = (typeof IMAGE_FORMATS)[number];

/** Above this decoded size a canvas allocation can crash the tab, so refuse. */
export const MAX_IMAGE_PIXELS = 40_000_000;

const DEFAULT_QUALITY = 0.92;

const MIME_BY_FORMAT: Record<ImageFormat, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};

const SUPPORTED_MIME = /^image\/(jpeg|png|webp)$/i;
const SUPPORTED_EXTENSION = /\.(jpe?g|png|webp)$/i;
const ILLEGAL_NAME_CHARS = /[\\/:*?"<>|\u0000-\u001f\u007f]/g;

export function imageMime(format: ImageFormat): string {
  return MIME_BY_FORMAT[format];
}

/** Replace the final extension with the target one, keeping a clean base name. */
export function convertedName(name: string, format: ImageFormat): string {
  const fileName = (typeof name === 'string' ? name : '').split(/[\\/]/).pop() ?? '';
  const withoutExtension = fileName.replace(/\.[a-z0-9]+$/i, '');
  const base = withoutExtension
    .replace(ILLEGAL_NAME_CHARS, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 80)
    .replace(/[.\s-]+$/, '')
    .trim();
  return `${base || 'image'}.${format === 'jpg' ? 'jpg' : format}`;
}

/**
 * Cheap pre-filter for a file picker. A real `image/*` MIME wins so a renamed
 * GIF or SVG is not silently accepted; otherwise fall back to the extension
 * for browsers that report an empty or generic type.
 */
export function isSupportedImage(file: Pick<File, 'name' | 'type'> | null | undefined): boolean {
  if (!file) return false;
  const type = (file.type ?? '').trim().toLowerCase();
  if (type.startsWith('image/')) return SUPPORTED_MIME.test(type);
  return SUPPORTED_EXTENSION.test(file.name ?? '');
}

type DecodedSource = {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
};

async function decodeSource(blob: Blob): Promise<DecodedSource> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Some engines reject the orientation option; a plain decode is fine.
      try {
        const bitmap = await createImageBitmap(blob);
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          release: () => bitmap.close(),
        };
      } catch {
        // Fall through to the <img> path below.
      }
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new PdfError('This image could not be decoded by your browser.', 'unsupported'));
      image.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (caught) {
    URL.revokeObjectURL(url);
    throw caught;
  }
}

function normalizedQuality(quality: number): number {
  if (!Number.isFinite(quality)) return DEFAULT_QUALITY;
  return Math.min(1, Math.max(0, quality));
}

/**
 * Re-encode an image in the browser. PNG is lossless and ignores `quality`;
 * JPG and WebP use it (0–1). Transparent pixels become white in JPG, and an
 * already-lossy source cannot be restored by converting it again.
 */
export async function convertImageBlob(
  blob: Blob,
  format: ImageFormat,
  quality = DEFAULT_QUALITY,
): Promise<Blob> {
  if (!IMAGE_FORMATS.includes(format)) {
    throw new PdfError('Choose PNG, JPG, or WebP as the output format.', 'unsupported');
  }

  const decoded = await decodeSource(blob);
  try {
    const { width, height } = decoded;
    if (width < 1 || height < 1) {
      throw new PdfError('This image has no pixels to convert.', 'unsupported');
    }
    if (width * height > MAX_IMAGE_PIXELS) {
      throw new PdfError(
        'This image is larger than 40 megapixels. Resize it first so your browser does not run out of memory.',
        'too-large',
      );
    }

    const canvas = document.createElement('canvas');
    try {
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new PdfError('Your browser could not prepare a drawing canvas.', 'internal');
      }

      if (format === 'jpg') {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(decoded.source, 0, 0, width, height);

      const mime = MIME_BY_FORMAT[format];
      const encoded = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, format === 'png' ? undefined : normalizedQuality(quality)),
      );
      if (!encoded) {
        throw new PdfError(`Your browser could not save this image as ${format.toUpperCase()}.`, 'internal');
      }
      // Engines without WebP encoding silently return PNG from toBlob.
      if (encoded.type && encoded.type !== mime) {
        throw new PdfError(
          `Your browser cannot save ${format.toUpperCase()} images. Try JPG or PNG instead.`,
          'unsupported',
        );
      }
      return encoded;
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    decoded.release();
  }
}
