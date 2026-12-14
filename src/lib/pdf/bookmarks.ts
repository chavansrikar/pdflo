import type { PdfInput } from '@/types/pdf';
import { safeBaseName } from '@/lib/format';
import { uniqueName } from './batch';
import { PdfError } from './errors';
import { openPdfDocument } from './render';
import { splitPdf } from './split';
import './modern-polyfills';

export const NO_BOOKMARKS_MESSAGE = 'No bookmarks found — use Split PDF for manual ranges.';

export type Bookmark = {
  title: string;
  /** One-based page number. */
  page: number;
};

export type BookmarkRange = {
  title: string;
  /** One-based inclusive start page. */
  from: number;
  /** One-based inclusive end page. */
  to: number;
};

/** Loose shape of a raw pdf.js outline node (see `getOutline()`). */
export type OutlineItemInput = {
  title?: unknown;
  dest?: unknown;
  items?: unknown;
};

export type FlatEntry = {
  title: string;
  /** One-based page number, or `null` when the destination cannot be resolved. */
  page: number | null;
  depth: number;
};

/**
 * Zero-based page indices (as returned by pdf.js `getPageIndex`) keyed by
 * page-ref object, by `"num:gen"` ref string, or by named-destination string.
 */
export type PageIndexMapping =
  | Map<unknown, number>
  | Readonly<Record<string, number>>;

export type SplitByBookmarksFile = {
  name: string;
  bytes: Uint8Array;
};

export type SplitByBookmarksResult = {
  files: SplitByBookmarksFile[];
  bookmarks: Bookmark[];
  ranges: BookmarkRange[];
};

function cleanTitle(value: unknown): string {
  const title = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return title || 'Untitled bookmark';
}

function refKey(ref: unknown): string | null {
  if (!ref || typeof ref !== 'object') return null;
  const candidate = ref as { num?: unknown; gen?: unknown };
  if (typeof candidate.num !== 'number' || !Number.isFinite(candidate.num)) return null;
  const gen = typeof candidate.gen === 'number' && Number.isFinite(candidate.gen) ? candidate.gen : 0;
  return `${candidate.num}:${gen}`;
}

function lookupMapping(mapping: PageIndexMapping | undefined, candidates: unknown[]): number | null {
  if (!mapping) return null;
  for (const candidate of candidates) {
    if (candidate === undefined || candidate === null) continue;
    if (mapping instanceof Map) {
      const hit = mapping.get(candidate);
      if (hit !== undefined) return hit;
    } else if (typeof candidate === 'string') {
      const hit = mapping[candidate];
      if (hit !== undefined) return hit;
    }
    const key = refKey(candidate);
    if (key) {
      const hit = mapping instanceof Map ? mapping.get(key) : mapping[key];
      if (hit !== undefined) return hit;
    }
  }
  return null;
}

/** Resolves a raw destination to a zero-based page index, or `null`. */
function destPageIndex(dest: unknown, mapping?: PageIndexMapping): number | null {
  if (dest === null || dest === undefined) return null;

  const fromMapping = lookupMapping(mapping, [dest]);
  if (fromMapping !== null) return fromMapping;

  if (typeof dest === 'number') {
    return Number.isInteger(dest) && dest >= 0 ? dest : null;
  }

  if (Array.isArray(dest)) {
    const first: unknown = dest[0];
    if (typeof first === 'number') {
      return Number.isInteger(first) && first >= 0 ? first : null;
    }
    return lookupMapping(mapping, [first]);
  }

  // A bare page-ref object.
  return lookupMapping(mapping, [dest]);
}

/**
 * Flattens a raw outline tree (pdf.js `getOutline()` nodes) depth-first,
 * parents before children. `pageIndices` maps page refs (or named
 * destinations) to zero-based page indices; entries whose destination
 * cannot be resolved are kept with `page: null` so callers can decide
 * whether to drop them, but their children are still walked.
 */
export function flattenOutline(
  items: readonly OutlineItemInput[],
  pageIndices?: PageIndexMapping,
): FlatEntry[] {
  const out: FlatEntry[] = [];

  const walk = (list: unknown, depth: number): void => {
    if (!Array.isArray(list)) return;
    for (const raw of list) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as OutlineItemInput;
      const index = destPageIndex(item.dest, pageIndices);
      out.push({
        title: cleanTitle(item.title),
        page: index === null ? null : index + 1,
        depth,
      });
      walk(item.items, depth + 1);
    }
  };

  walk(items, 0);
  return out;
}

/**
 * Converts bookmark entries to inclusive one-based page ranges: each range
 * runs from its bookmark's page to the page before the next bookmark (the
 * last runs to `totalPages`). Entries outside the document are skipped and
 * entries that would produce an empty range (e.g. two bookmarks on the same
 * page — the earlier one) are dropped. Entries are considered in page order.
 */
export function outlineToRanges(
  entries: readonly { title: string; page: number }[],
  totalPages: number,
): BookmarkRange[] {
  if (!Number.isFinite(totalPages)) return [];
  const total = Math.floor(totalPages);
  if (total < 1) return [];

  const normalized = entries
    .map((entry) => ({
      title: cleanTitle(entry?.title),
      page: entry && Number.isFinite(entry.page) ? Math.floor(entry.page) : Number.NaN,
    }))
    .filter((entry) => Number.isInteger(entry.page) && entry.page >= 1 && entry.page <= total)
    .sort((a, b) => a.page - b.page);

  const ranges: BookmarkRange[] = [];
  for (let index = 0; index < normalized.length; index += 1) {
    const entry = normalized[index]!;
    const next = normalized[index + 1];
    const to = next ? next.page - 1 : total;
    if (to < entry.page) continue;
    ranges.push({ title: entry.title, from: entry.page, to });
  }
  return ranges;
}

/** Makes a bookmark title safe to use as (part of) a file name. */
export function sanitizeBookmarkTitle(title: string, fallbackPage?: number): string {
  const cleaned = String(title ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-\s.]+/u, '')
    .replace(/[-\s.]+$/u, '')
    .slice(0, 80)
    .trim()
    .replace(/^[-\s.]+/u, '')
    .replace(/[-\s.]+$/u, '');
  if (cleaned) return cleaned;
  return fallbackPage !== undefined && Number.isInteger(fallbackPage) && fallbackPage >= 1
    ? `bookmark-${fallbackPage}`
    : 'bookmark';
}

async function readBookmarksAndPageCount(
  input: PdfInput,
): Promise<{ bookmarks: Bookmark[]; totalPages: number }> {
  const document = await openPdfDocument(input.data);
  try {
    const totalPages = document.numPages;
    const outline = (await document.getOutline().catch(() => null)) as
      | OutlineItemInput[]
      | null;
    if (!outline?.length) return { bookmarks: [], totalPages };

    const mapping = new Map<unknown, number>();
    const refCache = new Map<string, Promise<number | null>>();
    const namedCache = new Map<string, Promise<number | null>>();

    const resolveRef = (ref: unknown): Promise<number | null> => {
      const key = refKey(ref);
      if (key) {
        const cached = refCache.get(key);
        if (cached) return cached;
      }
      const promise = document
        .getPageIndex(ref as Parameters<typeof document.getPageIndex>[0])
        .then((index) => (Number.isInteger(index) && index >= 0 ? index : null))
        .catch(() => null);
      if (key) refCache.set(key, promise);
      return promise;
    };

    const resolveDest = async (dest: unknown): Promise<number | null> => {
      if (dest === null || dest === undefined) return null;
      if (typeof dest === 'string') {
        let cached = namedCache.get(dest);
        if (!cached) {
          cached = (async () => {
            const explicit = await document.getDestination(dest).catch(() => null);
            return explicit ? resolveDest(explicit) : null;
          })();
          namedCache.set(dest, cached);
        }
        return cached;
      }
      if (typeof dest === 'number') {
        return Number.isInteger(dest) && dest >= 0 ? dest : null;
      }
      if (Array.isArray(dest)) {
        const first: unknown = dest[0];
        if (typeof first === 'number') {
          return Number.isInteger(first) && first >= 0 ? first : null;
        }
        if (first === undefined || first === null) return null;
        return resolveRef(first);
      }
      return resolveRef(dest);
    };

    const collect = async (list: unknown): Promise<void> => {
      if (!Array.isArray(list)) return;
      for (const raw of list) {
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as OutlineItemInput;
        const index = await resolveDest(item.dest);
        if (index !== null) {
          if (typeof item.dest === 'string') mapping.set(item.dest, index);
          const ref: unknown = Array.isArray(item.dest) ? item.dest[0] : item.dest;
          if (ref && typeof ref === 'object') {
            mapping.set(ref, index);
            const key = refKey(ref);
            if (key) mapping.set(key, index);
          }
        }
        await collect(item.items);
      }
    };

    await collect(outline);

    const bookmarks = flattenOutline(outline, mapping)
      .filter(
        (entry): entry is FlatEntry & { page: number } =>
          entry.page !== null && entry.page >= 1 && entry.page <= totalPages,
      )
      .map((entry) => ({ title: entry.title, page: entry.page }));

    return { bookmarks, totalPages };
  } finally {
    try {
      await document.loadingTask.destroy();
    } catch {
      // The document is already gone; nothing to clean up.
    }
  }
}

/**
 * Reads a PDF's outline (bookmarks) with one-based page numbers, in outline
 * order. Returns an empty array when the PDF has no outline (or none of its
 * destinations resolve to a page in the document).
 */
export async function readBookmarks(input: PdfInput): Promise<Bookmark[]> {
  const { bookmarks } = await readBookmarksAndPageCount(input);
  return bookmarks;
}

/**
 * Splits a PDF into one PDF per bookmark range (see {@link outlineToRanges}),
 * naming each part after its bookmark. Throws when the PDF has no usable
 * bookmarks.
 */
export async function splitByBookmarks(input: PdfInput): Promise<SplitByBookmarksResult> {
  const { bookmarks, totalPages } = await readBookmarksAndPageCount(input);
  if (!bookmarks.length) {
    throw new PdfError(NO_BOOKMARKS_MESSAGE, 'unsupported');
  }

  const ranges = outlineToRanges(bookmarks, totalPages);
  if (!ranges.length) {
    throw new PdfError(NO_BOOKMARKS_MESSAGE, 'unsupported');
  }

  const groups = ranges.map((range) => ({
    label: sanitizeBookmarkTitle(range.title, range.from),
    pages: Array.from({ length: range.to - range.from + 1 }, (_, offset) => range.from - 1 + offset),
  }));

  const outputs = await splitPdf(input, groups);
  const base = safeBaseName(input.name);
  const used = new Set<string>();
  const files: SplitByBookmarksFile[] = outputs.map((output, index) => {
    const range = ranges[index];
    const slug = sanitizeBookmarkTitle(range?.title ?? output.name, range?.from);
    return { name: uniqueName(`${base}-${slug}.pdf`, used), bytes: output.data };
  });

  return { files, bookmarks, ranges };
}
