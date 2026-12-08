import type { Metadata } from 'next';
import { Lock, ShieldCheck } from 'lucide-react';
import { ToolDirectory } from '@/components/ToolDirectory';
import { Badge, Button } from '@/components/ui';
import { site } from '@/lib/site';
import { TOOLS_BY_CATEGORY } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'All PDF tools',
  description:
    'Every Sheaf PDF tool in one place: organize, edit, sign, redact, protect, OCR, compress, and convert between PDF, images, Word, Excel, PowerPoint, HTML, and Markdown. All processed in your browser without uploads.',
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
          Thirty-five focused tools, each built for a specific task. They run with pdf-lib, pdf.js, and
          other local libraries inside your browser tab. No account, no file transfer, no queue.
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

      <ToolDirectory groups={TOOLS_BY_CATEGORY} className="mt-10" />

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
