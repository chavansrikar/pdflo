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
import { FREE_DAILY_TASKS, hasCheckout, PRICING } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Pricing',
  description: `SheafPDF is free for ${FREE_DAILY_TASKS} tasks a day with small ads. Need more? A $${PRICING.day} Day Pass, $${PRICING.batch} Batch Pack (${PRICING.batchTasks} tasks), or $${PRICING.studio} Studio Pack (${PRICING.studioTasks.toLocaleString()} tasks). One-time payments, no subscription.`,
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
    q: 'Why ads instead of a subscription?',
    a: 'Most people need a PDF tool a few times a month, not every day. A subscription punishes them and creates churn. Small, clearly marked ads keep the free tier alive; one-time passes remove ads and add capacity for the weeks when you have real work. No recurring billing, no cancellation maze.',
  },
  {
    q: 'Do ads see my PDFs?',
    a: 'No. Your file never leaves the browser, so an ad script has nothing to read. Ads are loaded only on free pages such as the home page and tools directory, never inside the processing area. Paid passes remove ads entirely. If ad configuration is absent, no ad script loads at all.',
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
    a: 'At activation, SheafPDF verifies your key once with Gumroad, then issues a short signed token bound to this browser. The token proves you paid without a password and without an account. Your browser checks the signature locally; a copied token will not work on a different device. If a pass is refunded or cancelled, SheafPDF re-checks quietly the next time you are online.',
  },
  {
    q: 'Can I use one pass on more than one device?',
    a: 'A pass is for the person, not a single tab. Activate the same key on the laptop and desktop you actually work on. Each device gets its own signed token. Please do not share the key publicly or resell it.',
  },
  {
    q: 'How does payment work?',
    a: 'Gumroad handles checkout, receipts, taxes, and pass keys. We never see or store your card details. After purchase, Gumroad emails a key; paste it on the activate page. One-time passes have no recurring charge.',
  },
  {
    q: 'What is the refund policy?',
    a: `${PRICING.refundDays} days, no interrogation. Email support with your receipt and we will refund you through Gumroad. If the tools did not do what you needed, we would rather have the feedback than your money.`,
  },
  {
    q: 'Do I need a pass to keep using files I already processed?',
    a: 'No. Processed files are ordinary downloads on your disk. Nothing in SheafPDF expires, locks, or phones home later. If a pass runs out, you simply return to the free daily limit.',
  },
];

const INCLUDED = [
  { feature: 'Every PDF tool', free: true, pass: true },
  { feature: 'No watermarks', free: true, pass: true },
  { feature: 'Local, no-upload processing', free: true, pass: true },
  { feature: 'No account or email', free: true, pass: true },
  { feature: 'Daily tasks', free: `${FREE_DAILY_TASKS} / day`, pass: 'Unlimited or credits' },
  { feature: 'Ads', free: 'Small, clearly marked', pass: false },
  { feature: 'Day Pass', free: false, pass: '24 hours unlimited' },
  { feature: 'Batch / Studio tasks', free: false, pass: 'Never expire' },
  { feature: 'Priority support', free: false, pass: 'Studio Pack' },
];

const COMPETITORS = [
  {
    name: 'iLovePDF Premium',
    price: '$6–$11 / month',
    note: 'Subscription; annual or monthly. Free tier has limits and ads.',
  },
  {
    name: 'Sejda Week Pass',
    price: '$5 / week',
    note: 'One-time short pass; monthly and desktop plans also exist.',
  },
  {
    name: 'Smallpdf Pro',
    price: '$9–$12 / month',
    note: 'Subscription, region-dependent; yearly plans are discounted.',
  },
  {
    name: 'SheafPDF passes',
    price: `$${PRICING.day} day · $${PRICING.batch} / ${PRICING.batchTasks} tasks`,
    note: `No subscription. Studio Pack is $${PRICING.studio} for ${PRICING.studioTasks.toLocaleString()} tasks.`,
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
        name: 'SheafPDF passes',
        description:
          'One-time passes for unlimited private PDF tasks in the browser. No subscription, no account, no uploads.',
        offers: [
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
          Free with small ads · one-time passes · no subscription
        </Badge>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          Pay for the job, not another subscription.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-muted">
          {FREE_DAILY_TASKS} tasks a day are free, supported by small ads. When you need more, buy a $
          {PRICING.day} Day Pass, a ${PRICING.batch} Batch Pack ({PRICING.batchTasks} tasks), or a $
          {PRICING.studio} Studio Pack ({PRICING.studioTasks.toLocaleString()} tasks). One payment, no
          renewal, no account.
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
              Activate your pass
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

      {/* Why passes */}
      <section className="mx-auto mt-20 max-w-5xl" aria-labelledby="why-passes">
        <div className="text-center">
          <Badge tone="outline">The model</Badge>
          <h2 id="why-passes" className="mt-3 font-display text-4xl tracking-tight text-ink">
            How a free PDF site can stay alive.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
            This is the iLovePDF playbook adapted for a starter product: make the free tools genuinely
            useful, keep the costs near zero by processing locally, and charge a small one-time amount
            when someone has a real workload. No growth hacks, no forced trial.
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
              title: 'A pass for one urgent day',
              body: `$${PRICING.day} unlocks everything for 24 hours. The price of a coffee, no renewal, no “cancel before Friday” trap.`,
            },
            {
              icon: Coins,
              title: 'Bulk packs for real work',
              body: `${PRICING.batchTasks} tasks for $${PRICING.batch}, or ${PRICING.studioTasks.toLocaleString()} for $${PRICING.studio}. One payment, tasks do not expire.`,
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
            Free and paid both run entirely in the browser, both avoid accounts, and both avoid document
            uploads. A pass buys capacity and removes ads — not permission to handle your files.
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div className="hidden grid-cols-[1.6fr_0.7fr_0.7fr] gap-3 border-b border-line bg-cream px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-muted sm:grid">
            <span>What you get</span>
            <span className="text-center">Free</span>
            <span className="text-center text-mint-800">Pass</span>
          </div>
          {INCLUDED.map((row, index) => (
            <div
              key={row.feature}
              className={`grid grid-cols-[1.6fr_0.7fr_0.7fr] items-center gap-2 px-4 py-3 text-xs sm:gap-3 sm:px-5 sm:text-sm ${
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

      {/* How SheafPDF makes money */}
      <section className="mx-auto mt-20 max-w-4xl" aria-labelledby="business-model">
        <div className="rounded-3xl border border-mint-200 bg-mint-50/70 p-6 sm:p-9">
          <div className="max-w-2xl">
            <Badge tone="mint">
              <BadgeCheck className="h-3 w-3" aria-hidden="true" />
              A small, honest business
            </Badge>
            <h2 id="business-model" className="mt-3 font-display text-3xl tracking-tight text-ink sm:text-4xl">
              How SheafPDF makes money
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              There is no venture capital, no ad network reading your documents, and no data broker behind
              this site. Two simple revenue lines keep the lights on:
            </p>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-mint-200 bg-white p-4">
              <Megaphone className="h-4 w-4 text-mint-700" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink">Free-tier ads</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Clearly marked placements on public pages. Ads never see a file, because the file never
                leaves your device. Paid passes remove them.
              </p>
            </div>
            <div className="rounded-2xl border border-mint-200 bg-white p-4">
              <Ticket className="h-4 w-4 text-mint-700" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink">One-time passes</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Day Pass, Batch Pack, and Studio Pack. No recurring billing, no card on file, no
                cancellation maze. You buy capacity when you need it.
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
            const sheaf = item.name.startsWith('SheafPDF');
            return (
              <div
                key={item.name}
                className={`rounded-2xl border p-4 ${
                  sheaf ? 'border-mint-400 bg-mint-50' : 'border-line bg-white'
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className={`text-sm font-medium ${sheaf ? 'text-mint-900' : 'text-ink'}`}>
                    {item.name}
                  </p>
                  <p className={`shrink-0 text-sm font-semibold ${sheaf ? 'text-mint-800' : 'text-ink'}`}>
                    {item.price}
                  </p>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{item.note}</p>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-center text-[11px] leading-relaxed text-ink-muted">
          SheafPDF is a focused toolkit, not a direct feature-for-feature replacement for every suite.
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
            href={`mailto:${site.contactEmail}?subject=${encodeURIComponent('SheafPDF team passes')}`}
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
            Activate a pass
          </Button>
        </div>
      </section>
    </div>
  );
}
