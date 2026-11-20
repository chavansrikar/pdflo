import Link from 'next/link';
import { ChevronRight, Lock, ShieldCheck } from 'lucide-react';
import { PlanCard } from './PlanCard';
import { Badge } from '@/components/ui';
import { getRelatedTools, TOOL_CATEGORIES, type Tool } from '@/lib/tools';

export function ToolShell({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  const related = getRelatedTools(tool);

  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-8 sm:pt-10">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-ink-muted">
        <Link href="/tools" className="rounded-sm underline-offset-4 hover:text-ink hover:underline">
          Tools
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span className="text-ink-soft">{tool.name}</span>
      </nav>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Badge tone="mint">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Runs locally
        </Badge>
        <Badge tone="outline">No uploads</Badge>
        <Badge tone="neutral">{TOOL_CATEGORIES[tool.category].label}</Badge>
      </div>

      <h1 className="mt-4 max-w-3xl font-display text-[2.5rem] leading-[1.04] tracking-tight text-ink sm:text-5xl">
        {tool.h1}
      </h1>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-muted">{tool.intro}</p>

      <div className="mt-9 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="min-w-0">{children}</div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <PlanCard />

          <div className="rounded-2xl border border-mint-200 bg-mint-50 p-4">
            <ShieldCheck className="h-5 w-5 text-mint-700" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-ink">Your file stays here</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              SheafPDF has no upload endpoint. Processing happens in this tab, using your device’s memory and
              CPU. Even we cannot see your document.
            </p>
          </div>

          {related.length ? (
            <div className="rounded-2xl border border-line bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Related tools
              </p>
              <ul className="mt-2 divide-y divide-line/70">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/tools/${item.slug}`}
                      className="group flex items-center justify-between gap-2 py-2.5 text-sm text-ink-soft hover:text-mint-700"
                    >
                      {item.name}
                      <ChevronRight
                        className="h-3.5 w-3.5 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-mint-600"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
