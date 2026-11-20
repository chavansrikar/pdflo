import type { Metadata } from 'next';
import { Lock, ShieldCheck } from 'lucide-react';
import { ToolsDirectory } from '@/components/ToolsDirectory';
import { Badge, Button } from '@/components/ui';
import { PRICING } from '@/lib/pricing';
import { site } from '@/lib/site';
import { TOOLS } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'All PDF tools',
  description: `Every SheafPDF PDF tool in one place — ${TOOLS.length} private tools for merging, splitting, editing, converting, signing, cleaning, and compressing PDFs. Processed in your browser without uploads.`,
  alternates: { canonical: '/tools' },
};

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-10 sm:pt-14">
      <div className="max-w-3xl">
        <Badge tone="mint">
          <Lock className="h-3 w-3" aria-hidden="true" />
          The full toolkit · {TOOLS.length} tools
        </Badge>
        <h1 className="mt-4 font-display text-4xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Every PDF job, one quiet place.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-muted sm:mt-5 sm:text-[17px]">
          Start with the everyday jobs below, or search for the exact task. Every tool runs with pdf-lib
          and pdf.js inside your browser tab. No account, no file transfer, no queue.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
            Files never leave your device
          </span>
          <span aria-hidden="true">·</span>
          <span>3 free tasks a day</span>
          <span aria-hidden="true">·</span>
          <span>No watermarks on output</span>
        </div>
      </div>

      <div className="mt-10">
        <ToolsDirectory />
      </div>

      <div className="mt-14 flex flex-col gap-5 rounded-3xl border border-line bg-cream p-6 sm:flex-row sm:items-center sm:justify-between sm:p-9">
        <div className="max-w-xl">
          <h2 className="font-display text-2xl tracking-tight text-ink">
            Need more than three tasks a day?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            A Day Pass unlocks everything for 24 hours. Batch and Studio Packs add tasks that never
            expire. One payment, {PRICING.refundDays}-day refund, and the same local processing you see
            here.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button href="/pricing">See passes</Button>
          <Button href="/activate" variant="outline">
            Activate a pass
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
