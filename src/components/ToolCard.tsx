'use client';

import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import { ToolIcon } from '@/components/ToolIcon';
import { useFavorites } from '@/hooks/use-frecency';
import { NEW_TOOL_SLUGS, TOOLS, TOOL_ALIASES } from '@/lib/tools';

// Re-exported for existing client importers; the canonical definition
// lives in '@/lib/tool-grid' so Server Components can use it safely.
export { TOOL_GRID } from '@/lib/tool-grid';

export function ToolCard({ slug }: { slug: string }) {
  const { favorites, toggleFavorite } = useFavorites();
  const tool = TOOLS.find((item) => item.slug === slug);
  if (!tool) return null;
  const isNew = NEW_TOOL_SLUGS.has(tool.slug);
  const isFavorite = favorites.includes(tool.slug);

  // The star is a sibling of the Link (never nested inside it), so the
  // card stays one link with a separate 44px toggle overlaid top-right.
  return (
    <div className="relative h-full">
      <Link
        href={`/tools/${tool.slug}`}
        className="group flex h-full min-h-[136px] flex-col rounded-xl border border-line bg-white p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-mint-300 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 sm:min-h-[146px] sm:p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint-50 text-mint-700 transition-colors group-hover:bg-mint-600 group-hover:text-white sm:h-11 sm:w-11">
            <ToolIcon name={tool.icon} className="h-[19px] w-[19px] sm:h-5 sm:w-5" />
          </span>
          {isNew ? (
            // mr clears the overlaid star button in the top-right corner.
            <span className="mr-10 rounded-full bg-mint-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-mint-800 ring-1 ring-mint-200">
              New!
            </span>
          ) : null}
        </div>

        <span className="mt-3 text-[13px] font-semibold leading-snug text-ink sm:text-sm">{tool.name}</span>
        {TOOL_ALIASES[tool.slug] ? (
          <span className="mt-0.5 truncate text-[9px] font-medium text-mint-700 sm:text-[10px]">
            {TOOL_ALIASES[tool.slug]}
          </span>
        ) : null}
        <span className="mt-1 line-clamp-2 flex-1 text-[11px] leading-relaxed text-ink-muted sm:text-xs">
          {tool.blurb}
        </span>

        <span className="mt-2.5 flex items-center justify-between gap-2 border-t border-line/70 pt-2 text-[9px] font-semibold uppercase tracking-[0.08em] sm:text-[10px]">
          <span className="text-mint-700">{tool.amount === 0 ? 'Free' : `$${tool.amount}`}</span>
          <ArrowRight
            className="h-3.5 w-3.5 text-ink-muted/40 transition-transform group-hover:translate-x-0.5 group-hover:text-mint-700"
            aria-hidden="true"
          />
        </span>
      </Link>

      <button
        type="button"
        onClick={() => toggleFavorite(tool.slug)}
        aria-pressed={isFavorite}
        aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
        className="absolute right-1 top-1 z-10 grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
      >
        <Star
          className={isFavorite ? 'h-5 w-5 text-amber-500' : 'h-5 w-5 text-ink-muted/50 transition-colors hover:text-amber-600'}
          fill={isFavorite ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
