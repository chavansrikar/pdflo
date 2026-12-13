import type { Metadata } from 'next';
import { Lock, ShieldCheck } from 'lucide-react';
import { ToolsDirectory } from '@/components/ToolsDirectory';
import { Badge, Button } from '@/components/ui';
import { site } from '@/lib/site';
import { toolsJsonLd } from '@/lib/structured-data';
import { TOOLS } from '@/lib/tools';

const toolsTitle = 'All PDF Tools — Merge, Compress, Convert & Sign';
const toolsDescription = `Every PDFNest tool in one place — ${TOOLS.length} private tools for merging, splitting, compressing, converting, signing, cleaning, and editing PDFs, images, and Word files. Processed in your browser without uploads.`;

export const metadata: Metadata = {
  title: toolsTitle,
  description: toolsDescription,
  alternates: { canonical: '/tools' },
  openGraph: {
    type: 'website',
    siteName: site.name,
    title: toolsTitle,
    description: toolsDescription,
    url: '/tools',
  },
  twitter: {
    card: 'summary_large_image',
    title: toolsTitle,
    description: toolsDescription,
  },
};

export default function ToolsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(toolsJsonLd()) }}
      />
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
          Browse by category, search by name, or follow a ready-made workflow. Every tool runs with
          pdf-lib and pdf.js inside your browser tab. No account, no file transfer, no queue.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
            Files never leave your device
          </span>
          <span aria-hidden="true">·</span>
          <span>Unlimited tasks · free forever</span>
          <span aria-hidden="true">·</span>
          <span>No watermarks on output</span>
        </div>
      </div>

      <div className="mt-10">
        <ToolsDirectory />
      </div>

      <div className="mt-14 flex flex-col gap-5 rounded-3xl border border-mint-200 bg-mint-50/70 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-9">
        <div className="max-w-xl">
          <h2 className="font-display text-2xl tracking-tight text-ink">
            Everything here is free. No plans to compare.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            All {TOOLS.length} tools are unlimited, ad-free, and watermark-free. There is no account, no
            daily counter, and no upgrade screen. Your browser does the work, so there is no server bill
            to recover through charges.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button href="/pricing">Why it is free</Button>
          <Button href="/" variant="outline">
            Back to home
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
    </>
  );
}
