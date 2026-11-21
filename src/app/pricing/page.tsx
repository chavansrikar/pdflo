import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  Coins,
  KeyRound,
  Lock,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Ticket,
  Timer,
  X,
} from 'lucide-react';
import { PricingPlans } from '@/components/PricingPlans';
import { Badge, Button } from '@/components/ui';
import { site } from '@/lib/site';
import { formatINR, FREE_DAILY_TASKS, hasCheckout, PRICING, PRICING_INR } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Pricing — Free PDF Tools & Pro Plans',
  description: `PDFNest is free for ${FREE_DAILY_TASKS} tasks a day with small ads — ${formatINR(PRICING_INR.free)} forever. Go Pro for $${PRICING.proMonthly}/month or $${PRICING.proYearly}/year (about $${PRICING.proYearlyMonthly}/month), or choose a $${PRICING.day} Day Pass, $${PRICING.batch} Batch Pack (${PRICING.batchTasks} tasks), or $${PRICING.studio} Studio Pack (${PRICING.studioTasks.toLocaleString()} tasks). India-friendly prices: ${formatINR(PRICING_INR.proMonthly)}/month or ${formatINR(PRICING_INR.proYearly)}/year for Pro, from ${formatINR(PRICING_INR.day)} for a pass.`,
  alternates: { canonical: '/pricing' },
};

const PLAN_FAQ = [
  {
    q: 'What counts as a task?',
    a: 'One completed output: one merged PDF, one split file or ZIP, one re-numbered PDF, one compressed file. Reading a file and changing settings is free — the count only moves when a result is produced. If processing fails, the task is given back automatically.',
  },
  {
    q: 'How is the free limit tracked if there are no accounts?',
    a: 'A small counter in your browser’s local storage. It resets at midnight in your local time. Clearing site data resets it too. We chose honesty over invasive device fingerprinting — the free plan is for people who want to try the tools, not a DRM puzzle.',
  },
  {
    q: 'Why ads, Pro, and passes?',
    a: 'Different people need different things. Small ads keep the free plan alive. Pro Monthly and Pro Yearly are for regular users who want unlimited tasks and no ads. Day, Batch, and Studio passes are for people who would rather pay once than start a subscription. All three are optional, and the free plan never expires.',
  },
  {
    q: 'What do I get with Pro?',
    a: `Pro Monthly is $${PRICING.proMonthly}/month and Pro Yearly is $${PRICING.proYearly}/year — about $${PRICING.proYearlyMonthly}/month. Both include unlimited tasks, no ads, every current and future tool, and the same local processing. Pro Yearly adds priority email support and six months free compared with paying monthly.`,
  },
  {
    q: 'Do you have India-friendly pricing?',
    a: `Yes. Every plan shows an India price next to the USD one: ${formatINR(PRICING_INR.free)} for the free tier (free forever), ${formatINR(PRICING_INR.proMonthly)}/month or ${formatINR(PRICING_INR.proYearly)}/year (about ${formatINR(PRICING_INR.proYearlyMonthly)}/month effective) for Pro, and ${formatINR(PRICING_INR.day)}, ${formatINR(PRICING_INR.batch)}, and ${formatINR(PRICING_INR.studio)} for the Day, Batch, and Studio passes. These are set well below a straight USD conversion so people in India get a fairer price. Gumroad checkout is in USD — the rupee amounts are a display reference, not a second billing currency. The core tools stay ${formatINR(PRICING_INR.free)} everywhere, on every domain, forever.`,
  },
  {
    q: 'Can I cancel Pro?',
    a: 'Yes. Pro is billed through Gumroad, and you can cancel from the Gumroad receipt or subscription page at any time. You keep Pro access until the end of the period you already paid for. No cancellation email, no retention maze, and no charge for the free plan.',
  },
  {
    q: 'Do ads see my PDFs?',
    a: 'No. Your file never leaves the browser, so an ad script has nothing to read. Ads are loaded only on free pages such as the home page and tools directory, never inside the processing area. Paid plans remove ads entirely. If ad configuration is absent, no ad script loads at all.',
  },
  {
    q: 'How does a Day Pass work?',
    a: `A Day Pass is $${PRICING.day} and unlocks unlimited tasks for 24 hours from purchase. It is meant for a single urgent job — a closing, a deadline, a one-off application. There is no renewal and no card on file.`,
  },
  {
    q: 'Do Batch and Studio tasks expire?',
    a: 'No. Batch Pack tasks and Studio Pack tasks stay in your browser until you use them. There is no monthly reset and no expiry date. The counter is stored locally, so clearing site data or switching browsers will not carry the balance across — activate on the device where you plan to work.',
  },
  {
    q: 'How can paid access work without asking me to log in?',
    a: 'At activation, PDFNest verifies your key once with Gumroad, then issues a short signed token bound to this browser. The token proves you paid without a password and without an account. Your browser checks the signature locally; a copied token will not work on a different device. If a plan is refunded or cancelled, PDFNest re-checks quietly the next time you are online.',
  },
  {
    q: 'Can I use one paid plan on more than one device?',
    a: 'A plan is for the person, not a single tab. Activate the same key on the laptop and desktop you actually work on. Each device gets its own signed token. Please do not share the key publicly or resell it.',
  },
  {
    q: 'How does payment work?',
    a: 'Gumroad handles checkout, receipts, taxes, renewals, and license keys. We never see or store your card details. After purchase, Gumroad emails a key; paste it on the activate page. Pro renews until you cancel, while passes are charged once.',
  },
  {
    q: 'What is the refund policy?',
    a: `${PRICING.refundDays} days, no interrogation. Email support with your receipt and we will refund you through Gumroad. If the tools did not do what you needed, we would rather have the feedback than your money.`,
  },
  {
    q: 'Do I need a paid plan to keep using files I already processed?',
    a: 'No. Processed files are ordinary downloads on your disk. Nothing in PDFNest expires, locks, or phones home later. If a paid plan runs out, you simply return to the free daily limit.',
  },
];

const INCLUDED = [
  { feature: 'Every PDF tool', free: true, pro: true, pass: true },
  { feature: 'No watermarks', free: true, pro: true, pass: true },
  { feature: 'Local, no-upload processing', free: true, pro: true, pass: true },
  { feature: 'No account or email', free: true, pro: true, pass: true },
  { feature: 'Daily tasks', free: `${FREE_DAILY_TASKS} / day`, pro: 'Unlimited', pass: 'Unlimited or credits' },
  { feature: 'Ads', free: 'Small, clearly marked', pro: false, pass: false },
  { feature: 'Billing', free: 'Free', pro: 'Monthly or yearly', pass: 'One-time' },
  { feature: 'Cancel anytime', free: true, pro: true, pass: true },
  { feature: 'Priority support', free: false, pro: 'Pro Yearly', pass: 'Studio Pack' },
];

const COMPETITORS = [
  {
    name: 'iLovePDF Premium',
    price: '$6–$11 / month',
    note: 'Subscription; annual or monthly. Free tier has limits and ads.',
  },
  {
    name: 'Smallpdf Pro',
    price: '$9–$12 / month',
    note: 'Subscription, region-dependent; yearly plans are discounted.',
  },
  {
    name: 'Sejda Week Pass',
    price: '$5 / week',
    note: 'One-time short pass; monthly and desktop plans also exist.',
  },
  {
    name: 'PDFNest',
    price: `$${PRICING.proYearlyMonthly}/mo · ${formatINR(PRICING_INR.proYearlyMonthly)}/mo in India`,
    note: `Free: ${FREE_DAILY_TASKS} tasks/day, ${formatINR(PRICING_INR.free)} forever. Pro: $${PRICING.proMonthly}/mo or $${PRICING.proYearly}/yr (${formatINR(PRICING_INR.proMonthly)}/${formatINR(PRICING_INR.proYearly)} in India). One-time passes from $${PRICING.day} (${formatINR(PRICING_INR.day)}).`,
  },
];

export default function PricingPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FAQPage',
        mainEntity: PLAN_FAQ.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
      {
        '@type': 'Product',
        name: 'PDFNest Pro and passes',
        description:
          'Optional Pro subscriptions and one-time passes for unlimited private PDF tasks in the browser. No account, no uploads.',
        offers: [
          {
            '@type': 'Offer',
            name: 'Pro Monthly',
            price: String(PRICING.proMonthly),
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
          {
            '@type': 'Offer',
            name: 'Pro Yearly',
            price: String(PRICING.proYearly),
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
          {
            '@type': 'Offer',
            name: 'Day Pass',
            price: String(PRICING.day),
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
          {
            '@type': 'Offer',
            name: 'Batch Pack',
            price: String(PRICING.batch),
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
          {
            '@type': 'Offer',
            name: 'Studio Pack',
            price: String(PRICING.studio),
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
        ],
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
          {formatINR(PRICING_INR.free)} free forever · Pro in India from{' '}
          {formatINR(PRICING_INR.proMonthly)}/mo · one-time passes
        </Badge>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Free for the everyday. Pro for the heavy days.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-muted">
          {FREE_DAILY_TASKS} tasks a day are free, supported by small ads. Go Pro for unlimited tasks and
          no ads — ${PRICING.proMonthly}/month or ${PRICING.proYearly}/year (${PRICING.proYearlyMonthly}
          /month). Prefer to pay once? A ${PRICING.day} Day Pass, ${PRICING.batch} Batch Pack (
          {PRICING.batchTasks} tasks), or ${PRICING.studio} Studio Pack (
          {PRICING.studioTasks.toLocaleString()} tasks). No account needed for any of them.
        </p>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-mint-700">
          In India, the same tools stay {formatINR(PRICING_INR.free)} forever — Pro is{' '}
          {formatINR(PRICING_INR.proMonthly)}/month or {formatINR(PRICING_INR.proYearly)}/year, with passes
          from {formatINR(PRICING_INR.day)}. Lower prices, same local privacy.
        </p>
      </div>

      <PricingPlans />

      <div className="mx-auto mt-6 flex max-w-5xl flex-col gap-3 text-center">
        <p className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
            Files never uploaded
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
            Payment data stays with Gumroad
          </span>
          <span className="inline-flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
            Already bought?{' '}
            <Link href="/activate" className="font-medium text-mint-700 underline underline-offset-4">
              Activate your key
            </Link>
          </span>
        </p>
        {!hasCheckout() ? (
          <p className="text-[11px] text-ink-muted">
            Checkout is being connected. Until it is live, the buttons open a pre-filled email and we will
            send a payment link by hand.
          </p>
        ) : null}
      </div>

      {/* How the model works */}
      <section className="mx-auto mt-20 max-w-5xl" aria-labelledby="why-passes">
        <div className="text-center">
          <Badge tone="outline">The model</Badge>
          <h2 id="why-passes" className="mt-3 font-display text-4xl tracking-tight text-ink">
            How a free PDF site can stay alive.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
            This is the iLovePDF playbook adapted for a local-first product: make the free tools genuinely
            useful, keep costs near zero by processing in the browser, and offer both a subscription for
            regulars and one-time passes for everyone else. No growth hacks, no forced trial.
          </p>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: Megaphone,
              title: 'Ads on the free tier',
              body: 'Small, clearly marked placements on public pages. No ads inside the tool workspace, no ad script with access to your file.',
            },
            {
              icon: Timer,
              title: 'Pro for regulars',
              body: `$${PRICING.proMonthly}/month or $${PRICING.proYearly}/year ($${PRICING.proYearlyMonthly}/month) for unlimited tasks, no ads, and every tool. In India: ${formatINR(PRICING_INR.proMonthly)}/month or ${formatINR(PRICING_INR.proYearly)}/year. Cancel anytime.`,
            },
            {
              icon: Coins,
              title: 'Passes for one-off jobs',
              body: `$${PRICING.day} for a day, ${PRICING.batchTasks} tasks for $${PRICING.batch}, or ${PRICING.studioTasks.toLocaleString()} for $${PRICING.studio}. In India: ${formatINR(PRICING_INR.day)}, ${formatINR(PRICING_INR.batch)}, or ${formatINR(PRICING_INR.studio)}. One payment, no renewal.`,
            },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <item.icon className="h-5 w-5 text-mint-700" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-ink">{item.title}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature comparison */}
      <section className="mx-auto mt-20 max-w-4xl" aria-labelledby="compare-plans">
        <div className="text-center">
          <Badge tone="outline">Compare</Badge>
          <h2 id="compare-plans" className="mt-3 font-display text-4xl tracking-tight text-ink">
            The same privacy on every plan.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Free, Pro, and passes all run entirely in the browser, all avoid accounts, and all avoid
            document uploads. Paid plans buy capacity and remove ads — not permission to handle your
            files.
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className="hidden grid-cols-[1.4fr_0.7fr_0.7fr_0.7fr] gap-3 border-b border-line bg-cream px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted sm:grid">
            <span>What you get</span>
            <span className="text-center">Free</span>
            <span className="text-center text-mint-800">Pro</span>
            <span className="text-center">Passes</span>
          </div>
          {INCLUDED.map((row, index) => (
            <div
              key={row.feature}
              className={`grid grid-cols-[1.4fr_0.7fr_0.7fr_0.7fr] items-center gap-2 px-4 py-3 text-xs sm:gap-3 sm:px-5 sm:text-sm ${
                index !== INCLUDED.length - 1 ? 'border-b border-line/70' : ''
              }`}
            >
              <span className="font-medium text-ink">{row.feature}</span>
              <span className="flex justify-center text-center text-ink-muted">
                {row.free === true ? (
                  <Check className="h-4 w-4 text-mint-600" aria-label="Included" />
                ) : row.free === false ? (
                  <X className="h-4 w-4 text-rose-400" aria-label="Not included" />
                ) : (
                  row.free
                )}
              </span>
              <span className="flex justify-center text-center font-medium text-mint-800">
                {row.pro === true ? (
                  <Check className="h-4 w-4 text-mint-600" aria-label="Included" />
                ) : row.pro === false ? (
                  <X className="h-4 w-4 text-rose-400" aria-label="Not included" />
                ) : (
                  row.pro
                )}
              </span>
              <span className="flex justify-center text-center text-ink-muted">
                {row.pass === true ? (
                  <Check className="h-4 w-4 text-mint-600" aria-label="Included" />
                ) : row.pass === false ? (
                  <X className="h-4 w-4 text-rose-400" aria-label="Not included" />
                ) : (
                  row.pass
                )}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* How PDFNest makes money */}
      <section className="mx-auto mt-20 max-w-4xl" aria-labelledby="business-model">
        <div className="rounded-3xl border border-mint-200 bg-mint-50/70 p-6 sm:p-9">
          <div className="max-w-2xl">
            <Badge tone="mint">
              <BadgeCheck className="h-3 w-3" aria-hidden="true" />
              A small, honest business
            </Badge>
            <h2 id="business-model" className="mt-3 font-display text-3xl tracking-tight text-ink sm:text-4xl">
              How PDFNest makes money
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              There is no venture capital, no ad network reading your documents, and no data broker behind
              this site. Three simple revenue lines keep the lights on:
            </p>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-mint-200 bg-white p-4">
              <Megaphone className="h-4 w-4 text-mint-700" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink">Free-tier ads</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Clearly marked placements on public pages. Ads never see a file, because the file never
                leaves your device. Paid plans remove them.
              </p>
            </div>
            <div className="rounded-2xl border border-mint-200 bg-white p-4">
              <Sparkles className="h-4 w-4 text-mint-700" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink">Pro subscriptions</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                ${PRICING.proMonthly}/month or ${PRICING.proYearly}/year for unlimited tasks and no ads
                (${formatINR(PRICING_INR.proMonthly)}/${formatINR(PRICING_INR.proYearly)} in India).
                Billed through Gumroad in USD; cancel whenever you like.
              </p>
            </div>
            <div className="rounded-2xl border border-mint-200 bg-white p-4">
              <Ticket className="h-4 w-4 text-mint-700" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink">One-time passes</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Day Pass, Batch Pack, and Studio Pack for people who prefer a single payment. No
                recurring charge, no cancellation maze.
              </p>
            </div>
          </div>
          <p className="mt-5 text-xs leading-relaxed text-ink-muted">
            We do not sell ads that read document contents, analytics profiles, or “anonymized” file data.
            There is no document data to sell — it never reaches a server. If that ever changes, the
            privacy page will change first.
          </p>
        </div>
      </section>

      {/* Competitor context */}
      <section className="mx-auto mt-20 max-w-4xl" aria-labelledby="price-context">
        <div className="text-center">
          <Badge tone="outline">Market check</Badge>
          <h2 id="price-context" className="mt-3 font-display text-4xl tracking-tight text-ink">
            What other PDF suites charge.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
            Public list prices checked in November 2026. Regional pricing and promotions vary, so treat
            this as a rough comparison, not a quote.
          </p>
        </div>
        <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
          {COMPETITORS.map((item) => {
            const isUs = item.name === 'PDFNest';
            return (
              <div
                key={item.name}
                className={`rounded-2xl border p-4 ${
                  isUs ? 'border-mint-400 bg-mint-50' : 'border-line bg-white'
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className={`text-sm font-medium ${isUs ? 'text-mint-900' : 'text-ink'}`}>
                    {item.name}
                  </p>
                  <p className={`shrink-0 text-sm font-semibold ${isUs ? 'text-mint-800' : 'text-ink'}`}>
                    {item.price}
                  </p>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{item.note}</p>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-center text-[11px] leading-relaxed text-ink-muted">
          PDFNest is a focused toolkit, not a direct feature-for-feature replacement for every suite.
          What it does, it does locally.
        </p>
      </section>

      {/* Team / bulk */}
      <section className="mx-auto mt-20 max-w-4xl" aria-labelledby="team-plans">
        <div className="flex flex-col gap-5 rounded-3xl border border-line bg-cream p-6 sm:flex-row sm:items-center sm:justify-between sm:p-9">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-ink">
              <Building2 className="h-5 w-5 text-mint-700" aria-hidden="true" />
              <h2 id="team-plans" className="font-display text-2xl tracking-tight">
                Team, school, or firm?
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Buy Studio Packs for a team in one invoice: 5+ seats at $19 per person, each with{' '}
              {PRICING.studioTasks.toLocaleString()} tasks and its own key. For 25+ people, ask about a
              volume rate. No admin console and no document dashboard — because there are no documents on
              our side.
            </p>
          </div>
          <Button
            href={`mailto:${site.contactEmail}?subject=${encodeURIComponent('PDFNest team passes')}`}
            variant="secondary"
            className="shrink-0"
          >
            <Building2 className="h-4 w-4" aria-hidden="true" />
            Ask about team passes
          </Button>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto mt-20 max-w-3xl" aria-labelledby="pricing-faq">
        <h2 id="pricing-faq" className="text-center font-display text-4xl tracking-tight text-ink">
          Pricing questions, answered plainly.
        </h2>
        <div className="mt-8 space-y-3">
          {PLAN_FAQ.map((faq) => (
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
          Something else?{' '}
          <a
            href={`mailto:${site.contactEmail}`}
            className="font-medium text-mint-700 underline decoration-mint-200 underline-offset-4 hover:decoration-mint-500"
          >
            {site.contactEmail}
          </a>
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/tools" variant="secondary">
            Open the toolkit
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button href="/activate" variant="outline">
            Activate a key
          </Button>
        </div>
      </section>
    </div>
  );
}
