'use client';

import { Check } from 'lucide-react';
import { usePageThumbnails } from '@/hooks/use-page-thumbnails';
import { cx } from '@/lib/format';
import type { PdfInput } from '@/types/pdf';

/**
 * A visual page selector shared by Extract and Delete. Thumbnails are rendered
 * locally with pdf.js; pages beyond the thumbnail cap still appear as numbered
 * tiles so every page remains selectable.
 */
export function PageThumbnailPicker({
  input,
  totalPages,
  selected,
  onToggle,
  onSelectAll,
  onClear,
  disabled = false,
  maxThumbnails = 150,
  maxTiles = 500,
}: {
  input: PdfInput;
  totalPages: number;
  /** Zero-based page indices. */
  selected: number[];
  onToggle: (index: number) => void;
  onSelectAll: () => void;
  onClear: () => void;
  disabled?: boolean;
  maxThumbnails?: number;
  maxTiles?: number;
}) {
  const { thumbs, loading, renderedCount, error } = usePageThumbnails(input, {
    maxPages: maxThumbnails,
    width: 130,
  });
  const selectedSet = new Set(selected);
  const tileCount = Math.min(totalPages, maxTiles);

  return (
    <div className="rounded-2xl border border-line bg-paper/60 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-ink">Pick pages visually</p>
          <p className="text-[11px] text-ink-muted">
            {selected.length} selected · click a page to toggle it
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSelectAll}
            disabled={disabled}
            className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-mint-300 hover:text-mint-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 disabled:pointer-events-none disabled:opacity-40"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={disabled || selected.length === 0}
            className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-medium text-ink transition-colors hover:border-mint-300 hover:text-mint-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 disabled:pointer-events-none disabled:opacity-40"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="mt-3 max-h-[46vh] overflow-y-auto pr-1 sm:max-h-[420px]">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {Array.from({ length: tileCount }, (_, index) => {
            const thumb = thumbs[index];
            const isSelected = selectedSet.has(index);
            return (
              <button
                key={index}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${isSelected ? 'Deselect' : 'Select'} page ${index + 1}`}
                disabled={disabled}
                onClick={() => onToggle(index)}
                className={cx(
                  'group relative rounded-xl border-2 bg-white p-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 disabled:pointer-events-none disabled:opacity-50',
                  isSelected
                    ? 'border-mint-500 ring-1 ring-mint-300'
                    : 'border-line hover:border-mint-300',
                )}
              >
                <span className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg bg-paper">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumb}
                      alt={`Page ${index + 1} preview`}
                      draggable={false}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : loading && index < maxThumbnails ? (
                    <span
                      className="h-full w-full animate-pulse bg-gradient-to-b from-line/40 to-line/10"
                      aria-label={`Rendering preview for page ${index + 1}`}
                    />
                  ) : (
                    <span className="font-display text-xl tabular-nums text-ink-muted/60">
                      {index + 1}
                    </span>
                  )}

                  {isSelected ? (
                    <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-mint-600 text-white shadow-sm">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : null}

                  <span className="absolute bottom-1 left-1 rounded bg-white/90 px-1 py-0.5 text-[9px] text-ink-muted ring-1 ring-line">
                    p. {index + 1}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
        {error
          ? error
          : loading
            ? `Rendering previews ${renderedCount}/${Math.min(totalPages, maxThumbnails)}…`
            : totalPages > maxThumbnails
              ? `Previews are shown for the first ${maxThumbnails} pages. The range box still works for every page.`
              : 'Previews are rendered on this device. The range box above stays in sync.'}
      </p>
      {totalPages > maxTiles ? (
        <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
          The picker shows the first {maxTiles} pages. Use the range box for pages beyond {maxTiles}.
        </p>
      ) : null}
    </div>
  );
}
