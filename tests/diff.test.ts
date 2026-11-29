import { describe, expect, it } from 'vitest';
import { diffLines, formatDiffText } from '@/lib/diff';

describe('diffLines', () => {
  it('marks identical text as unchanged', () => {
    expect(diffLines('alpha\nbeta', 'alpha\nbeta')).toEqual([
      { type: 'same', text: 'alpha' },
      { type: 'same', text: 'beta' },
    ]);
  });

  it('marks lines added at the start, middle, and end', () => {
    expect(diffLines('b\nd', 'a\nb\nc\nd\ne')).toEqual([
      { type: 'added', text: 'a' },
      { type: 'same', text: 'b' },
      { type: 'added', text: 'c' },
      { type: 'same', text: 'd' },
      { type: 'added', text: 'e' },
    ]);
  });

  it('marks lines removed from the original', () => {
    expect(diffLines('a\nb\nc', 'a\nc')).toEqual([
      { type: 'same', text: 'a' },
      { type: 'removed', text: 'b' },
      { type: 'same', text: 'c' },
    ]);
  });

  it('reports a changed line as one removal followed by one addition', () => {
    expect(diffLines('hello world', 'hello there')).toEqual([
      { type: 'removed', text: 'hello world' },
      { type: 'added', text: 'hello there' },
    ]);
  });

  it('handles empty inputs and all-or-nothing replacements', () => {
    expect(diffLines('', '')).toEqual([]);
    expect(diffLines('', 'new')).toEqual([{ type: 'added', text: 'new' }]);
    expect(diffLines('old', '')).toEqual([{ type: 'removed', text: 'old' }]);
  });

  it('keeps blank lines and tolerates CRLF and trailing newlines', () => {
    expect(diffLines('a\r\n\r\nb\r\n', 'a\n\nb\n')).toEqual([
      { type: 'same', text: 'a' },
      { type: 'same', text: '' },
      { type: 'same', text: 'b' },
    ]);
    expect(diffLines('a\n', 'a\nb\n')).toEqual([
      { type: 'same', text: 'a' },
      { type: 'added', text: 'b' },
    ]);
  });

  it('preserves the full contents of both inputs in reading order', () => {
    const before = 'one\ntwo\nthree\nfour';
    const after = 'one\nTWO\nthree\nfive';
    const lines = diffLines(before, after);
    expect(lines.filter((line) => line.type !== 'added').map((line) => line.text)).toEqual(
      before.split('\n'),
    );
    expect(lines.filter((line) => line.type !== 'removed').map((line) => line.text)).toEqual(
      after.split('\n'),
    );
  });

  it('prefers the longest common subsequence over a greedy match', () => {
    expect(diffLines('a\nb\nc', 'c\na\nb')).toEqual([
      { type: 'added', text: 'c' },
      { type: 'same', text: 'a' },
      { type: 'same', text: 'b' },
      { type: 'removed', text: 'c' },
    ]);
  });
});

describe('formatDiffText', () => {
  it('writes file headers and a prefix for every diff line', () => {
    const lines = diffLines('a\nb', 'a\nc');
    expect(formatDiffText('old.pdf', 'new.pdf', lines)).toBe(
      '--- old.pdf (original)\n+++ new.pdf (revised)\n@@ -1,2 +1,2 @@\n a\n-b\n+c',
    );
  });

  it('still labels two identical text layers', () => {
    expect(formatDiffText('a.pdf', 'b.pdf', diffLines('x', 'x'))).toBe(
      '--- a.pdf (original)\n+++ b.pdf (revised)\n@@ -1,1 +1,1 @@\n x',
    );
  });
});
