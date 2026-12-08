import { describe, expect, it } from 'vitest';
import {
  describePageSelection,
  resolvePageSelection,
  type PageSelectionMode,
} from '@/lib/pdf/page-selection';

describe('resolvePageSelection', () => {
  it('returns every page for all', () => {
    expect(resolvePageSelection('all', '', 4)).toEqual([1, 2, 3, 4]);
  });

  it('handles first and last', () => {
    expect(resolvePageSelection('first', '', 9)).toEqual([1]);
    expect(resolvePageSelection('last', '', 9)).toEqual([9]);
  });

  it('handles odd and even pages', () => {
    expect(resolvePageSelection('odd', '', 6)).toEqual([1, 3, 5]);
    expect(resolvePageSelection('even', '', 6)).toEqual([2, 4, 6]);
    expect(resolvePageSelection('odd', '', 5)).toEqual([1, 3, 5]);
    expect(resolvePageSelection('even', '', 5)).toEqual([2, 4]);
  });

  it('parses custom ranges with the split syntax', () => {
    expect(resolvePageSelection('custom', '1-3, 5, 8-', 9)).toEqual([1, 2, 3, 5, 8, 9]);
    expect(resolvePageSelection('custom', '2, 2, 4', 5)).toEqual([2, 4]);
    expect(resolvePageSelection('custom', '-2', 5)).toEqual([1, 2]);
  });

  it('rejects invalid page counts and ranges', () => {
    expect(() => resolvePageSelection('all', '', 0)).toThrow(RangeError);
    expect(() => resolvePageSelection('custom', '9', 4)).toThrow(RangeError);
    expect(() => resolvePageSelection('custom', '', 4)).toThrow(RangeError);
  });

  it('describes a selection in plain English', () => {
    expect(describePageSelection([], 4)).toBe('No pages selected');
    expect(describePageSelection([1, 2, 3, 4], 4)).toBe('All 4 pages');
    expect(describePageSelection([2], 4)).toBe('Page 2');
    expect(describePageSelection([1, 3], 4)).toBe('2 of 4 pages');
  });

  it('exposes a stable mode union', () => {
    const modes: PageSelectionMode[] = ['all', 'first', 'last', 'odd', 'even', 'custom'];
    expect(modes).toHaveLength(6);
  });
});
