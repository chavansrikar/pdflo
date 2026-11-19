import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { ToolIcon } from '@/components/ToolIcon';
import { Badge, Button } from '@/components/ui';
import { site } from '@/lib/site';
import { TOOLS_BY_CATEGORY } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'All PDF tools',
  description:
    'Every Sheaf PDF tool in one place: merge, split, organize, page numbers, watermark, images to PDF, PDF to images, and compression. All processed in your browser without uploads.',
  alternates: { canonical: '/tools' },
};

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <div className="max-w-3xl">
        <Badge tone="mint">
          <Lock className="h-3 w-3" aria-hidden="true" />
          The full toolkit
        </Badge>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Pick the PDF job. Leave the upload anxiety behind.
        </h1>
        <p className="mt-5 text-[17px] leading-relaxed text-ink-muted">
          Eight tools, each built for a specific task. Every one runs with pdf-lib and pdf.js inside your
          browser tab. No account, no file transfer, no queue.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
            Files never leave your device
          </span>
          <span>·</span>
          <span>3 free tasks a day</span>
          <span>·</span>
          <span>No watermarks on output</span>
        </div>
      </div>

      <div className="mt-14 space-y-14">
        {TOOLS_BY_CATEGORY.map((group) => (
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

      <div className="mt-16 flex flex-col gap-5 rounded-3xl border border-line bg-cream p-7 sm:flex-row sm:items-center sm:justify-between sm:p-9">
        <div className="max-w-xl">
          <h2 className="font-display text-2xl tracking-tight text-ink">
            Need more than three tasks a day?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            Pro removes the daily limit on every tool. One payment, 14-day refund, and the same local
            processing you see here.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button href="/pricing">See Pro plans</Button>
          <Button href="/activate" variant="outline">
            Activate a key
          </Button>
        </div>
      </div>

      <p className="mt-8 text-center text-xs text-ink-muted">
        Questions or a tool request?{' '}
        <a
          href={`mailto:${site.contactEmail}`}
          className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-4 hover:decoration-mint-500"
        >
          {site.contactEmail}
        </a>
      </p>
    </div>
  );
}
