import { describe, expect, it } from 'vitest';
import { convertedName, isSupportedImage } from '@/lib/image/convert';

describe('convertedName', () => {
  it('replaces the last extension with the target format', () => {
    expect(convertedName('photo.jpeg', 'jpg')).toBe('photo.jpg');
    expect(convertedName('photo.PNG', 'webp')).toBe('photo.webp');
    expect(convertedName('picture.webp', 'png')).toBe('picture.png');
  });

  it('keeps extra dots in the base name', () => {
    expect(convertedName('my.photo.png', 'jpg')).toBe('my.photo.jpg');
  });

  it('uses the base name for files without an extension', () => {
    expect(convertedName('no-extension', 'webp')).toBe('no-extension.webp');
    expect(convertedName('.png', 'jpg')).toBe('image.jpg');
  });

  it('drops directory components and sanitizes illegal characters', () => {
    expect(convertedName('/tmp/photos/holiday.JPG', 'png')).toBe('holiday.png');
    expect(convertedName('C:\\pics\\IMG_01.jpeg', 'png')).toBe('IMG_01.png');
    expect(convertedName('a:b?c*.png', 'jpg')).toBe('a-b-c.jpg');
  });

  it('caps long names and never returns an empty base', () => {
    const long = `${'a'.repeat(100)}.png`;
    expect(convertedName(long, 'jpg')).toBe(`${'a'.repeat(80)}.jpg`);
    expect(convertedName('/', 'png')).toBe('image.png');
  });
});

describe('isSupportedImage', () => {
  it('accepts JPG, PNG, and WebP by MIME type', () => {
    expect(isSupportedImage({ name: 'photo.jpg', type: 'image/jpeg' })).toBe(true);
    expect(isSupportedImage({ name: 'picture.png', type: 'image/png' })).toBe(true);
    expect(isSupportedImage({ name: 'banner.webp', type: 'image/webp' })).toBe(true);
    expect(isSupportedImage({ name: 'scan.JPEG', type: 'IMAGE/JPEG' })).toBe(true);
  });

  it('accepts supported extensions when the type is missing or generic', () => {
    expect(isSupportedImage({ name: 'photo.jpeg', type: '' })).toBe(true);
    expect(isSupportedImage({ name: 'photo.png', type: 'application/octet-stream' })).toBe(true);
  });

  it('rejects other image formats, other files, and a conflicting MIME type', () => {
    expect(isSupportedImage({ name: 'photo.gif', type: 'image/gif' })).toBe(false);
    expect(isSupportedImage({ name: 'art.svg', type: 'image/svg+xml' })).toBe(false);
    expect(isSupportedImage({ name: 'evil.png', type: 'image/gif' })).toBe(false);
    expect(isSupportedImage({ name: 'paper.pdf', type: 'application/pdf' })).toBe(false);
    expect(isSupportedImage({ name: '', type: '' })).toBe(false);
    expect(isSupportedImage(null)).toBe(false);
    expect(isSupportedImage(undefined)).toBe(false);
  });
});
