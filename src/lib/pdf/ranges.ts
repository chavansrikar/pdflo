export type PageRange = {
  start: number;
  end: number;
};

export type SplitMode = 'each' | 'every' | 'ranges';

export type SplitGroup = {
  label: string;
  /** Zero-based page indices, in output order. */
  pages: number[];
};

const MAX_RANGE_GROUPS = 200;

function assertPageCount(pageCount: number): void {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new RangeError('This PDF has no pages to work with.');
  }
}

function parseToken(token: string, pageCount: number): PageRange {
  const cleaned = token.trim();
  if (!cleaned) {
    throw new RangeError('Enter page numbers like 1-3, 5, or 8-.');
  }

  if (/^\d+$/.test(cleaned)) {
    const page = Number(cleaned);
    if (page < 1 || page > pageCount) {
      throw new RangeError(`Page ${page} is out of range. This PDF has ${pageCount} pages.`);
    }
    return { start: page, end: page };
  }

  const match = /^(\d+)?\s*-\s*(\d+)?$/.exec(cleaned);
  if (!match) {
    throw new RangeError(`“${cleaned}” is not a page range. Use numbers like 1-3, 5, or 8-.`);
  }

  const start = match[1] ? Number(match[1]) : 1;
  const end = match[2] ? Number(match[2]) : pageCount;

  if (start < 1 || end > pageCount) {
    throw new RangeError(`That range goes past the edge of this ${pageCount}-page PDF.`);
  }
  if (end < start) {
    throw new RangeError(`“${cleaned}” is backwards. Start with the lower page number.`);
  }

  return { start, end };
}

/**
 * Parses input such as "1-3, 5, 8-" into inclusive 1-based ranges.
 * Open-ended ranges (12- or -5) use the document boundaries.
 */
export function parsePageRanges(input: string, pageCount: number): PageRange[] {
  assertPageCount(pageCount);
  const cleaned = input.trim();
  if (!cleaned) {
    throw new RangeError('Enter at least one page or range.');
  }

  const tokens = cleaned
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean);

  if (!tokens.length) {
    throw new RangeError('Enter at least one page or range.');
  }
  if (tokens.length > MAX_RANGE_GROUPS) {
    throw new RangeError(`Split into ${MAX_RANGE_GROUPS} outputs or fewer at a time.`);
  }

  return tokens.map((token) => parseToken(token, pageCount));
}

/** Converts 1-based ranges into unique zero-based page indices, preserving order. */
export function rangesToPageIndices(ranges: PageRange[]): number[] {
  const indices: number[] = [];
  const seen = new Set<number>();
  for (const range of ranges) {
    for (let page = range.start; page <= range.end; page += 1) {
      const index = page - 1;
      if (!seen.has(index)) {
        seen.add(index);
        indices.push(index);
      }
    }
  }
  return indices;
}

/**
 * Formats zero-based page indices back into the same compact range syntax the
 * tool inputs accept: [0, 1, 2, 4] becomes "1-3, 5". Consecutive runs are
 * collapsed in the order they appear, so a custom extract order is preserved.
 */
export function formatPageIndices(indices: number[]): string {
  if (!indices.length) return '';

  const parts: string[] = [];
  let start = indices[0]!;
  let previous = start;

  for (let index = 1; index < indices.length; index += 1) {
    const current = indices[index]!;
    if (current === previous + 1) {
      previous = current;
      continue;
    }
    parts.push(start === previous ? String(start + 1) : `${start + 1}-${previous + 1}`);
    start = current;
    previous = current;
  }

  parts.push(start === previous ? String(start + 1) : `${start + 1}-${previous + 1}`);
  return parts.join(', ');
}

export function rangeLabel(range: PageRange): string {
  return range.start === range.end ? `page-${range.start}` : `pages-${range.start}-${range.end}`;
}

/**
 * Builds the output groups for each split mode.
 */
export function buildSplitGroups(
  mode: SplitMode,
  pageCount: number,
  options: { customRanges?: string; everyN?: number } = {},
): SplitGroup[] {
  assertPageCount(pageCount);

  if (mode === 'each') {
    return Array.from({ length: pageCount }, (_, index) => ({
      label: `page-${index + 1}`,
      pages: [index],
    }));
  }

  if (mode === 'every') {
    const size = Math.floor(Number(options.everyN));
    if (!Number.isInteger(size) || size < 1) {
      throw new RangeError('Enter how many pages should go in each file.');
    }
    if (size > pageCount) {
      throw new RangeError(`This PDF only has ${pageCount} pages.`);
    }
    const groups: SplitGroup[] = [];
    for (let start = 0; start < pageCount; start += size) {
      const end = Math.min(start + size, pageCount);
      groups.push({
        label: start + 1 === end ? `page-${start + 1}` : `pages-${start + 1}-${end}`,
        pages: Array.from({ length: end - start }, (_, offset) => start + offset),
      });
    }
    return groups;
  }

  const ranges = parsePageRanges(options.customRanges ?? '', pageCount);
  return ranges.map((range) => ({
    label: rangeLabel(range),
    pages: Array.from({ length: range.end - range.start + 1 }, (_, offset) => range.start - 1 + offset),
  }));
}

/** Summary used in the UI, e.g. "Creates 4 PDFs · 12 pages total". */
export function describeSplitGroups(groups: SplitGroup[]): string {
  const pages = groups.reduce((sum, group) => sum + group.pages.length, 0);
  return `${groups.length} ${groups.length === 1 ? 'PDF' : 'PDFs'} · ${pages} ${pages === 1 ? 'page' : 'pages'} total`;
}
