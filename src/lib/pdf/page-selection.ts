import { parsePageRanges, rangesToPageIndices } from './ranges';

export type PageSelectionMode = 'all' | 'first' | 'last' | 'odd' | 'even' | 'custom';

export const PAGE_SELECTION_LABELS: Record<PageSelectionMode, string> = {
  all: 'All pages',
  first: 'First page',
  last: 'Last page',
  odd: 'Odd pages',
  even: 'Even pages',
  custom: 'Custom',
};

/**
 * Turns the UI selection into unique 1-based page numbers. Custom ranges use
 * the same syntax as the split tool: 1-3, 5, 8-.
 */
export function resolvePageSelection(
  mode: PageSelectionMode,
  custom: string,
  pageCount: number,
): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new RangeError('This PDF has no pages to work with.');
  }

  if (mode === 'all') return Array.from({ length: pageCount }, (_, index) => index + 1);
  if (mode === 'first') return [1];
  if (mode === 'last') return [pageCount];
  if (mode === 'odd') {
    return Array.from({ length: pageCount }, (_, index) => index + 1).filter((page) => page % 2 === 1);
  }
  if (mode === 'even') {
    return Array.from({ length: pageCount }, (_, index) => index + 1).filter((page) => page % 2 === 0);
  }

  const ranges = parsePageRanges(custom, pageCount);
  return rangesToPageIndices(ranges).map((index) => index + 1);
}

export function describePageSelection(pages: number[], pageCount: number): string {
  if (!pages.length) return 'No pages selected';
  if (pages.length === pageCount) return `All ${pageCount} pages`;
  if (pages.length === 1) return `Page ${pages[0]}`;
  return `${pages.length} of ${pageCount} pages`;
}
