'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search, Sparkles, X } from 'lucide-react';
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

type Filter = 'all' | 'popular' | 'workflows' | ToolCategory;

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All tools' },
  { id: 'popular', label: 'Popular' },
  { id: 'workflows', label: 'Workflows' },
  ...Object.entries(TOOL_CATEGORIES).map(([id, value]) => ({
    id: id as ToolCategory,
    label: value.label,
  })),
];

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

const GRID = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6';

// Tools shipped most recently. Kept here so the badge needs no per-tool flag.
const NEW_SLUGS = new Set<string>([
  'docx-to-pdf',
  'n-up-pdf',
  'resize-pdf',
  'edit-pdf-metadata',
]);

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
      className="group flex min-h-[142px] flex-col rounded-2xl border border-line bg-white p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-mint-300 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 sm:min-h-[150px] sm:p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint-50 text-mint-700 transition-colors group-hover:bg-mint-600 group-hover:text-white">
          <ToolIcon name={tool.icon} className="h-[19px] w-[19px]" />
        </span>
        <span className="flex flex-col items-end gap-1">
          {tool.amount === 0 ? (
            <span className="rounded-full bg-mint-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-mint-700">
              Free
            </span>
          ) : null}
          {NEW_SLUGS.has(tool.slug) ? (
            <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-sky-700">
              New!
            </span>
          ) : popular ? (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] text-amber-700">
              Popular
            </span>
          ) : (
            <ArrowRight
              className="mt-1 h-4 w-4 text-ink-muted/50 transition-transform group-hover:translate-x-0.5 group-hover:text-mint-700"
              aria-hidden="true"
            />
          )}
        </span>
      </div>
      <span className="mt-3 text-sm font-medium leading-snug text-ink sm:text-[15px]">{tool.name}</span>
      <span className="mt-1 line-clamp-2 flex-1 text-[11px] leading-relaxed text-ink-muted sm:text-xs">
        {tool.blurb}
      </span>
      <span className="mt-2 flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.08em] text-mint-700 opacity-0 transition-opacity group-hover:opacity-100 sm:text-[11px]">
        Open tool <ArrowRight className="h-3 w-3" aria-hidden="true" />
      </span>
    </Link>
  );
}

function WorkflowCard({ workflow }: { workflow: Workflow }) {
  const first = workflow.steps[0];
  if (!first) return null;

  return (
    <article className="flex flex-col rounded-2xl border border-line bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-mint-300 hover:shadow-card sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold leading-snug text-ink">{workflow.title}</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{workflow.description}</p>
        </div>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint-50 text-mint-700">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <ol className="mt-4 flex flex-wrap items-center gap-1.5">
        {workflow.steps.map((slug, index) => {
          const tool = TOOLS.find((item) => item.slug === slug);
          if (!tool) return null;
          return (
            <li key={slug} className="flex items-center gap-1.5">
              {index > 0 ? (
                <ArrowRight className="h-3 w-3 text-ink-muted/50" aria-hidden="true" />
              ) : null}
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
    if (filter === 'popular' || filter === 'workflows') return [];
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
      </div>

      {!trimmed && filter !== 'workflows' ? (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-mint-200 bg-mint-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint-600 text-white">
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
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-cream transition-colors hover:bg-ink-soft"
          >
            Why it is free <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {filter === 'workflows' ? (
        <section className="mt-8" aria-labelledby="workflow-tools">
          <div>
            <h2 id="workflow-tools" className="font-display text-2xl tracking-tight text-ink sm:text-3xl">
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
            <div className={cx(GRID, 'mt-4')}>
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
          <div className={cx(GRID, 'mt-4')}>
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

      {filter !== 'popular' && filter !== 'workflows' ? (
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
              <div className={cx(GRID, 'mt-4')}>
                {group.tools.map((tool) => (
                  <ToolCard key={tool.slug} slug={tool.slug} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {!trimmed && filter !== 'popular' && filter !== 'workflows' ? (
        <div className="mt-12 flex flex-col gap-2 rounded-2xl border border-line bg-cream p-5 sm:flex-row sm:items-center sm:justify-between">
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
