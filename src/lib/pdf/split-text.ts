import { extractText, type ExtractedPage } from '@/lib/convert/text-extract';
import { safeBaseName } from '@/lib/format';
import type { PdfInput } from '@/types/pdf';
import { uniqueName } from './batch';
import { splitPdf } from './split';
import './modern-polyfills';

export type TextMatchMode = 'contains' | 'exact-line';

export type FindSplitPagesOptions = {
  /** `'contains'` (default) matches a page when the text appears anywhere on it; `'exact-line'` requires a whole line to equal the query. */
  mode?: TextMatchMode;
  /** When false (the default), matching ignores letter case. */
  caseSensitive?: boolean;
};

export type RangesFromMatchesOptions = {
  /**
   * When true, the first matching page starts the first part, so pages before
   * it are left out — every match, including the first, starts a new part.
   * When false (the default), part 1 begins on page 1 and each subsequent
   * matching page begins a new part, so no pages are dropped.
   */
  startAtFirstMatch?: boolean;
  /** Alias for {@link RangesFromMatchesOptions.startAtFirstMatch}. */
  includeFirstMatch?: boolean;
};

export type SplitByTextOptions = FindSplitPagesOptions & RangesFromMatchesOptions;

export type SplitTextRange = {
  /** One-based inclusive start page. */
  from: number;
  /** One-based inclusive end page. */
  to: number;
};

export type SplitByTextFile = {
  name: string;
  bytes: Uint8Array;
};

export type SplitByTextResult = {
  files: SplitByTextFile[];
  /** One-based pages where the query matched, ascending. */
  matchPages: number[];
  ranges: SplitTextRange[];
  totalPages: number;
};

export const EMPTY_QUERY_MESSAGE = 'Enter the text a new part should start with.';
export const NO_TEXT_MATCHES_MESSAGE =
  'No pages contain that text. Try different wording, or split a searchable PDF that has a text layer.';

const MAX_TEXT_PAGES_MESSAGE = /500 pages or fewer/;

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeQuery(query: string): string {
  const needle = normalizeText(query);
  if (!needle) {
    throw new RangeError(EMPTY_QUERY_MESSAGE);
  }
  return needle;
}

function assertMode(mode: TextMatchMode): TextMatchMode {
  if (mode !== 'contains' && mode !== 'exact-line') {
    throw new RangeError('Choose how the text should be matched.');
  }
  return mode;
}

function fold(value: string, caseSensitive: boolean): string {
  return caseSensitive ? value : value.toLowerCase();
}

function pageMatches(
  page: ExtractedPage,
  needle: string,
  mode: TextMatchMode,
  caseSensitive: boolean,
): boolean {
  const foldedNeedle = fold(needle, caseSensitive);
  if (mode === 'exact-line') {
    return (page.lines ?? []).some(
      (line) => fold(normalizeText(line?.text), caseSensitive) === foldedNeedle,
    );
  }
  const haystack = fold(
    normalizeText(page.text || (page.lines ?? []).map((line) => line?.text ?? '').join('\n')),
    caseSensitive,
  );
  return haystack.includes(foldedNeedle);
}

async function scanForText(
  input: PdfInput,
  query: string,
  opts: FindSplitPagesOptions,
): Promise<{ matchPages: number[]; totalPages: number; needle: string }> {
  const needle = normalizeQuery(query);
  const mode = assertMode(opts.mode ?? 'contains');
  const caseSensitive = opts.caseSensitive ?? false;

  let document: Awaited<ReturnType<typeof extractText>>;
  try {
    document = await extractText(input);
  } catch (caught) {
    if (caught instanceof RangeError && MAX_TEXT_PAGES_MESSAGE.test(caught.message)) {
      throw new RangeError(
        'Split by text works with PDFs of 500 pages or fewer. Split the PDF first, then split each part by text.',
      );
    }
    throw caught;
  }

  const matchPages = document.pages
    .filter((page) => pageMatches(page, needle, mode, caseSensitive))
    .map((page) => page.pageNumber);

  return { matchPages, totalPages: document.pageCount, needle };
}

/**
 * Converts matching pages to inclusive one-based ranges. By default part 1
 * begins on page 1 and each subsequent matching page begins a new part, so
 * `rangesFromMatches(3, [2])` is `[{ from: 1, to: 1 }, { from: 2, to: 3 }]`.
 * With `startAtFirstMatch`, the first match starts part 1 instead and any
 * pages before it are omitted. Duplicate, out-of-range, and non-finite match
 * pages are ignored; no matches (or an empty document) yields no ranges.
 */
export function rangesFromMatches(
  totalPages: number,
  matchPages: readonly number[],
  opts: RangesFromMatchesOptions = {},
): SplitTextRange[] {
  if (!Number.isFinite(totalPages)) return [];
  const total = Math.floor(totalPages);
  if (total < 1) return [];

  const matches = [
    ...new Set(
      (matchPages ?? [])
        .map((page) => (Number.isFinite(page) ? Math.floor(page) : Number.NaN))
        .filter((page) => Number.isInteger(page) && page >= 1 && page <= total),
    ),
  ].sort((a, b) => a - b);

  if (!matches.length) return [];

  const startAtFirstMatch = opts.startAtFirstMatch ?? opts.includeFirstMatch ?? false;
  const starts = startAtFirstMatch
    ? matches
    : [...new Set([1, ...matches.filter((page) => page > 1)])];

  return starts
    .map((from, index) => ({
      from,
      to: (starts[index + 1] ?? total + 1) - 1,
    }))
    .filter((range) => range.to >= range.from);
}

/**
 * Finds the one-based page numbers where `query` matches the PDF's text
 * layer (see {@link FindSplitPagesOptions} for the match modes). A page is
 * listed once even if the text appears several times on it. Throws a
 * `RangeError` for an empty query; returns `[]` when nothing matches.
 */
export async function findSplitPages(
  input: PdfInput,
  query: string,
  opts: FindSplitPagesOptions = {},
): Promise<number[]> {
  const { matchPages } = await scanForText(input, query, opts);
  return matchPages;
}

/**
 * Splits a PDF before each page where `query` matches (see
 * {@link rangesFromMatches} for how the ranges are formed). Output files are
 * named `<name>-part-N.pdf`. Throws a `RangeError` for an empty query or
 * when no page matches.
 */
export async function splitByText(
  input: PdfInput,
  query: string,
  opts: SplitByTextOptions = {},
): Promise<SplitByTextResult> {
  const { matchPages, totalPages } = await scanForText(input, query, opts);
  if (!matchPages.length) {
    throw new RangeError(NO_TEXT_MATCHES_MESSAGE);
  }

  const ranges = rangesFromMatches(totalPages, matchPages, opts);
  if (!ranges.length) {
    throw new RangeError(NO_TEXT_MATCHES_MESSAGE);
  }

  const groups = ranges.map((range, index) => ({
    label: `part-${index + 1}`,
    pages: Array.from({ length: range.to - range.from + 1 }, (_, offset) => range.from - 1 + offset),
  }));

  const outputs = await splitPdf(input, groups);
  const base = safeBaseName(input.name);
  const used = new Set<string>();
  const files: SplitByTextFile[] = outputs.map((output, index) => ({
    name: uniqueName(`${base}-part-${index + 1}.pdf`, used),
    bytes: output.data,
  }));

  return { files, matchPages, ranges, totalPages };
}
