import Link from 'next/link';
import { ChevronRight, Lock, ShieldCheck, Upload } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { getRelatedTools, TOOL_CATEGORIES, type Tool } from '@/lib/tools';

export function ToolShell({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  const related = getRelatedTools(tool);

  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-8 sm:pt-10">
      <nav aria-label="Breadcrumb" className="flex items-center justify-center gap-1.5 text-xs text-ink-muted">
        <Link href="/tools" className="rounded-sm underline-offset-4 hover:text-ink hover:underline">
          Tools
        </Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span className="text-ink-soft">{tool.name}</span>
      </nav>

      <div className="mx-auto mt-6 max-w-2xl text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Badge tone="mint">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Runs locally
          </Badge>
          <Badge tone="outline">Always free</Badge>
          <Badge tone="neutral">{TOOL_CATEGORIES[tool.category].label}</Badge>
        </div>

        <h1 className="mx-auto mt-5 max-w-3xl font-display text-[2.5rem] leading-[1.04] tracking-tight text-ink sm:text-5xl">
          {tool.h1}
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-muted sm:text-[17px]">
          {tool.blurb}
        </p>

        <Button href="#tool-workspace" size="lg" className="mt-6">
          <Upload className="h-4 w-4" aria-hidden="true" />
          Add files
        </Button>
        <p className="mt-2.5 text-xs text-ink-muted">
          Free and unlimited · no sign-up · files never leave your device
        </p>
      </div>

      <div id="tool-workspace" className="mx-auto mt-8 max-w-4xl scroll-mt-24">
        {children}
      </div>

      <div className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-mint-200 bg-mint-50 p-5">
          <ShieldCheck className="h-5 w-5 text-mint-700" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-ink">Your file stays here</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            There is no upload endpoint. Processing happens in this tab, using your device’s memory and CPU.
            Even we cannot see your document.
          </p>
        </div>

        {related.length ? (
          <div className="rounded-2xl border border-line bg-white p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Related tools
            </p>
            <ul className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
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
      </div>
    </div>
  );
}
