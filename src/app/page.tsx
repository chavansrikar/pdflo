import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileCheck2,
  Fingerprint,
  Gauge,
  Lock,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { AdSlot } from '@/components/AdSlot';
import { QuickCheck } from '@/components/QuickCheck';
import { ToolIcon } from '@/components/ToolIcon';
import { Badge, Button } from '@/components/ui';
import { FREE_DAILY_TASKS, PRICING } from '@/lib/pricing';
import { site } from '@/lib/site';
import { POPULAR_TOOLS, TOOLS } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'Free PDF Converter, Compressor & Editor',
  description: `Merge, split, compress, convert, sign, and edit PDFs, images, and Word files in your browser. ${FREE_DAILY_TASKS} free tasks a day, no uploads, no account.`,
  keywords: [
    'free pdf converter',
    'pdf compressor',
    'merge pdf',
    'split pdf',
    'compress pdf',
    'pdf to word',
    'jpg to pdf',
    'pdf to jpg',
    'pdf editor online',
    'private pdf tools',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    title: 'Free PDF Converter, Compressor & Editor · PDFNest',
    description: `Merge, split, compress, convert, sign, and edit PDFs in your browser. ${FREE_DAILY_TASKS} free tasks a day, no uploads, no account.`,
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free PDF Converter, Compressor & Editor · PDFNest',
    description: `Merge, split, compress, convert, sign, and edit PDFs in your browser. ${FREE_DAILY_TASKS} free tasks a day.`,
  },
};

const HOME_FAQS = [
  {
    q: 'Are my PDFs really not uploaded?',
    a: 'Correct. PDFNest has no file-upload endpoint. The tools use pdf-lib and pdf.js, which run inside your browser tab. Your document is read from disk, processed with your device’s memory and CPU, and saved back to disk. There is no server copy to delete because none is ever made.',
  },
  {
    q: 'What is the catch with the free plan?',
    a: `Ten tasks per day, tracked in your browser, with small clearly marked ads on public pages. No account, no email, no watermark on your output. If that is not enough, Pro is $${PRICING.proMonthly}/month or $${PRICING.proYearly}/year (about $${PRICING.proYearlyMonthly}/month) for unlimited tasks and no ads. Prefer to pay once? A $${PRICING.day} Day Pass unlocks 24 hours, a $${PRICING.batch} Batch Pack adds ${PRICING.batchTasks} tasks that never expire, and a $${PRICING.studio} Studio Pack adds ${PRICING.studioTasks.toLocaleString()}. That is the whole business model.`,
  },
  {
    q: 'Do I need to install anything?',
    a: 'No. Open a tool, drop in a file, and go. PDFNest works in current versions of Chrome, Edge, Firefox, and Safari. Your document is never sent on a server round-trip; the page and its local processing code load from the site, then all document work happens in the tab.',
  },
  {
    q: 'Can PDFNest edit the text inside a PDF?',
    a: 'PDFNest can pull text into TXT, Markdown, or a real .docx, then you edit it in your word processor. It does not yet provide an in-place text editor on the page. Structure and presentation tools — merge, split, rotate, crop, page numbers, signatures, metadata cleanup, and compression — are all covered.',
  },
  {
    q: 'What happens to my files after I close the tab?',
    a: 'They are gone from memory when the tab closes, because they only ever lived in the tab. The file on your disk is untouched. Downloaded results are regular files saved by your browser.',
  },
  {
    q: 'How does a pass work without an account?',
    a: 'Buy through Gumroad, receive a key by email, and paste it on the activate page. PDFNest verifies the key once, then issues a short signed activation token bound to this browser. No login, no password, and no document data involved. The token can be re-checked quietly, so refunded or cancelled keys stop working, and a copied token will not unlock another device.',
  },
];

const COMPARISON = [
  {
    label: 'Where your file goes',
    them: 'Uploaded to a server you cannot see',
    us: 'Stays in your browser tab',
  },
  {
    label: 'Account required',
    them: 'Email, password, marketing emails',
    us: 'None, ever',
  },
  {
    label: 'What is retained',
    them: 'Unknown deletion schedules and logs',
    us: 'Nothing to retain',
  },
  {
    label: 'What you pay',
    them: 'Watermarks, page limits, forced subscriptions',
    us: `${FREE_DAILY_TASKS} tasks/day free · Pro from $${PRICING.proYearlyMonthly}/mo · $${PRICING.day} day pass`,
  },
];

const TRUST_POINTS = [
  { icon: Lock, label: '0 bytes uploaded' },
  { icon: WifiOff, label: 'Works in this tab' },
  { icon: Fingerprint, label: 'No account, no profile' },
  { icon: Gauge, label: 'Free to start' },
];

export default function HomePage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: site.name,
        url: site.url,
        description: site.description,
      },
      {
        '@type': 'WebApplication',
        name: site.name,
        url: site.url,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Any modern browser',
        browserRequirements: 'Requires JavaScript',
        description: site.description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          description: `Free plan with ${FREE_DAILY_TASKS} tasks per day. Pro from $${PRICING.proYearlyMonthly}/month, or one-time passes from $${PRICING.day}.`,
        },
        featureList: TOOLS.map((tool) => tool.name),
      },
      {
        '@type': 'FAQPage',
        mainEntity: HOME_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* Hero ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
        <div className="pointer-events-none absolute -right-32 -top-24 -z-10 h-[420px] w-[420px] rounded-full bg-mint-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-40 -z-10 h-[300px] w-[300px] rounded-full bg-amber-100/50 blur-3xl" />

        <div className="mx-auto grid max-w-content gap-14 px-5 pb-20 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-28">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="mint">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Private by architecture
              </Badge>
              <Badge tone="outline">No uploads. No accounts.</Badge>
            </div>

            <h1 className="mt-6 font-display text-[2.9rem] leading-[0.98] tracking-[-0.02em] text-ink sm:text-6xl lg:text-[4.15rem]">
              Free PDF tools that never see your files.
            </h1>

            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-muted sm:text-lg">
              Merge, split, compress, convert, sign, and clean PDFs — plus JPG, PNG, and Word conversions —
              right here in your browser. Your document is read from your disk, processed on your device,
              and saved straight back. There is no upload button because there is no upload.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button href="/tools" size="lg" variant="primary">
                Choose a tool
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button href="/tools" size="lg" variant="outline">
                See all {TOOLS.length} tools
              </Button>
            </div>

            <dl className="mt-10 grid max-w-lg grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-6 sm:grid-cols-4">
              {TRUST_POINTS.map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-mint-700" aria-hidden="true" />
                  <dt className="text-[11px] leading-tight text-ink-muted">{label}</dt>
                </div>
              ))}
            </dl>
          </div>

          {/* Document-stack illustration, decorative only. */}
          <div className="relative mx-auto w-full max-w-[440px]" aria-hidden="true">
            <div className="absolute inset-x-6 top-6 h-full rotate-[7deg] rounded-3xl border border-line bg-white/70 shadow-card" />
            <div className="absolute inset-x-3 top-3 h-full rotate-[3deg] rounded-3xl border border-line bg-cream shadow-card" />

            <div className="relative rounded-3xl border border-line bg-white p-4 shadow-lift sm:p-5">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-500/60" />
                  <span className="h-2 w-2 rounded-full bg-amber-500/60" />
                  <span className="h-2 w-2 rounded-full bg-mint-500/60" />
                </div>
                <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-medium text-ink-muted">
                  quarterly-report.pdf
                </span>
              </div>

              <div className="mt-4 rounded-xl bg-paper p-5 sm:p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-mint-700">
                      Northwind Studio
                    </p>
                    <p className="mt-2 font-display text-2xl leading-tight text-ink">Q4 Field Notes</p>
                  </div>
                  <span className="font-display text-3xl text-ink-muted">03</span>
                </div>

                <div className="mt-5 space-y-2">
                  <div className="h-1.5 w-[92%] rounded-full bg-ink/10" />
                  <div className="h-1.5 w-[84%] rounded-full bg-ink/10" />
                  <div className="h-1.5 w-[88%] rounded-full bg-ink/10" />
                  <div className="h-1.5 w-[64%] rounded-full bg-ink/10" />
                </div>

                <div className="relative mt-5 overflow-hidden rounded-lg border border-line/80 bg-cream p-3">
                  <div className="space-y-1.5">
                    {[86, 74, 90, 58].map((width, index) => (
                      <div
                        key={index}
                        className="h-1 rounded-full bg-ink/10"
                        style={{ width: `${width}%` }}
                      />
                    ))}
                  </div>
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="rotate-[-14deg] rounded border border-mint-600/20 bg-mint-50/70 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.24em] text-mint-700">
                      Local only
                    </span>
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: 'Pages', value: '24' },
                  { label: 'Uploaded', value: '0 B' },
                  { label: 'Account', value: 'None' },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg border border-line bg-cream px-2.5 py-2">
                    <p className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">{stat.label}</p>
                    <p className="mt-0.5 font-display text-sm text-ink">{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="absolute -left-4 bottom-16 hidden animate-float items-center gap-2 rounded-full border border-mint-200 bg-white px-3 py-1.5 text-[11px] font-medium text-mint-800 shadow-card sm:flex">
              <Lock className="h-3 w-3" />
              Processed on this device
            </div>
            <div className="absolute -right-3 top-10 hidden items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-[11px] font-medium text-ink-soft shadow-card sm:flex">
              <FileCheck2 className="h-3 w-3 text-mint-600" />
              Ready in seconds
            </div>
          </div>
        </div>
      </section>

      {/* Quick check --------------------------------------------------------- */}
      <section className="relative overflow-hidden border-y border-line bg-cream/70">
        <div className="mx-auto max-w-content px-5 py-14 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">
                A PDFNest-only extra
              </p>
              <h2 className="mt-2 font-display text-3xl leading-[1.05] tracking-tight text-ink sm:text-4xl">
                Check what a PDF says about you — before you send it.
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-muted">
                Drop in any PDF and see its page count, author, creating app, and hidden extras without
                uploading. Then jump straight to cleaning it. Most PDF sites hide this information, and
                the ones that show it see your file first.
              </p>
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-muted">
                {['Metadata read locally', 'No file leaves the tab', 'One click to clean'].map((item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <QuickCheck />
          </div>
        </div>
      </section>

      {/* Tools --------------------------------------------------------------- */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-content px-5 py-20">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">
                Most-used tools
              </p>
              <h2 className="mt-2 font-display text-4xl leading-[1.05] tracking-tight text-ink sm:text-[2.9rem]">
                The everyday jobs, first.
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-ink-muted">
                Organized the way people actually work: merge, compress, split, convert. The full
                toolkit of {TOOLS.length} tools is one click away, grouped by task.
              </p>
            </div>
            <Link
              href="/tools"
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-mint-700 underline-offset-4 hover:underline"
            >
              Browse all {TOOLS.length} tools
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-9 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            {POPULAR_TOOLS.map((tool) => (
              <Link
                key={tool.slug}
                href={`/tools/${tool.slug}`}
                className="group relative flex min-h-[132px] flex-col rounded-2xl border border-line bg-white p-3.5 transition-all hover:-translate-y-0.5 hover:border-mint-300 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 sm:p-5"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint-50 text-mint-700 transition-colors group-hover:bg-mint-600 group-hover:text-white sm:h-11 sm:w-11">
                  <ToolIcon name={tool.icon} className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                </span>
                <span className="mt-3 font-medium text-ink sm:mt-4">{tool.name}</span>
                <span className="mt-1 line-clamp-2 flex-1 text-[11px] leading-relaxed text-ink-muted sm:mt-1.5 sm:text-[13px]">
                  {tool.blurb}
                </span>
                <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-mint-700 sm:mt-4 sm:text-xs">
                  Open tool
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-content px-5 pt-6">
        <AdSlot />
      </div>

      {/* Why local ----------------------------------------------------------- */}
      <section id="why-local" className="scroll-mt-20">
        <div className="mx-auto grid max-w-content gap-12 px-5 py-20 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:gap-16 lg:py-24">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">
              Why local processing
            </p>
            <h2 className="mt-2 font-display text-4xl leading-[1.05] tracking-tight text-ink sm:text-[2.9rem]">
              The safest file is the one that never moves.
            </h2>
            <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-ink-muted">
              <p>
                Most free PDF sites work the same way: you upload your contract, medical record, or
                client deck to a server, wait in a queue, and hope the operator is careful. Even a
                well-run service creates a copy that can be logged, cached, or breached.
              </p>
              <p>
                PDFNest takes the other path. The entire toolkit is a static Next.js app plus two
                well-established open-source libraries running in your tab. There is no upload route, no
                object storage, and no document database. When you close the tab, the working copy is
                gone.
              </p>
            </div>

            <ul className="mt-7 space-y-3">
              {[
                'No file-upload endpoint exists in the product.',
                'No account, email, or document metadata is required.',
                'Payments are handled by Gumroad, not by us.',
                'The only customer data involved is an optional license key and a random device ID.',
              ].map((line) => (
                <li key={line} className="flex items-start gap-3 text-sm text-ink-soft">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint-100 text-mint-700">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                  {line}
                </li>
              ))}
            </ul>
          </div>

          <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
            <div className="hidden grid-cols-[1.15fr_1fr_1fr] gap-3 border-b border-line bg-cream px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted sm:grid">
              <span />
              <span>Typical PDF site</span>
              <span className="text-mint-800">PDFNest</span>
            </div>
            {COMPARISON.map((row, index) => (
              <div
                key={row.label}
                className={`px-5 py-4 text-[13px] leading-snug sm:grid sm:grid-cols-[1.15fr_1fr_1fr] sm:items-start sm:gap-3 sm:px-6 ${
                  index !== COMPARISON.length - 1 ? 'border-b border-line/80' : ''
                }`}
              >
                <p className="font-medium text-ink">{row.label}</p>
                <div className="mt-2 space-y-1.5 sm:mt-0 sm:contents">
                  <span className="flex items-start gap-1.5 text-ink-muted">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                    <span>
                      <span className="mr-1 font-medium text-ink-muted/70 sm:hidden">Them:</span>
                      {row.them}
                    </span>
                  </span>
                  <span className="flex items-start gap-1.5 font-medium text-mint-800">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden="true" />
                    <span>
                      <span className="mr-1 font-medium text-mint-700/70 sm:hidden">PDFNest:</span>
                      {row.us}
                    </span>
                  </span>
                </div>
              </div>
            ))}
            <div className="border-t border-line bg-mint-50/60 px-5 py-3.5 text-[11px] leading-relaxed text-mint-800 sm:px-6">
              Built on pdf-lib and pdf.js — the same open-source engines behind many desktop PDF
              utilities. The difference is where they run.
            </div>
          </div>
        </div>
      </section>

      {/* How it works -------------------------------------------------------- */}
      <section className="border-y border-line bg-ink text-cream">
        <div className="mx-auto max-w-content px-5 py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-300">
              How it works
            </p>
            <h2 className="mt-2 font-display text-4xl leading-[1.05] tracking-tight text-cream">
              Three steps. No queue, no email, no mystery.
            </h2>
          </div>

          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {[
              {
                title: 'Pick a tool',
                body: 'Open the tool that matches the job. Each one is a focused page, not a bloated suite.',
              },
              {
                title: 'Drop in your PDF',
                body: 'The file is read straight from your disk into the tab. Nothing is sent over the network.',
              },
              {
                title: 'Download the result',
                body: 'A new file is saved by your browser. The original is untouched, and the tab holds no leftovers.',
              },
            ].map((step, index) => (
              <li key={step.title} className="border-t border-cream/15 pt-5">
                <span className="font-display text-sm text-mint-300">0{index + 1}</span>
                <h3 className="mt-2 font-display text-2xl text-cream">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-cream/60">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pricing teaser ------------------------------------------------------ */}
      <section className="mx-auto max-w-content px-5 py-20">
        <div className="grid gap-8 rounded-4xl border border-line bg-cream p-7 shadow-card sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <Badge tone="mint">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              A small, honest business
            </Badge>
            <h2 className="mt-4 font-display text-4xl leading-[1.05] tracking-tight text-ink">
              Free for a real workload. Pro when PDFs are part of the job.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted">
              {FREE_DAILY_TASKS} tasks a day, every tool, no watermark, no sign-up — supported by small
              ads. Need more? Pro is ${PRICING.proMonthly}/month or ${PRICING.proYearly}/year ($
              {PRICING.proYearlyMonthly}/month). Prefer to pay once? A ${PRICING.day} Day Pass, $
              {PRICING.batch} for {PRICING.batchTasks} tasks, or ${PRICING.studio} for{' '}
              {PRICING.studioTasks.toLocaleString()}. No cancellation maze on any of them.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button href="/pricing" variant="primary">
                See plans
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button href="/tools" variant="outline">
                Start with a tool
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Free</p>
              <p className="mt-2 font-display text-4xl text-ink">$0</p>
              <p className="mt-1 text-xs text-ink-muted">
                {FREE_DAILY_TASKS} tasks a day · all tools · small ads
              </p>
            </div>
            <div className="rounded-2xl border border-mint-300 bg-mint-50 p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mint-800">
                  Pro Yearly
                </p>
                <span className="rounded-full bg-mint-700 px-2 py-0.5 text-[10px] font-medium text-white">
                  Best value
                </span>
              </div>
              <p className="mt-2 font-display text-4xl text-ink">${PRICING.proYearly}</p>
              <p className="mt-1 text-xs text-ink-muted">
                ${PRICING.proYearlyMonthly}/mo · unlimited · no ads
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Day Pass</p>
              <p className="mt-2 font-display text-4xl text-ink">
                ${PRICING.day}
                <span className="ml-1 font-sans text-sm font-normal text-ink-muted">/24h</span>
              </p>
              <p className="mt-1 text-xs text-ink-muted">unlimited · no ads · no renewal</p>
            </div>
            <div className="rounded-2xl border border-line bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Batch Pack</p>
              <p className="mt-2 font-display text-4xl text-ink">${PRICING.batch}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {PRICING.batchTasks} tasks · never expire · no ads
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ ----------------------------------------------------------------- */}
      <section className="border-t border-line bg-cream/60">
        <div className="mx-auto grid max-w-content gap-10 px-5 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">FAQ</p>
            <h2 className="mt-2 font-display text-4xl leading-[1.05] tracking-tight text-ink">
              Questions worth asking.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">
              Still unsure about something? Email{' '}
              <a
                href={`mailto:${site.contactEmail}`}
                className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-4 hover:decoration-mint-500"
              >
                {site.contactEmail}
              </a>
              . A human reads it.
            </p>
          </div>

          <div className="space-y-3">
            {HOME_FAQS.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-xl border border-line bg-white px-5 py-4 shadow-sm"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-ink">
                  {faq.q}
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition-transform group-open:rotate-45">
                    <span className="text-base leading-none">+</span>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Community ----------------------------------------------------------- */}
      <section className="border-t border-line bg-white">
        <div className="mx-auto max-w-content px-5 py-16">
          <div className="relative overflow-hidden rounded-4xl border border-line bg-cream px-6 py-8 sm:px-10 sm:py-10">
            <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-mint-200/50 blur-2xl" />
            <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <Image
                  src="/community-logo.png"
                  alt="AIML Dashers Community logo"
                  width={160}
                  height={160}
                  className="h-16 w-16 shrink-0 rounded-full border border-line shadow-sm"
                />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">
                    {site.communityName}
                  </p>
                  <h2 className="mt-2 font-display text-3xl leading-[1.05] tracking-tight text-ink sm:text-4xl">
                    Learn with us, not alone.
                  </h2>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
                    We also run a free community for new tech aspirants. Get curated AI/ML updates,
                    free certification courses, hackathon alerts, and honest guidance — no
                    gatekeeping.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {['Free courses', 'AI/ML updates', 'Hackathon alerts', 'Career guidance'].map(
                      (item) => (
                        <span
                          key={item}
                          className="rounded-full border border-line bg-white px-3 py-1 text-[11px] font-medium text-ink-soft"
                        >
                          {item}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
                <Button
                  href={site.communityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="lg"
                  variant="secondary"
                >
                  Join the WhatsApp community
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <p className="text-[11px] text-ink-muted">50+ members · free to join</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA ----------------------------------------------------------- */}
      <section className="mx-auto max-w-content px-5 pb-20 pt-16">
        <div className="relative overflow-hidden rounded-4xl border border-mint-200 bg-mint-50 px-6 py-12 text-center sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-mint-200/60 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-amber-100/70 blur-2xl" />
          <div className="relative">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mint-600 text-white shadow-sm">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mx-auto mt-5 max-w-2xl font-display text-4xl leading-[1.05] tracking-tight text-ink sm:text-5xl">
              Your files are none of our business.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted">
              Open a tool and see how quiet PDF work can be. No sign-up, no upload spinner, no “we’ll
              email you when it’s ready.”
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Button href="/tools" size="lg" variant="secondary">
                Open the toolkit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button href="/pricing" size="lg" variant="outline">
                Compare plans
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
