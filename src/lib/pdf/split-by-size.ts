import type { NamedBytes, PdfInput, ProgressCallback } from '@/types/pdf';
import { PdfError } from './errors';
import { loadPdf } from './io';
import { splitPdf } from './split';

/** Hard cap for split-by-size: greedy trial-building an unbounded document is too costly. */
export const MAX_SPLIT_BY_SIZE_PAGES = 200;

export type SplitBySizeResult = {
  outputs: NamedBytes[];
  /** 1-based page numbers whose single-page PDF alone exceeds the target. */
  oversizePages: number[];
};

/**
 * Splits a PDF into consecutive parts of at most `targetBytes` each, copying
 * pages (never re-rendering them).
 *
 * Strategy: greedy accumulation — pages are added to the current part one at
 * a time, trial-building each candidate part with `splitPdf` and checking its
 * actual serialized size. When a candidate would exceed the target, the
 * current part is closed and a new one starts with that page. The resulting
 * groups are then verified by rebuilding them with their final part labels;
 * any group still over target with more than one page is halved recursively
 * until it fits or is reduced to single pages. Single pages that exceed the
 * target on their own are emitted as-is and reported in `oversizePages`.
 *
 * Trial-building is expensive on unbounded documents, so inputs with more
 * than {@link MAX_SPLIT_BY_SIZE_PAGES} pages are rejected up front. A whole
 * document that already fits is returned as a single part without the greedy
 * pass.
 */
export async function splitPdfBySize(
  input: PdfInput,
  targetBytes: number,
  onProgress?: ProgressCallback,
): Promise<SplitBySizeResult> {
  if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
    throw new RangeError('Target file size must be greater than 0 bytes.');
  }

  const source = await loadPdf(input.data);
  const pageCount = source.getPageCount();
  if (!pageCount) throw new PdfError('This PDF has no pages.', 'empty');
  if (pageCount > MAX_SPLIT_BY_SIZE_PAGES) {
    throw new RangeError(
      `Split by size works with PDFs of ${MAX_SPLIT_BY_SIZE_PAGES} pages or fewer. This PDF has ${pageCount} pages — split it into smaller pieces first, or use another split mode.`,
    );
  }

  // Trial-build one group via splitPdf. Labels are always fixed-width
  // ("part-001") so a trial's serialized size matches the final part's size
  // regardless of its eventual part number. splitPdf derives each file name
  // from safeBaseName(input.name) plus this label: "<base>-part-001.pdf".
  const buildGroup = async (pages: number[], label: string): Promise<NamedBytes> => {
    const [built] = await splitPdf(input, [{ label, pages }]);
    return built!;
  };
  const partLabel = (partNumber: number): string => `part-${String(partNumber).padStart(3, '0')}`;

  const allPages = Array.from({ length: pageCount }, (_, index) => index);

  // Whole document already fits: one trial build settles it.
  const whole = await buildGroup(allPages, partLabel(1));
  if (whole.data.byteLength <= targetBytes) {
    onProgress?.(pageCount, pageCount);
    return { outputs: [whole], oversizePages: [] };
  }

  // Greedy accumulation with trial builds.
  const groups: number[][] = [];
  let current: number[] = [];
  for (let page = 0; page < pageCount; page += 1) {
    const candidate = [...current, page];
    const trial = await buildGroup(candidate, partLabel(1));
    if (trial.data.byteLength <= targetBytes) {
      current = candidate;
    } else if (!current.length) {
      // A single oversize page: close it on its own; verification below flags it.
      groups.push(candidate);
    } else {
      groups.push(current);
      current = [page];
    }
    onProgress?.(page + 1, pageCount);
  }
  if (current.length) groups.push(current);

  // Verification pass: rebuild each group with its final label and halve
  // recursively while it is over target and has more than one page.
  const outputs: NamedBytes[] = [];
  const oversizePages: number[] = [];
  let nextPart = 1;

  async function resolveGroup(pages: number[]): Promise<void> {
    const built = await buildGroup(pages, partLabel(nextPart));
    if (built.data.byteLength <= targetBytes || pages.length === 1) {
      outputs.push(built);
      if (built.data.byteLength > targetBytes) {
        oversizePages.push(pages[0]! + 1);
      }
      nextPart += 1;
      return;
    }
    const midpoint = Math.ceil(pages.length / 2);
    await resolveGroup(pages.slice(0, midpoint));
    await resolveGroup(pages.slice(midpoint));
  }

  for (const group of groups) {
    await resolveGroup(group);
  }

  return { outputs, oversizePages };
}
