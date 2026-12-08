'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { ToolIcon } from '@/components/ToolIcon';
import { Input } from '@/components/ui';
import { cx } from '@/lib/format';
import type { Tool, ToolCategory } from '@/lib/tools';

type ToolGroup = {
  category: ToolCategory;
  label: string;
  description: string;
  tools: Tool[];
};

const CATEGORY_ORDER: Array<'all' | ToolCategory> = ['all', 'organize', 'edit', 'convert', 'optimize'];

export function ToolDirectory({ groups, className }: { groups: ToolGroup[]; className?: string }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | ToolCategory>('all');
  const normalized = query.trim().toLowerCase();
  const total = groups.reduce((count, group) => count + group.tools.length, 0);

  const filtered = useMemo(
    () =>
      groups
        .filter((group) => category === 'all' || group.category === category)
        .map((group) => ({
          ...group,
          tools: group.tools.filter((tool) => {
            if (!normalized) return true;
            const haystack = `${tool.name} ${tool.blurb} ${tool.keywords.join(' ')}`.toLowerCase();
            return haystack.includes(normalized);
          }),
        }))
        .filter((group) => group.tools.length > 0),
    [category, groups, normalized],
  );

  const shown = filtered.reduce((count, group) => count + group.tools.length, 0);

  return (
    <div className={className}>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <label htmlFor="tool-search" className="sr-only">
              Search tools
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              id="tool-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search 35 tools…"
              className="pl-9"
              autoComplete="off"
            />
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            {CATEGORY_ORDER.map((value) => {
              const label =
                value === 'all' ? 'All tools' : groups.find((group) => group.category === value)?.label ?? value;
              const active = category === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(value)}
                  className={cx(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 focus-visible:ring-offset-2',
                    active
                      ? 'border-mint-600 bg-mint-600 text-white'
                      : 'border-line bg-paper text-ink-muted hover:border-ink/25 hover:text-ink',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <p className="mt-3 text-xs text-ink-muted" role="status" aria-live="polite">
          Showing {shown} of {total} tools
          {normalized ? ` for “${query.trim()}”` : ''}.
        </p>
      </div>

      {filtered.length ? (
        <div className="mt-10 space-y-14">
          {filtered.map((group) => (
            <section key={group.category} aria-labelledby={`category-${group.category}`}>
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line pb-4">
                <div>
                  <h2
                    id={`category-${group.category}`}
                    className="font-display text-3xl tracking-tight text-ink"
                  >
                    {group.label}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">{group.description}</p>
                </div>
                <span className="text-xs tabular-nums text-ink-muted">
                  {group.tools.length} {group.tools.length === 1 ? 'tool' : 'tools'}
                </span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.tools.map((tool) => (
                  <Link
                    key={tool.slug}
                    href={`/tools/${tool.slug}`}
                    className="group flex flex-col rounded-2xl border border-line bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-mint-300 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid h-11 w-11 place-items-center rounded-xl bg-mint-50 text-mint-700 transition-colors group-hover:bg-mint-600 group-hover:text-white">
                        <ToolIcon name={tool.icon} className="h-5 w-5" />
                      </span>
                      <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">
                        No upload
                      </span>
                    </div>
                    <h3 className="mt-4 font-medium text-ink">{tool.name}</h3>
                    <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-ink-muted">{tool.blurb}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-mint-700">
                      Open tool
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-2xl border border-dashed border-line bg-cream p-8 text-center">
          <p className="font-medium text-ink">No tools match that search.</p>
          <p className="mt-1 text-sm text-ink-muted">
            Try a shorter word, or clear the filter to see all 35 tools.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="mt-4 rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-ink-soft hover:border-ink/25 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
          >
            Clear search
          </button>
        </div>
      )}
    </div>
  );
}
