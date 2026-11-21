'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search, Sparkles, X } from 'lucide-react';
import { AdSlot } from '@/components/AdSlot';
import { ToolIcon } from '@/components/ToolIcon';
import { Badge } from '@/components/ui';
import {
  POPULAR_SLUGS,
  TOOL_CATEGORIES,
  TOOLS,
  TOOLS_BY_CATEGORY,
  type ToolCategory,
} from '@/lib/tools';
import { cx } from '@/lib/format';

type Filter = 'all' | 'popular' | ToolCategory;

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All tools' },
  { id: 'popular', label: 'Popular' },
  ...Object.entries(TOOL_CATEGORIES).map(([id, value]) => ({
    id: id as ToolCategory,
    label: value.label,
  })),
];

function matches(tool: (typeof TOOLS)[number], query: string): boolean {
  if (!query) return true;
  const haystack = `${tool.name} ${tool.blurb} ${tool.keywords.join(' ')} ${tool.category}`.toLowerCase();
  return haystack.includes(query.toLowerCase());
}

function ToolCard({ slug }: { slug: string }) {
  const tool = TOOLS.find((item) => item.slug === slug);
  if (!tool) return null;
  const popular = POPULAR_SLUGS.includes(tool.slug as (typeof POPULAR_SLUGS)[number]);

  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group flex min-h-[132px] flex-col rounded-2xl border border-line bg-white p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-mint-300 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 sm:p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint-50 text-mint-700 transition-colors group-hover:bg-mint-600 group-hover:text-white sm:h-10 sm:w-10">
          <ToolIcon name={tool.icon} className="h-[18px] w-[18px]" />
        </span>
        {popular ? (
          <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-amber-700">
            Popular
          </span>
        ) : (
          <ArrowRight
            className="mt-1 h-3.5 w-3.5 text-ink-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-mint-700"
            aria-hidden="true"
          />
        )}
      </div>
      <span className="mt-3 text-[13px] font-medium leading-snug text-ink sm:text-sm">{tool.name}</span>
      <span className="mt-1 line-clamp-2 flex-1 text-[11px] leading-relaxed text-ink-muted sm:text-xs">
        {tool.blurb}
      </span>
    </Link>
  );
}

export function ToolsDirectory() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const trimmed = query.trim();

  const results = useMemo(
    () => TOOLS.filter((tool) => matches(tool, trimmed)),
    [trimmed],
  );

  const groups = useMemo(() => {
    const categories = TOOLS_BY_CATEGORY.map((group) => ({
      ...group,
      tools: group.tools.filter((tool) => matches(tool, trimmed)),
    })).filter((group) => group.tools.length > 0);

    if (filter === 'all') return categories;
    if (filter === 'popular') return [];
    return categories.filter((group) => group.category === filter);
  }, [trimmed, filter]);

  const popularResults = useMemo(
    () =>
      POPULAR_SLUGS.map((slug) => results.find((tool) => tool.slug === slug)).filter(
        (tool): tool is (typeof TOOLS)[number] => Boolean(tool),
      ),
    [results],
  );

  const showPopular = (filter === 'all' || filter === 'popular') && popularResults.length > 0;

  return (
    <div>
      <div className="sticky top-16 z-20 -mx-5 border-b border-line/70 bg-paper/92 px-5 py-3 backdrop-blur-md">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${TOOLS.length} tools — merge, compress, sign…`}
            aria-label="Search PDF tools"
            className="h-11 w-full rounded-xl border border-line bg-white pl-10 pr-10 text-sm text-ink shadow-sm placeholder:text-ink-muted/70 focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20"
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

        <div className="-mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={cx(
                'shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors sm:text-xs',
                filter === item.id
                  ? 'border-ink bg-ink text-cream'
                  : 'border-line bg-white text-ink-muted hover:border-ink/25 hover:text-ink',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filter === 'popular' ? (
        <section className="mt-8" aria-labelledby="popular-tools">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="popular-tools" className="flex items-center gap-2 font-display text-2xl tracking-tight text-ink">
                <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
                Most-used tools
              </h2>
              <p className="mt-1 text-xs text-ink-muted">The everyday jobs people open first.</p>
            </div>
            <span className="text-[11px] text-ink-muted">{popularResults.length} tools</span>
          </div>
          {popularResults.length ? (
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {popularResults.map((tool) => (
                <ToolCard key={tool.slug} slug={tool.slug} />
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-ink-muted">
              No popular tool matches “{trimmed}”. Try another word or clear the search.
            </p>
          )}
        </section>
      ) : null}

      {showPopular && filter === 'all' ? (
        <section className="mt-8" aria-labelledby="popular-tools-all">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="popular-tools-all" className="flex items-center gap-2 font-display text-2xl tracking-tight text-ink">
                <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
                Most-used tools
              </h2>
              <p className="mt-1 text-xs text-ink-muted">Start here if you are not sure which tool you need.</p>
            </div>
            <span className="text-[11px] text-ink-muted">Everyday jobs</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {popularResults.map((tool) => (
              <ToolCard key={tool.slug} slug={tool.slug} />
            ))}
          </div>
        </section>
      ) : null}

      {trimmed && results.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-line bg-white p-8 text-center">
          <p className="text-sm font-medium text-ink">No tool matches “{trimmed}”.</p>
          <p className="mt-1 text-sm text-ink-muted">
            Search for a job like “merge”, “sign”, or “word”. New tools ship regularly.
          </p>
        </div>
      ) : null}

      <AdSlot className="mt-10" />

      {filter !== 'popular' ? (
        <div className="mt-10 space-y-10">
          {groups.map((group) => (
            <section key={group.category} aria-labelledby={`category-${group.category}`}>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 id={`category-${group.category}`} className="font-display text-2xl tracking-tight text-ink sm:text-3xl">
                    {group.label}
                  </h2>
                  <p className="mt-1 text-xs text-ink-muted sm:text-sm">{group.description}</p>
                </div>
                <span className="text-[11px] tabular-nums text-ink-muted">
                  {group.tools.length} {group.tools.length === 1 ? 'tool' : 'tools'}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {group.tools.map((tool) => (
                  <ToolCard key={tool.slug} slug={tool.slug} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {!trimmed && filter !== 'popular' ? (
        <div className="mt-12 flex flex-col gap-2 rounded-2xl border border-mint-200 bg-mint-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-ink-soft">
            <Badge tone="mint" className="mr-2">
              All {TOOLS.length} tools
            </Badge>
            No account. No uploads. Daily free limit only.
          </p>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1 text-sm font-medium text-mint-700 underline-offset-4 hover:underline"
          >
            Compare plans
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
