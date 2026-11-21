import { describe, expect, it } from 'vitest';
import { sanitizeText, wrapLine } from '@/lib/pdf/docx';

const fakeFont = (width = 5) => ({
  widthOfTextAtSize: (text: string, size: number) => text.length * width * (size / 10),
});

describe('docx text helpers', () => {
  it('maps Word punctuation to standard font characters', () => {
    expect(sanitizeText('“Hello” — it’s fine…')).toBe('"Hello" - it\'s fine...');
    expect(sanitizeText('a\u00A0b')).toBe('a b');
  });

  it('keeps short lines intact', () => {
    expect(wrapLine('hello world', fakeFont() as never, 10, 100)).toEqual(['hello world']);
  });

  it('wraps at word boundaries', () => {
    expect(wrapLine('one two three four', fakeFont() as never, 10, 40)).toEqual([
      'one two',
      'three',
      'four',
    ]);
  });

  it('splits long unbroken words', () => {
    expect(wrapLine('abcdefgh', fakeFont() as never, 10, 15)).toEqual(['abc', 'def', 'gh']);
  });
});
