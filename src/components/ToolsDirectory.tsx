'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, History, Search, Sparkles, Star, X } from 'lucide-react';
import { ToolCard, TOOL_GRID } from '@/components/ToolCard';
import { Badge } from '@/components/ui';
import { useFavorites, useRecentTools } from '@/hooks/use-frecency';
import {
  POPULAR_SLUGS,
  TOOL_CATEGORIES,
  TOOLS,
  TOOLS_BY_CATEGORY,
  type ToolCategory,
} from '@/lib/tools';
import { cx } from '@/lib/format';
import { toolMatchesQuery } from '@/components/tool-search';

type Filter = 'all' | 'popular' | 'favorites' | 'workflows' | ToolCategory;

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All tools' },
  { id: 'popular', label: 'Popular' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'workflows', label: 'Workflows' },
  ...Object.entries(TOOL_CATEGORIES).map(([id, value]) => ({
    id: id as ToolCategory,
    label: value.label,
  })),
];

const POPULAR_GRID = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4';

type Workflow = {
  id: string;
  title: string;
  description: string;
  steps: string[];
  result: string;
};

const WORKFLOWS: Workflow[] = [
  {
    id: 'cleanup',
    title: 'Clean up a scanned contract',
    description: 'Rotate the pages, remove blank ones, then compress before sending.',
    steps: ['rotate-pdf', 'delete-pdf-pages', 'compress-pdf'],
    result: 'Smaller, tidy PDF',
  },
  {
    id: 'share',
    title: 'Prepare a report to share',
    description: 'Merge the sections, add page numbers, then stamp it confidential.',
    steps: ['merge-pdf', 'add-page-numbers-to-pdf', 'watermark-pdf'],
    result: 'Client-ready PDF',
  },
  {
    id: 'editable',
    title: 'Make a PDF editable',
    description: 'Pull out the text, convert it to Word, then clean the source PDF.',
    steps: ['pdf-to-text', 'pdf-to-word', 'clean-pdf'],
    result: 'Clean .docx to edit',
  },
  {
    id: 'print',
    title: 'Print an A4 handout',
    description: 'Resize the pages, combine several per sheet, then sign the cover.',
    steps: ['resize-pdf', 'n-up-pdf', 'sign-pdf'],
    result: 'Print-ready sheet',
  },
];

function WorkflowCard({ workflow }: { workflow: Workflow }) {
  const first = workflow.steps[0];
  if (!first) return null;

  return (
    <article className="flex flex-col rounded-xl border border-line bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-mint-300 hover:shadow-card sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold leading-snug text-ink">{workflow.title}</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{workflow.description}</p>
        </div>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint-50 text-mint-700">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <ol className="mt-4 flex flex-wrap items-center gap-1.5">
        {workflow.steps.map((slug, index) => {
          const tool = TOOLS.find((item) => item.slug === slug);
          if (!tool) return null;
          return (
            <li key={slug} className="flex items-center gap-1.5">
              {index > 0 ? <ArrowRight className="h-3 w-3 text-ink-muted/50" aria-hidden="true" /> : null}
              <Link
                href={`/tools/${slug}`}
                className="rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-mint-300 hover:text-mint-700"
              >
                {tool.name}
              </Link>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="text-[11px] text-ink-muted">{workflow.result}</span>
        <Link
          href={`/tools/${first}`}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-mint-700 hover:underline"
        >
          Start <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function ToolsDirectory() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const { favorites } = useFavorites();
  const { recent } = useRecentTools();
  const inputRef = useRef<HTMLInputElement>(null);
  const urlReadyRef = useRef(false);
  const trimmed = query.trim();

  // Initialise from ?q= so links like /tools?q=merge land pre-filtered.
  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get('q');
    if (initial) setQuery(initial);
    urlReadyRef.current = true;
  }, []);

  // Keep ?q= in sync (debounced) without a navigation or re-render of the page.
  useEffect(() => {
    if (!urlReadyRef.current) return;
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      if (trimmed) {
        url.searchParams.set('q', trimmed);
      } else {
        url.searchParams.delete('q');
      }
      window.history.replaceState(null, '', url);
    }, 300);
    return () => clearTimeout(timer);
  }, [trimmed]);

  // Cmd/Ctrl+K focuses search anywhere; "/" does too unless already typing.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        return;
      }
      if (event.key === '/') {
        const target = event.target as HTMLElement | null;
        const typing =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable);
        if (!typing) {
          event.preventDefault();
          inputRef.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const results = useMemo(() => TOOLS.filter((tool) => toolMatchesQuery(tool, trimmed)), [trimmed]);

  const groups = useMemo(() => {
    const categories = TOOLS_BY_CATEGORY.map((group) => ({
      ...group,
      tools: group.tools.filter((tool) => toolMatchesQuery(tool, trimmed)),
    })).filter((group) => group.tools.length > 0);

    if (filter === 'all') return categories;
    if (filter === 'popular' || filter === 'favorites' || filter === 'workflows') return [];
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

  // Favorites keep their saved order (most recently starred first) and
  // still respect the search box. Unknown/dropped slugs are skipped.
  const favoriteResults = useMemo(
    () =>
      favorites
        .map((slug) => TOOLS.find((tool) => tool.slug === slug))
        .filter(
          (tool): tool is (typeof TOOLS)[number] =>
            Boolean(tool) && toolMatchesQuery(tool as (typeof TOOLS)[number], trimmed),
        ),
    [favorites, trimmed],
  );

  const recentTools = useMemo(
    () =>
      recent
        .map((visit) => TOOLS.find((tool) => tool.slug === visit.slug))
        .filter((tool): tool is (typeof TOOLS)[number] => Boolean(tool)),
    [recent],
  );

  const showRecent = !trimmed && filter === 'all' && recentTools.length > 0;

  return (
    <div>
      <div className="sticky top-16 z-20 -mx-5 border-b border-line/70 bg-paper/92 px-5 py-3 backdrop-blur-md">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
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
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:bg-ink/5 hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <kbd
              className="pointer-events-none absolute right-3 top-1/2 hidden h-6 -translate-y-1/2 items-center rounded-md border border-line bg-paper px-1.5 text-[10px] font-medium text-ink-muted sm:inline-flex"
              aria-hidden="true"
            >
              ⌘K
            </kbd>
          )}
        </div>

        <div className="-mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={cx(
                'shrink-0 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors',
                filter === item.id
                  ? 'border-ink bg-ink text-cream'
                  : 'border-line bg-white text-ink-muted hover:border-ink/25 hover:text-ink',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p aria-live="polite" className="mt-2 text-[11px] tabular-nums text-ink-muted">
          {filter === 'favorites'
            ? trimmed
              ? `${favoriteResults.length} ${favoriteResults.length === 1 ? 'favorite' : 'favorites'} match “${trimmed}”`
              : favorites.length
                ? `${favoriteResults.length} ${favoriteResults.length === 1 ? 'favorite' : 'favorites'} saved on this device`
                : 'No favorites yet — tap the star on any tool'
            : trimmed
              ? `${results.length} ${results.length === 1 ? 'tool' : 'tools'} match “${trimmed}”`
              : `${TOOLS.length} tools — press ⌘K or / to search`}
        </p>
      </div>

      {showRecent ? (
        <section className="mt-5" aria-labelledby="directory-recent-tools">
          <div>
            <h2
              id="directory-recent-tools"
              className="flex items-center gap-2 text-xl font-semibold tracking-tight text-ink sm:text-2xl"
            >
              <History className="h-4 w-4 text-mint-700" aria-hidden="true" />
              Jump back in
            </h2>
            <p className="mt-1 text-xs text-ink-muted sm:text-sm">
              Your most recent tools on this device.
            </p>
          </div>
          <div className="-mx-1 mt-4 flex gap-2.5 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {recentTools.map((tool) => (
              <div key={tool.slug} className="w-[168px] shrink-0 sm:w-[190px]">
                <ToolCard slug={tool.slug} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {!trimmed && filter !== 'workflows' ? (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-mint-200 bg-mint-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint-600 text-white">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">Every tool is free, forever.</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                Unlimited use, no sign-up, no ads, and no watermarks. Everything runs in your browser.
              </p>
            </div>
          </div>
          <Link
            href="/pricing"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-cream transition-colors hover:bg-ink-soft"
          >
            Why it is free <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {filter === 'workflows' ? (
        <section className="mt-8" aria-labelledby="workflow-tools">
          <div>
            <h2 id="workflow-tools" className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Common jobs, start to finish.
            </h2>
            <p className="mt-1 text-xs text-ink-muted sm:text-sm">
              Pick a workflow, then open the first tool. Every step stays on your device.
            </p>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {WORKFLOWS.map((workflow) => (
              <WorkflowCard key={workflow.id} workflow={workflow} />
            ))}
          </div>
        </section>
      ) : null}

      {filter === 'favorites' ? (
        <section className="mt-8" aria-labelledby="favorite-tools">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="favorite-tools" className="flex items-center gap-2 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                <Star className="h-4 w-4 text-amber-500" fill="currentColor" aria-hidden="true" />
                Favorites
              </h2>
              <p className="mt-1 text-xs text-ink-muted">Tools you starred on this device.</p>
            </div>
            <span className="text-[11px] text-ink-muted">
              {favoriteResults.length} {favoriteResults.length === 1 ? 'tool' : 'tools'}
            </span>
          </div>
          {favorites.length === 0 ? (
            <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-ink-muted">
              No favorites yet. Tap the star on any tool and it will be kept here.
            </p>
          ) : favoriteResults.length ? (
            <div className={cx(TOOL_GRID, 'mt-4')}>
              {favoriteResults.map((tool) => (
                <ToolCard key={tool.slug} slug={tool.slug} />
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-xl border border-line bg-white p-5 text-sm text-ink-muted">
              No favorite matches “{trimmed}”. Try another word or clear the search.
            </p>
          )}
        </section>
      ) : null}

      {filter === 'popular' ? (
        <section className="mt-8" aria-labelledby="popular-tools">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="popular-tools" className="flex items-center gap-2 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                <Sparkles className="h-4 w-4 text-mint-700" aria-hidden="true" />
                Most-used tools
              </h2>
              <p className="mt-1 text-xs text-ink-muted">The everyday jobs people open first.</p>
            </div>
            <span className="text-[11px] text-ink-muted">{popularResults.length} tools</span>
          </div>
          {popularResults.length ? (
            <div className={cx(TOOL_GRID, 'mt-4')}>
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
              <h2 id="popular-tools-all" className="flex items-center gap-2 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                <Sparkles className="h-4 w-4 text-mint-700" aria-hidden="true" />
                Most-used tools
              </h2>
              <p className="mt-1 text-xs text-ink-muted">Start here if you are not sure which tool you need.</p>
            </div>
            <span className="text-[11px] text-ink-muted">Everyday jobs</span>
          </div>
          <div className={cx(TOOL_GRID, 'mt-4')}>
            {popularResults.map((tool) => (
              <ToolCard key={tool.slug} slug={tool.slug} />
            ))}
          </div>
        </section>
      ) : null}

      {trimmed && results.length === 0 && filter !== 'favorites' ? (
        <div className="mt-10 rounded-xl border border-line bg-white p-8 text-center">
          <p className="text-sm font-medium text-ink">No tool matches “{trimmed}”.</p>
          <p className="mt-1 text-sm text-ink-muted">
            Search for a job like “merge”, “sign”, or “word”. New tools ship regularly.
          </p>
        </div>
      ) : null}

      {filter !== 'popular' && filter !== 'favorites' && filter !== 'workflows' ? (
        <div className="mt-10 space-y-10">
          {groups.map((group) => (
            <section key={group.category} aria-labelledby={`category-${group.category}`}>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 id={`category-${group.category}`} className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                    {group.label}
                  </h2>
                  <p className="mt-1 text-xs text-ink-muted sm:text-sm">{group.description}</p>
                </div>
                <span className="text-[11px] tabular-nums text-ink-muted">
                  {group.tools.length} {group.tools.length === 1 ? 'tool' : 'tools'}
                </span>
              </div>
              <div className={cx(TOOL_GRID, 'mt-4')}>
                {group.tools.map((tool) => (
                  <ToolCard key={tool.slug} slug={tool.slug} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {!trimmed && filter !== 'popular' && filter !== 'favorites' && filter !== 'workflows' ? (
        <div className="mt-12 flex flex-col gap-2 rounded-xl border border-line bg-cream p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-relaxed text-ink-soft">
            <Badge tone="mint" className="mr-2">
              All {TOOLS.length} tools
            </Badge>
            No account. No uploads. No limits. No charge.
          </p>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1 text-sm font-medium text-mint-700 underline-offset-4 hover:underline"
          >
            Why it is free
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
