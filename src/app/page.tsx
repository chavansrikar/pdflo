import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Fingerprint,
  Gauge,
  Lock,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { HomeToolBrowser } from '@/components/HomeToolBrowser';
import { QuickCheck } from '@/components/QuickCheck';
import { ToolCard } from '@/components/ToolCard';
import { TOOL_GRID } from '@/lib/tool-grid';
import { Badge, Button } from '@/components/ui';
import { site } from '@/lib/site';
import { POPULAR_TOOLS, TOOLS, TOOLS_BY_CATEGORY } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'Free PDF Converter, Compressor & Editor',
  description: `Merge, split, compress, convert, sign, and edit PDFs, images, and Word files in your browser. Unlimited and free forever, no uploads, no account.`,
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
    description: `Merge, split, compress, convert, sign, and edit PDFs in your browser. Unlimited and free forever, no uploads, no account.`,
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Free PDF Converter, Compressor & Editor · PDFNest',
    description: `Merge, split, compress, convert, sign, and edit PDFs in your browser. Unlimited and free forever.`,
  },
};

const HOME_FAQS = [
  {
    q: 'Are my PDFs really not uploaded?',
    a: 'Correct. PDFNest has no file-upload endpoint. The tools use pdf-lib and pdf.js, which run inside your browser tab. Your document is read from disk, processed with your device’s memory and CPU, and saved back to disk. There is no server copy to delete because none is ever made.',
  },
  {
    q: 'Is PDFNest really free?',
    a: 'Yes. Every tool is free, unlimited, and available to everyone. There are no paid tiers, subscriptions, passes, trials, watermarks, or card details. Your browser does the processing, so there is no server bill to recover through charges.',
  },
  {
    q: 'Do I need to install anything?',
    a: 'No. Open a tool, drop in a file, and go. PDFNest works in current versions of Chrome, Edge, Firefox, and Safari. Your document is never sent on a server round-trip; the page and its local processing code load from the site, then all document work happens in the tab.',
  },
  {
    q: 'Can PDFNest edit the text inside a PDF?',
    a: 'Yes. Open a PDF in any tool and choose Edit on its file card to inspect pages, edit extracted text in place, or run OCR on a scanned page. Changes are applied locally and saved as a new PDF — nothing is uploaded.',
  },
  {
    q: 'What happens to my files after I close the tab?',
    a: 'They are gone from memory when the tab closes, because they only ever lived in the tab. The file on your disk is untouched. Downloaded results are regular files saved by your browser.',
  },
  {
    q: 'Do I need an account or a license key?',
    a: 'No. There is nothing to sign up for and no key to enter. Open any tool, drop in a file, and download the result. No email, no password, no activation screen.',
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
    us: 'Nothing. Every tool is free, unlimited, and watermark-free.',
  },
];

const TRUST_POINTS = [
  { icon: Lock, label: 'No uploads' },
  { icon: WifiOff, label: 'Works in this tab' },
  { icon: Fingerprint, label: 'No account, no profile' },
  { icon: Check, label: 'Free forever' },
  { icon: Gauge, label: 'Page-by-page' },
];

/**
 * Real screenshots captured from the running tools by
 * scripts/capture-showcase.mjs (public/showcase/*.png, resized to 760px
 * wide). Wrapper backgrounds match each screenshot's own surround colour so
 * the letterboxed frames blend seamlessly at a shared aspect ratio.
 */
const SHOWCASE_SHOTS = [
  {
    src: '/showcase/merge.png',
    alt: 'Merge PDF tool showing two uploaded PDFs, sample.pdf and sample-b.pdf, listed in order with page counts and reorder controls',
    width: 760,
    height: 555,
    frameClass: 'bg-[#f5f4fb]',
    title: 'Merge PDF files',
    caption:
      'Two PDFs loaded and listed in merge order. Reorder with the arrows, then combine them into one file — all in this tab.',
    href: '/tools/merge-pdf',
  },
  {
    src: '/showcase/compress.png',
    alt: 'Compress PDF tool showing an uploaded PDF with Target file size mode selected and a 500 KB target',
    width: 760,
    height: 432,
    frameClass: 'bg-[#f5f4fb]',
    title: 'Compress to a target size',
    caption:
      'A PDF loaded with target-size mode set to 500 KB. Choose a preset level or an exact size, then compare before and after.',
    href: '/tools/compress-pdf',
  },
  {
    src: '/showcase/editor.png',
    alt: 'PDF editor dialog showing page 1 of a sample PDF with its extracted text lines ready to edit and a Save edited copy button',
    width: 760,
    height: 541,
    frameClass: 'bg-white',
    title: 'Edit text in place',
    caption:
      'The built-in editor open on page 1, with the extracted lines ready to correct. Save a copy — the original stays untouched.',
    href: '/tools/edit-pdf',
  },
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
          description: 'Every tool is free, unlimited, and ad-free. No account or upload.',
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

      {/* Hero + popular tools ------------------------------------------------ */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-grid [mask-image:radial-gradient(ellipse_at_top,black,transparent_72%)]" />
        <div className="pointer-events-none absolute -right-32 -top-24 -z-10 h-[420px] w-[420px] rounded-full bg-mint-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-40 -z-10 h-[300px] w-[300px] rounded-full bg-mint-100/60 blur-3xl" />

        <div className="mx-auto max-w-content px-5 pb-6 pt-6 sm:pb-8 sm:pt-10">
          <div className="mx-auto max-w-3xl text-center">
            <p className="hidden text-[11px] font-semibold uppercase tracking-[0.2em] text-mint-700 sm:block">
              PDFNest
            </p>
            <div className="mt-3 hidden flex-wrap items-center justify-center gap-2 sm:flex">
              <Badge tone="mint">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Private by architecture
              </Badge>
              <Badge tone="outline" className="hidden sm:inline-flex">No uploads. No accounts.</Badge>
            </div>

            <h1 className="mt-0 font-sans text-[1.85rem] font-bold leading-[1.1] tracking-tight text-ink sm:mt-4 sm:font-display sm:text-5xl sm:font-semibold sm:tracking-[-0.02em] lg:text-[3.25rem]">
              Free PDF tools that never see your files.
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:mt-4 sm:text-[17px]">
              <span className="sm:hidden">
                Merge, split, compress, convert, sign, and edit PDFs — private and free.
              </span>
              <span className="hidden sm:inline">
                Merge, split, compress, convert, sign, and organize PDFs — plus JPG, PNG, and Word
                conversions — right here in your browser. Your document is read from your disk,
                processed on your device, and saved straight back.
              </span>
            </p>
            <p className="mx-auto mt-3 hidden max-w-2xl text-xs leading-relaxed text-ink-muted sm:block">
              Faster processing, conversion, and export in your browser. We only provide the logic
              and libraries — no uploads, no storage, no account.
            </p>

            <div className="mt-5 hidden flex-col justify-center gap-2.5 sm:mt-6 sm:flex sm:flex-row sm:gap-3">
              <Button href="/tools" size="lg" variant="primary">
                Browse all {TOOLS.length} tools
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button href="/tools/compress-pdf" size="lg" variant="outline" className="hidden sm:inline-flex">
                Compress a PDF
              </Button>
            </div>

            <dl className="mx-auto mt-7 hidden max-w-2xl grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-5 sm:grid sm:grid-cols-5">
              {TRUST_POINTS.map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center justify-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-mint-700" aria-hidden="true" />
                  <dt className="text-[11px] leading-tight text-ink-muted">{label}</dt>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-6 hidden rounded-2xl sm:mt-8 border border-line bg-white/70 p-4 shadow-card backdrop-blur-sm sm:p-6 lg:block">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-mint-700">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Most-used tools
                </p>
                <h2 className="mt-1.5 font-display text-2xl tracking-tight text-ink sm:text-3xl">
                  Start with the job in front of you.
                </h2>
              </div>
              <Link
                href="/tools"
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-mint-700 underline-offset-4 hover:underline"
              >
                See all {TOOLS.length} tools
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className={`${TOOL_GRID} mt-4`}>
              {POPULAR_TOOLS.slice(0, 6).map((tool) => (
                <ToolCard key={tool.slug} slug={tool.slug} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <HomeToolBrowser />

      {/* All tools ----------------------------------------------------------- */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-content px-5 py-16 sm:py-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">
                The full toolkit
              </p>
              <h2 className="mt-2 font-display text-3xl leading-[1.05] tracking-tight text-ink sm:text-4xl">
                Every PDF job, one quiet place.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
                Browse by category or open the searchable directory. Every tool is free, unlimited, and
                processed on your device.
              </p>
            </div>
            <Link
              href="/tools"
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-mint-700 underline-offset-4 hover:underline"
            >
              Open the directory
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 space-y-9">
            {TOOLS_BY_CATEGORY.map((group) => (
              <div key={group.category}>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
                      {group.label}
                    </h3>
                    <p className="mt-0.5 text-xs text-ink-muted">{group.description}</p>
                  </div>
                  <span className="text-[11px] tabular-nums text-ink-muted">
                    {group.tools.length} {group.tools.length === 1 ? 'tool' : 'tools'}
                  </span>
                </div>
                <div className={`${TOOL_GRID} mt-3`}>
                  {group.tools.map((tool) => (
                    <ToolCard key={tool.slug} slug={tool.slug} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick check --------------------------------------------------------- */}
      <section className="relative overflow-hidden border-b border-line bg-cream/70">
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

      {/* Why local ----------------------------------------------------------- */}
      <section id="why-local" className="scroll-mt-20">
        <div className="mx-auto grid max-w-content gap-12 px-5 py-16 sm:py-20 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:gap-16">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">
              Why local processing
            </p>
            <h2 className="mt-2 font-display text-3xl leading-[1.05] tracking-tight text-ink sm:text-4xl">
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
                'No license keys, checkout pages, or payment details anywhere.',
                'No ads, no ad scripts, and no document analytics.',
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

          <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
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
        <div className="mx-auto max-w-content px-5 py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-300">
              How it works
            </p>
            <h2 className="mt-2 font-display text-3xl leading-[1.05] tracking-tight text-cream sm:text-4xl">
              Three steps. No queue, no email, no mystery.
            </h2>
          </div>

          <ol className="mt-9 grid gap-8 sm:grid-cols-3">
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
                <h3 className="mt-2 font-display text-xl text-cream">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-cream/60">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Free forever ------------------------------------------------------- */}
      <section className="mx-auto max-w-content px-5 py-16 sm:py-20">
        <div className="grid gap-8 rounded-2xl border border-mint-200 bg-mint-50/70 p-6 shadow-card sm:p-9 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <Badge tone="mint">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Free forever, for everyone
            </Badge>
            <h2 className="mt-3 font-display text-3xl leading-[1.05] tracking-tight text-ink sm:text-4xl">
              Every tool. No limits. No sign-up. No charge.
            </h2>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-muted">
              All {TOOLS.length} tools — merge, split, compress, convert, rotate, sign, organize, and more —
              are free and unlimited. No watermarks, no daily counter, no ads, and no card details. The work
              happens in your browser, so there is no server bill to pass on to you.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Button href="/tools" variant="primary">
                Open the toolkit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button href="/pricing" variant="outline">
                Why it is free
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ['Every tool', 'Unlimited use, no daily cap'],
              ['No account', 'No email, no login, no key'],
              ['No ads', 'No ad script or tracking pixels'],
              ['No watermark', 'Clean output, every time'],
            ].map(([title, body]) => (
              <div key={title} className="rounded-xl border border-line bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mint-700">{title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* See it in action ---------------------------------------------------- */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-content px-5 py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">
              From the tools themselves
            </p>
            <h2 className="mt-2 font-display text-3xl leading-[1.05] tracking-tight text-ink sm:text-4xl">
              See it in action.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">
              No mockups — these are the actual Merge, Compress, and Edit screens with sample files
              loaded. What you see is the whole workflow: drop a file in, and the work happens in
              this tab.
            </p>
            <p className="mt-5 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full border border-line bg-white px-4 py-2 text-xs font-medium text-ink-soft shadow-sm">
              <span>
                <strong className="font-semibold tabular-nums text-ink">{TOOLS.length}</strong> tools
              </span>
              <span aria-hidden="true" className="text-mint-600">·</span>
              <span>
                <strong className="font-semibold tabular-nums text-ink">0</strong> uploads
              </span>
              <span aria-hidden="true" className="text-mint-600">·</span>
              <span>works offline</span>
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SHOWCASE_SHOTS.map((shot) => (
              <article
                key={shot.href}
                className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card"
              >
                <div className={`relative aspect-[16/11] overflow-hidden border-b border-line ${shot.frameClass}`}>
                  <img
                    src={shot.src}
                    alt={shot.alt}
                    width={shot.width}
                    height={shot.height}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-xl tracking-tight text-ink">{shot.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{shot.caption}</p>
                  <Link
                    href={shot.href}
                    className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-mint-700 underline-offset-4 hover:underline"
                  >
                    Try it
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ ----------------------------------------------------------------- */}
      <section className="border-t border-line bg-cream/60">
        <div className="mx-auto grid max-w-content gap-10 px-5 py-16 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-700">FAQ</p>
            <h2 className="mt-2 font-display text-3xl leading-[1.05] tracking-tight text-ink sm:text-4xl">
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
        <div className="mx-auto max-w-content px-5 py-14 sm:py-16">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-cream px-6 py-8 sm:px-10 sm:py-9">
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
                  <h2 className="mt-2 font-display text-2xl leading-[1.05] tracking-tight text-ink sm:text-3xl">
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
      <section className="mx-auto max-w-content px-5 pb-16 pt-4">
        <div className="relative overflow-hidden rounded-2xl border border-mint-200 bg-mint-50 px-6 py-10 text-center sm:px-12 sm:py-14">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-mint-200/60 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-mint-100/60 blur-2xl" />
          <div className="relative">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-mint-600 text-white shadow-sm">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mx-auto mt-4 max-w-2xl font-display text-3xl leading-[1.05] tracking-tight text-ink sm:text-4xl">
              Your files are none of our business.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-ink-muted">
              Open a tool and see how quiet PDF work can be. No sign-up, no upload spinner, no “we’ll
              email you when it’s ready.”
            </p>
            <div className="mt-5 hidden flex-col justify-center gap-2.5 sm:mt-6 sm:flex sm:flex-row sm:gap-3">
              <Button href="/tools" size="lg" variant="secondary">
                Open the toolkit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button href="/pricing" size="lg" variant="outline">
                Why it is free
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
