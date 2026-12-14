'use client';

import Link from 'next/link';
import { ChevronRight, Lock } from 'lucide-react';
import { ProcessingNote } from '@/components/ProcessingNote';
import { ToolIcon } from '@/components/ToolIcon';
import { Badge } from '@/components/ui';
import { useRecordToolVisit } from '@/hooks/use-frecency';
import { getRelatedTools, TOOL_CATEGORIES, type Tool } from '@/lib/tools';

export function ToolShell({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  // Record the visit by slug only (no filenames/content) for "Jump back in".
  useRecordToolVisit(tool.slug);
  const related = getRelatedTools(tool);

  return (
    <div className="mx-auto max-w-content px-4 pb-16 pt-6 sm:px-5 sm:pt-8">
      <nav aria-label="Breadcrumb" className="flex items-center justify-center gap-1.5 text-xs text-ink-muted">
        <Link href="/tools" className="rounded-sm underline-offset-4 hover:text-ink hover:underline">
          All tools
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span className="text-ink-soft">{tool.name}</span>
      </nav>

      <div className="tool-hero mx-auto mt-5 max-w-3xl text-center lg:hidden">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-mint-50 text-mint-700 max-sm:hidden">
          <ToolIcon name={tool.icon} className="h-6 w-6" />
        </span>
        <h1 className="mx-auto mt-3 text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl">
          {tool.h1}
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted max-sm:line-clamp-2 sm:text-[15px]">
          {tool.blurb}
        </p>
      </div>

      <div
        id="tool-workspace"
        data-tool={tool.slug}
        data-category={tool.category}
        className="mx-auto mt-6 grid min-h-[480px] gap-3 lg:min-h-[560px] lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-0"
      >
        <div className="tool-canvas min-w-0 rounded-2xl border border-line bg-[#f5f4fb] p-4 sm:p-6 lg:rounded-r-none">
          {children}
        </div>

        <aside className="tool-side flex flex-col rounded-2xl border border-line bg-white p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:rounded-l-none lg:border-l-0 max-lg:rounded-t-none max-lg:border-t-0">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-mint-50 text-mint-700">
            <ToolIcon name={tool.icon} className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-xl font-semibold leading-tight tracking-tight text-ink">
            {tool.name}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">{tool.blurb}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone="mint">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Runs locally
            </Badge>
            <Badge tone="outline">Always free</Badge>
            <Badge tone="neutral">{TOOL_CATEGORIES[tool.category].label}</Badge>
          </div>

          <div className="mt-5 rounded-xl border border-mint-200 bg-mint-50/70 p-3">
            <p className="text-[11px] leading-relaxed text-mint-900">
              Add your files, choose the options below, then run the tool. Everything happens in
              this tab.
            </p>
          </div>

          <div id="tool-action-slot" className="mt-5 hidden lg:block" />

          <div className="mt-6 border-t border-line pt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Works well with
            </p>
            <ul className="mt-2 space-y-1">
              {related.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/tools/${item.slug}`}
                    className="group flex items-center gap-2.5 rounded-lg py-2 text-xs text-ink-soft hover:text-mint-700"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-mint-50 text-mint-700 transition-colors group-hover:bg-mint-600 group-hover:text-white">
                      <ToolIcon name={item.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{item.name}</span>
                    <ChevronRight className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4">
            <ProcessingNote compact />
          </div>
        </aside>
      </div>
    </div>
  );
}
