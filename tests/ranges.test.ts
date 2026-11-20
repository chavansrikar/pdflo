import { describe, expect, it } from 'vitest';
import {
  buildSplitGroups,
  describeSplitGroups,
  formatPageIndices,
  parsePageRanges,
  rangesToPageIndices,
} from '@/lib/pdf/ranges';

describe('parsePageRanges', () => {
  it('parses single pages, closed ranges, and open ranges', () => {
    expect(parsePageRanges('1-3, 5, 8-', 10)).toEqual([
      { start: 1, end: 3 },
      { start: 5, end: 5 },
      { start: 8, end: 10 },
    ]);
    expect(parsePageRanges('-4', 10)).toEqual([{ start: 1, end: 4 }]);
  });

  it('tolerates extra whitespace and empty comma segments', () => {
    expect(parsePageRanges(' 2 - 4 ,, 7 ', 10)).toEqual([
      { start: 2, end: 4 },
      { start: 7, end: 7 },
    ]);
  });

  it('rejects empty input', () => {
    expect(() => parsePageRanges('   ', 10)).toThrow(/at least one page/i);
  });

  it('rejects pages outside the document', () => {
    expect(() => parsePageRanges('0-2', 10)).toThrow(/past the edge|range/i);
    expect(() => parsePageRanges('11', 10)).toThrow(/out of range/i);
  });

  it('rejects backwards ranges and nonsense', () => {
    expect(() => parsePageRanges('8-3', 10)).toThrow(/backwards/i);
    expect(() => parsePageRanges('one to three', 10)).toThrow(/not a page range/i);
  });
});

describe('rangesToPageIndices', () => {
  it('returns zero-based indices and removes duplicates', () => {
    expect(
      rangesToPageIndices([
        { start: 3, end: 4 },
        { start: 1, end: 3 },
      ]),
    ).toEqual([2, 3, 0, 1]);
  });
});

describe('formatPageIndices', () => {
  it('collapses consecutive runs into ranges', () => {
    expect(formatPageIndices([0, 1, 2, 4, 7, 8, 9])).toBe('1-3, 5, 8-10');
  });

  it('keeps a single page as a bare number and an empty list as empty', () => {
    expect(formatPageIndices([3])).toBe('4');
    expect(formatPageIndices([])).toBe('');
  });

  it('preserves a custom order instead of sorting', () => {
    expect(formatPageIndices([4, 0, 1])).toBe('5, 1-2');
  });

  it('round-trips through the range parser', () => {
    const indices = [0, 1, 2, 5, 8, 9];
    const formatted = formatPageIndices(indices);
    expect(rangesToPageIndices(parsePageRanges(formatted, 10))).toEqual(indices);
  });
});

describe('buildSplitGroups', () => {
  it('creates one group per page', () => {
    const groups = buildSplitGroups('each', 3);
    expect(groups).toHaveLength(3);
    expect(groups.map((group) => group.pages)).toEqual([[0], [1], [2]]);
  });

  it('creates fixed-size chunks with a smaller final chunk', () => {
    const groups = buildSplitGroups('every', 5, { everyN: 2 });
    expect(groups.map((group) => group.pages.length)).toEqual([2, 2, 1]);
    expect(groups[1]?.label).toBe('pages-3-4');
  });

  it('rejects a chunk size larger than the document or below one', () => {
    expect(() => buildSplitGroups('every', 3, { everyN: 9 })).toThrow(/only has 3 pages/i);
    expect(() => buildSplitGroups('every', 3, { everyN: 0 })).toThrow(/how many pages/i);
  });

  it('builds custom range groups and summarizes them', () => {
    const groups = buildSplitGroups('ranges', 10, { customRanges: '1-2, 5, 8-' });
    expect(groups.map((group) => group.label)).toEqual(['pages-1-2', 'page-5', 'pages-8-10']);
    expect(describeSplitGroups(groups)).toBe('3 PDFs · 6 pages total');
  });
});
