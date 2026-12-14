'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, History, Search, Sparkles, X } from 'lucide-react';
import { ToolIcon } from '@/components/ToolIcon';
import { toolMatchesQuery } from '@/components/tool-search';
import { useRecentTools } from '@/hooks/use-frecency';
import { POPULAR_TOOLS, TOOLS, type Tool, type ToolCategory } from '@/lib/tools';

type FilterId = 'all' | ToolCategory;

const FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'organize', label: 'Organize' },
  { id: 'optimize', label: 'Optimize' },
  { id: 'convert', label: 'Convert' },
  { id: 'edit', label: 'Edit' },
  { id: 'secure', label: 'Secure' },
];

function ToolTile({ tool }: { tool: Tool }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="flex min-h-[118px] touch-manipulation flex-col rounded-xl border border-line bg-white p-3 shadow-sm transition-colors hover:border-mint-400 hover:bg-mint-50/60 active:bg-mint-50"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-mint-50 text-mint-700">
        <ToolIcon name={tool.icon} className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug text-ink">
        {tool.name}
      </span>
      <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-ink-muted">{tool.blurb}</span>
    </Link>
  );
}

/**
 * Responsive tile grid instead of a single linear column: 2 columns on
 * phones, 3 from 420px, 4 from sm — so most-used and category tools take
 * roughly half the vertical scroll at 375px (same rhythm as the desktop
 * ToolCard grid in the directory).
 */
function ToolList({ tools }: { tools: readonly Tool[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 min-[420px]:grid-cols-3 sm:grid-cols-4">
      {tools.map((tool) => (
        <ToolTile key={tool.slug} tool={tool} />
      ))}
    </div>
  );
}

/**
 * Compact mobile tool browser. Category pills keep every tool reachable in
 * one short scroll instead of pushing them below a long hero. The popular
 * tools sit above the full list (mirroring the desktop hero panel in
 * page.tsx) so they come first on small screens too; this section stays
 * lg:hidden because the desktop homepage already renders popular + all.
 */
export function HomeToolBrowser() {
  const [active, setActive] = useState<FilterId>('all');
  const [query, setQuery] = useState('');
  const { recent } = useRecentTools();
  const trimmed = query.trim();

  const filtered = useMemo(
    () =>
      TOOLS.filter(
        (tool) =>
          (active === 'all' || tool.category === active) && toolMatchesQuery(tool, trimmed),
      ),
    [active, trimmed],
  );

  const popular = useMemo(
    () => POPULAR_TOOLS.filter((tool) => toolMatchesQuery(tool, trimmed)),
    [trimmed],
  );

  const showPopular = !trimmed && active === 'all';

  const recentTools = useMemo(
    () =>
      recent
        .map((visit) => TOOLS.find((tool) => tool.slug === visit.slug))
        .filter((tool): tool is (typeof TOOLS)[number] => Boolean(tool)),
    [recent],
  );

  const showRecent = !trimmed && recentTools.length > 0;

  return (
    <section className="border-b border-line lg:hidden">
      <div className="px-4 py-7">
        <h2 className="text-xl font-bold leading-tight tracking-tight text-ink">
          Every tool you need to work with PDFs
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
          {TOOLS.length} free tools. Private, unlimited, and processed on your device.
        </p>

        <div className="relative mt-4">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tools — merge, compress, sign…"
            aria-label="Search PDF tools"
            className="h-11 w-full rounded-xl border border-line bg-white pl-10 pr-10 text-sm text-ink shadow-sm placeholder:text-ink-muted/70 focus:border-mint-400 focus:outline-none focus:ring-2 focus:ring-mint-400/20"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:bg-ink/5 hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <p aria-live="polite" className="mt-1.5 text-[11px] tabular-nums text-ink-muted">
          {trimmed
            ? `${filtered.length} ${filtered.length === 1 ? 'tool' : 'tools'} match “${trimmed}”`
            : `${TOOLS.length} tools`}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setActive(filter.id)}
              aria-pressed={active === filter.id}
              className={`min-h-[44px] w-full touch-manipulation rounded-full border px-4 text-sm font-semibold transition-colors active:scale-[0.97] sm:w-auto ${
                active === filter.id
                  ? 'border-ink bg-ink text-cream'
                  : 'border-line bg-white text-ink-soft hover:border-mint-400'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {showRecent ? (
          <div className="mt-5">
            <h3
              id="home-recent-tools"
              className="flex items-center gap-1.5 text-sm font-semibold text-ink"
            >
              <History className="h-3.5 w-3.5 text-mint-700" aria-hidden="true" />
              Jump back in
            </h3>
            <div
              aria-labelledby="home-recent-tools"
              className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {recentTools.map((tool) => (
                <Link
                  key={tool.slug}
                  href={`/tools/${tool.slug}`}
                  className="flex min-h-[44px] shrink-0 touch-manipulation items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 transition-colors hover:border-mint-400 active:bg-mint-50"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint-50 text-mint-700">
                    <ToolIcon name={tool.icon} className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="whitespace-nowrap text-sm font-semibold text-ink">
                    {tool.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}

        {showPopular ? (
          <>
            <h3 className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Sparkles className="h-3.5 w-3.5 text-mint-700" aria-hidden="true" />
              Most-used tools
            </h3>
            <div className="mt-2">
              <ToolList tools={popular} />
            </div>
            <div className="mt-5">
              <Link
                href="/tools"
                className="flex min-h-[44px] items-center justify-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition-colors hover:border-mint-400"
              >
                Browse all {TOOLS.length} tools in the full directory
              </Link>
            </div>
          </>
        ) : trimmed ? (
          filtered.length ? (
            <div className="mt-3">
              <ToolList tools={filtered} />
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-line bg-white p-5 text-sm text-ink-muted">
              No tool matches “{trimmed}”. Try another word or clear the search.
            </p>
          )
        ) : (
          <div className="mt-3">
            <ToolList tools={filtered} />
          </div>
        )}

        <Link
          href={trimmed ? `/tools?q=${encodeURIComponent(trimmed)}` : '/tools'}
          className="mt-4 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-mint-700 hover:underline"
        >
          {trimmed ? 'Open these results in the full directory' : 'Open the full directory'}
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
