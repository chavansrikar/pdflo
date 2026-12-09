import { describe, expect, it } from 'vitest';
import { wrapLine } from '@/lib/convert/text-to-pdf';

const fakeFont = (width = 5) => ({
  widthOfTextAtSize: (text: string, size: number) => text.length * width * (size / 10),
});

describe('text-to-pdf wrapping', () => {
  it('keeps spaces between words', () => {
    expect(wrapLine('hello world', fakeFont() as never, 10, 100)).toEqual(['hello world']);
  });

  it('wraps at word boundaries without losing spaces', () => {
    expect(wrapLine('one two three four', fakeFont() as never, 10, 40)).toEqual([
      'one two',
      'three',
      'four',
    ]);
  });

  it('keeps leading indentation and blank lines', () => {
    expect(wrapLine('  hello world', fakeFont() as never, 10, 100)).toEqual(['  hello world']);
    expect(wrapLine('', fakeFont() as never, 10, 100)).toEqual(['']);
  });

  it('splits long unbroken words', () => {
    expect(wrapLine('abcdefgh', fakeFont() as never, 10, 15)).toEqual(['abc', 'def', 'gh']);
  });
});
