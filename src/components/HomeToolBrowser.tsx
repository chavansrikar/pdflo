'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { ToolIcon } from '@/components/ToolIcon';
import { TOOLS, type ToolCategory } from '@/lib/tools';

type FilterId = 'all' | ToolCategory;

const FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'organize', label: 'Organize' },
  { id: 'optimize', label: 'Optimize' },
  { id: 'convert', label: 'Convert' },
  { id: 'edit', label: 'Edit' },
  { id: 'secure', label: 'Secure' },
];

/**
 * Compact mobile tool browser. Category pills keep all 21 tools reachable in
 * one short scroll instead of pushing them below a long hero.
 */
export function HomeToolBrowser() {
  const [active, setActive] = useState<FilterId>('all');
  const tools = active === 'all' ? TOOLS : TOOLS.filter((tool) => tool.category === active);

  return (
    <section className="border-b border-line lg:hidden">
      <div className="px-4 py-7">
        <h2 className="text-xl font-bold leading-tight tracking-tight text-ink">
          Every tool you need to work with PDFs
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
          {TOOLS.length} free tools. Private, unlimited, and processed on your device.
        </p>

        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setActive(filter.id)}
              aria-pressed={active === filter.id}
              className={`min-h-[44px] shrink-0 touch-manipulation rounded-full border px-4 text-sm font-semibold transition-colors active:scale-[0.97] ${
                active === filter.id
                  ? 'border-ink bg-ink text-cream'
                  : 'border-line bg-white text-ink-soft hover:border-mint-400'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {tools.map((tool) => (
            <Link
              key={tool.slug}
              href={`/tools/${tool.slug}`}
              className="flex min-h-[68px] touch-manipulation items-center gap-3 px-3 py-3 transition-colors hover:bg-mint-50/60 active:bg-mint-50"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-mint-50 text-mint-700">
                <ToolIcon name={tool.icon} className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{tool.name}</span>
                <span className="mt-0.5 block truncate text-[11px] text-ink-muted">
                  {tool.blurb}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            </Link>
          ))}
        </div>

        <Link
          href="/tools"
          className="mt-4 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-mint-700 hover:underline"
        >
          Open the full directory
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
