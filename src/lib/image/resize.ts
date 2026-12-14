import { PdfError } from '@/lib/pdf/errors';
import {
  IMAGE_FORMATS,
  MAX_IMAGE_PIXELS,
  imageMime,
  type ImageFormat,
} from './convert';

/**
 * Browser-only image resizing. The source never leaves the tab: it is decoded
 * (EXIF orientation honoured, mirroring `convertImageBlob`), drawn onto an
 * off-screen canvas at the requested size, and encoded again with
 * `canvas.toBlob`. Nothing here touches the network.
 */

export type ResizeMode = 'width' | 'height' | 'longest' | 'percent';

export type ResizeSpec = {
  mode: ResizeMode;
  /** Width/height/longest edge in pixels, or a percentage for `percent`. */
  value: number;
};

export type ResizedDimensions = {
  width: number;
  height: number;
};

const DEFAULT_QUALITY = 0.92;

function assertPositiveDimension(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`The ${label} must be a number larger than 0.`);
  }
}

/**
 * Computes resized dimensions, preserving the source aspect ratio. Results
 * are rounded to whole pixels and clamped to at least 1px per side.
 */
export function resizeDimensions(
  width: number,
  height: number,
  spec: ResizeSpec,
): ResizedDimensions {
  assertPositiveDimension('image width', width);
  assertPositiveDimension('image height', height);
  assertPositiveDimension('resize value', spec.value);

  let targetWidth: number;
  let targetHeight: number;
  switch (spec.mode) {
    case 'width':
      targetWidth = spec.value;
      targetHeight = (height * spec.value) / width;
      break;
    case 'height':
      targetWidth = (width * spec.value) / height;
      targetHeight = spec.value;
      break;
    case 'longest': {
      const scale = spec.value / Math.max(width, height);
      targetWidth = width * scale;
      targetHeight = height * scale;
      break;
    }
    case 'percent': {
      const scale = spec.value / 100;
      targetWidth = width * scale;
      targetHeight = height * scale;
      break;
    }
    default:
      throw new RangeError('Choose width, height, longest edge, or percent.');
  }

  return {
    width: Math.max(1, Math.round(targetWidth)),
    height: Math.max(1, Math.round(targetHeight)),
  };
}

type DecodedSource = {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
};

function decodeFailed(): PdfError {
  return new PdfError(
    'This image could not be decoded by your browser. If it is a HEIC or AVIF photo, export it as JPG or PNG and try again.',
    'unsupported',
  );
}

/** Same decode cascade as `convertImageBlob`: bitmap (EXIF-aware), plain bitmap, then `<img>`. */
async function decodeSource(blob: Blob): Promise<DecodedSource> {
  if (typeof createImageBitmap === 'function') {
    const attempts: (ImageBitmapOptions | undefined)[] = [
      { imageOrientation: 'from-image' },
      undefined,
    ];
    for (const options of attempts) {
      try {
        const bitmap = await createImageBitmap(blob, options);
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
    url = URL.createObjectURL(blob);
    const objectUrl = url;
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(decodeFailed());
      image.src = objectUrl;
    });
    if (image.naturalWidth < 1 || image.naturalHeight < 1) throw decodeFailed();
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(objectUrl),
    };
  } catch {
    if (url) URL.revokeObjectURL(url);
    throw decodeFailed();
  }
}

function normalizedQuality(quality: number): number {
  if (!Number.isFinite(quality)) return DEFAULT_QUALITY;
  return Math.min(1, Math.max(0, quality));
}

/**
 * Resizes an image in the browser and re-encodes it as `format`. The aspect
 * ratio from `spec` is always preserved. Transparent pixels become white in
 * JPG (which has no alpha); PNG and WebP keep transparency. Values over 100%
 * (or a larger pixel edge) upscale.
 */
export async function resizeImageBlob(
  blob: Blob,
  spec: ResizeSpec,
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
      throw new PdfError('This image has no pixels to resize.', 'unsupported');
    }
    if (width * height > MAX_IMAGE_PIXELS) {
      throw new PdfError(
        'This image is larger than 40 megapixels. Resize it first so your browser does not run out of memory.',
        'too-large',
      );
    }

    const target = resizeDimensions(width, height, spec);
    if (target.width * target.height > MAX_IMAGE_PIXELS) {
      throw new PdfError(
        'That size is larger than 40 megapixels. Choose a smaller size so your browser does not run out of memory.',
        'too-large',
      );
    }

    const canvas = document.createElement('canvas');
    try {
      canvas.width = target.width;
      canvas.height = target.height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new PdfError('Your browser could not prepare a drawing canvas.', 'internal');
      }

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      if (format === 'jpg') {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, target.width, target.height);
      }
      context.drawImage(decoded.source, 0, 0, target.width, target.height);

      const mime = imageMime(format);
      const encoded = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, mime, format === 'png' ? undefined : normalizedQuality(quality)),
      );
      if (!encoded) {
        throw new PdfError(
          `Your browser could not save this image as ${format.toUpperCase()}.`,
          'internal',
        );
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
