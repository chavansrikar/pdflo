import type { Metadata } from 'next';
import { ArrowRight, Check, Heart, Lock, ShieldCheck, Sparkles, WifiOff } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { site } from '@/lib/site';
import { TOOLS } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'Always free, for everyone',
  description:
    'PDFNest is 100% free forever. Every PDF, image, and Word tool is unlimited, ad-free, and private — no account, no uploads, no data collection.',
  alternates: { canonical: '/pricing' },
  openGraph: {
    type: 'website',
    title: 'Always free, for everyone · PDFNest',
    description: 'PDFNest is 100% free forever. Every tool is unlimited, ad-free, and private — no account, no uploads.',
    url: '/pricing',
    siteName: site.name,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Always free, for everyone · PDFNest',
    description: 'PDFNest is 100% free forever. Every tool is unlimited, ad-free, and private — no account, no uploads.',
  },
};

const FREE_FAQS = [
  {
    q: 'Is it really free forever?',
    a: 'Yes. Every tool is free, unlimited, and available to everyone. There are no paid tiers, no subscriptions, no day passes, no trial that expires, and no card details to enter. Files are processed in your own browser, so there is no server bill to recover through charges.',
  },
  {
    q: 'What is the catch?',
    a: 'There is none. No watermarks, no page limits, no ads, and no upsell screens. The toolkit is focused on the jobs people actually have — merge, split, compress, convert, rotate, sign, organize, and more — and it runs entirely on your device.',
  },
  {
    q: 'How can a free site stay online?',
    a: 'The app is a static site with no document storage, no upload endpoint, and no processing servers. Your browser does the work with pdf-lib and pdf.js. Hosting a static site is inexpensive, so there is no need to charge for tools or show advertising.',
  },
  {
    q: 'Do I need an account?',
    a: 'No. There is nothing to sign up for and nothing to log in to. No email, no password, no profile, no marketing list. Open a tool, drop in a file, and download the result.',
  },
  {
    q: 'Do you collect or store my documents?',
    a: 'No. Your files never leave your device. There is no upload route and no document database, so there is nothing to retain, log, or share. Closing the tab discards the in-memory copy; your original files stay untouched on disk.',
  },
  {
    q: 'Are there ads or trackers?',
    a: 'No ads and no ad scripts. Optional, privacy-friendly analytics can be enabled by the operator to count aggregate page views, but it never receives file names, document contents, or personal details. The tools themselves make no third-party requests with your files.',
  },
  {
    q: 'Can I use it on my phone, tablet, and laptop?',
    a: 'Yes. It runs in any modern browser and works the same everywhere. There is no per-device activation and no limit on how many files you process.',
  },
  {
    q: 'Will new tools be free too?',
    a: `Yes. Every tool in the directory — all ${TOOLS.length} of them, from Merge PDF and Word-to-PDF to redaction, PDF/A, and Office conversions — is free. New tools ship free as well.`,
  },
];

const REASONS = [
  {
    icon: WifiOff,
    title: 'Local processing',
    body: 'The work happens in your browser tab with open-source PDF engines. There is no upload endpoint, no queue, and no processing server to pay for.',
  },
  {
    icon: ShieldCheck,
    title: 'No accounts',
    body: 'No sign-up flow, no identity database, and no email list. That removes both cost and the temptation to collect personal data.',
  },
  {
    icon: Heart,
    title: 'No ads',
    body: 'No advertising network is loaded, so nothing sits beside your work or tries to read it. The interface stays quiet and focused on the task.',
  },
  {
    icon: Lock,
    title: 'No data collection',
    body: 'Your documents are never received. With nothing to store or analyze, there is no data business hidden behind the tools.',
  },
];

export default function PricingPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FAQPage',
        mainEntity: FREE_FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
    ],
  };

  return (
    <div className="mx-auto max-w-content px-5 pb-20 pt-12 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="mx-auto max-w-3xl text-center">
        <Badge tone="mint">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          100% free · forever · for everyone
        </Badge>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Always free, for everyone.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-muted">
          No paid plans, no subscriptions, no passes, and no limits. All {TOOLS.length} tools are free and
          unlimited, with no ads and no account. Your files stay on your device — that is what keeps the
          whole toolkit free.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/tools" size="lg">
            Open the toolkit
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button href="/#why-local" size="lg" variant="outline">
            How local processing works
          </Button>
        </div>
      </div>

      <section className="mx-auto mt-20 max-w-5xl" aria-labelledby="why-free">
        <div className="text-center">
          <Badge tone="outline">The model</Badge>
          <h2 id="why-free" className="mt-3 font-display text-4xl tracking-tight text-ink">
            Why a fully free PDF toolkit is possible.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Most PDF sites upload your file, then charge you or show ads to cover the servers. We removed the
            servers from the equation. The result is a quiet, private toolkit with nothing to sell.
          </p>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {REASONS.map((item) => (
            <div key={item.title} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <item.icon className="h-5 w-5 text-mint-700" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-ink">{item.title}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-4xl" aria-labelledby="always-get">
        <div className="rounded-3xl border border-mint-200 bg-mint-50/70 p-6 sm:p-9">
          <Badge tone="mint">
            <Check className="h-3 w-3" aria-hidden="true" />
            What you always get
          </Badge>
          <h2 id="always-get" className="mt-3 font-display text-3xl tracking-tight text-ink sm:text-4xl">
            The whole toolkit, with no strings.
          </h2>
          <ul className="mt-6 grid gap-3 text-sm text-ink-soft sm:grid-cols-2">
            {[
              `All ${TOOLS.length} tools, including Compress, Merge, Split, Convert, Rotate, Sign, and Word to PDF`,
              'Unlimited tasks — no daily counter and no reset at midnight',
              'No watermarks, no page caps, and no reduced-quality previews',
              'No account, no email, and no device activation',
              'No ads, no ad scripts, and no document analytics',
              'Files processed locally — nothing is uploaded or stored',
              'Works on any modern browser, phone, tablet, or desktop',
              'New tools are added free for everyone',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-3xl" aria-labelledby="free-faq">
        <h2 id="free-faq" className="text-center font-display text-4xl tracking-tight text-ink">
          Free, with nothing to read between the lines.
        </h2>
        <div className="mt-8 space-y-3">
          {FREE_FAQS.map((faq) => (
            <details key={faq.q} className="group rounded-xl border border-line bg-white px-5 py-4 shadow-sm">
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
        <p className="mt-8 text-center text-sm text-ink-muted">
          Still curious? Email{' '}
          <a
            href={`mailto:${site.contactEmail}`}
            className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-4 hover:decoration-mint-500"
          >
            {site.contactEmail}
          </a>
          . A human reads it.
        </p>
      </section>
    </div>
  );
}
