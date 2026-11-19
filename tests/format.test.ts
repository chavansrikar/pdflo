import { describe, expect, it } from 'vitest';
import {
  formatBytes,
  formatPercent,
  padNumber,
  pluralize,
  safeBaseName,
} from '@/lib/format';
import { getJpegOrientation } from '@/lib/pdf/image-client';

describe('format helpers', () => {
  it('formats bytes with sensible precision', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
  });

  it('strips extensions and unsafe filename characters', () => {
    expect(safeBaseName('Quarterly Report.pdf')).toBe('Quarterly Report');
    expect(safeBaseName('photo.JPG')).toBe('photo');
    expect(safeBaseName('a/b:c*d?.pdf')).toBe('a-b-c-d-');
    expect(safeBaseName('.pdf')).toBe('document');
  });

  it('pads page numbers against the total width', () => {
    expect(padNumber(3, 120)).toBe('003');
    expect(padNumber(12, 9)).toBe('12');
  });

  it('pluralizes and formats percentages', () => {
    expect(pluralize(1, 'task')).toBe('task');
    expect(pluralize(2, 'task')).toBe('tasks');
    expect(pluralize(0, 'page', 'pages')).toBe('pages');
    expect(formatPercent(42.4)).toBe('42%');
  });
});

/** Build a minimal JPEG with an EXIF APP1 segment containing orientation 6. */
function jpegWithOrientation(orientation: number): Uint8Array {
  const tiff = [
    0x49,
    0x49, // little-endian
    0x2a,
    0x00,
    0x08,
    0x00,
    0x00,
    0x00, // IFD offset 8
    0x01,
    0x00, // one entry
    0x12,
    0x01, // tag 0x0112
    0x03,
    0x00, // type SHORT
    0x01,
    0x00,
    0x00,
    0x00, // count 1
    orientation,
    0x00,
    0x00,
    0x00, // value + padding
    0x00,
    0x00,
    0x00,
    0x00, // next IFD
  ];
  const exif = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const segmentLength = exif.length + 2;
  return new Uint8Array([
    0xff,
    0xd8, // SOI
    0xff,
    0xe1, // APP1
    (segmentLength >> 8) & 0xff,
    segmentLength & 0xff,
    ...exif,
    0xff,
    0xd9, // EOI
  ]);
}

describe('getJpegOrientation', () => {
  it('reads a valid EXIF orientation', () => {
    expect(getJpegOrientation(jpegWithOrientation(6))).toBe(6);
  });

  it('returns 1 for missing or malformed orientation data', () => {
    expect(getJpegOrientation(new Uint8Array())).toBe(1);
    expect(getJpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBe(1);
    expect(getJpegOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(1);
  });

  it('clamps impossible orientation values to 1', () => {
    expect(getJpegOrientation(jpegWithOrientation(99))).toBe(1);
  });
});
