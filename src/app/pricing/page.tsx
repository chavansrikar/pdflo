import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, KeyRound, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { CheckoutLink } from '@/components/CheckoutLink';
import { Badge, Button } from '@/components/ui';
import { site } from '@/lib/site';
import { CHECKOUT, FREE_DAILY_TASKS, hasCheckout, PRICING } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Pricing',
  description: `Sheaf is free for ${FREE_DAILY_TASKS} tasks a day. Pro is $${PRICING.monthly}/month or $${PRICING.lifetime} once, with every tool and no daily limit. Payments handled by Gumroad.`,
  alternates: { canonical: '/pricing' },
};

const PLAN_FAQ = [
  {
    q: 'What counts as a task?',
    a: 'One completed output: one merged PDF, one split ZIP, one re-numbered PDF, one compressed file. Reading a file and changing settings is free — the count only moves when you download a result. If processing fails, the task is given back automatically.',
  },
  {
    q: 'How is the free limit tracked if there are no accounts?',
    a: 'A small counter in your browser’s local storage. It resets at midnight in your local time. Clearing site data resets it too. We chose honesty over invasive device fingerprinting — the free plan is for people who want to try the tools, not a DRM puzzle.',
  },
  {
    q: 'What do I get with Pro?',
    a: 'No daily task limit on every current tool, plus new tools as they ship. The processing model does not change: files stay in your browser. Pro is about capacity, not about withholding privacy.',
  },
  {
    q: 'How does payment work?',
    a: 'Gumroad handles checkout, receipts, taxes, and license keys. We never see or store your card details. After purchase, Gumroad emails a license key; paste it on the activate page. Monthly subscriptions can be cancelled from your Gumroad receipt.',
  },
  {
    q: 'Can I use one license on more than one device?',
    a: 'Yes — the license is for the person, not a single tab. Use it on the laptop and desktop you actually work on. Please don’t share the key publicly or resell it.',
  },
  {
    q: 'What is the refund policy?',
    a: 'Fourteen days, no interrogation. Email support with your receipt and we will refund you through Gumroad. If the tools did not do what you needed, we would rather have the feedback than your money.',
  },
  {
    q: 'Do I need a subscription to keep using files I already processed?',
    a: 'No. Processed files are ordinary downloads on your disk. Nothing in Sheaf expires, locks, or phones home later. If you stop paying, you simply return to the free daily limit.',
  },
];

export default function PricingPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: PLAN_FAQ.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: { '@type': 'Answer', text: faq.a },
    })),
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
          No lock-in, no surprise renewal
        </Badge>
        <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-tight text-ink sm:text-6xl">
          A price that fits a small tool.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-ink-muted">
          Three tasks a day are free, forever. Pro removes the limit for ${PRICING.monthly} a month or $
          {PRICING.lifetime} once. Same local processing, same no-upload promise, no watermark on anything
          you make.
        </p>
      </div>

      <div className="mx-auto mt-12 grid max-w-5xl gap-4 lg:grid-cols-3">
        {/* Free */}
        <div className="flex flex-col rounded-3xl border border-line bg-white p-6 shadow-card sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Free</p>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-5xl tracking-tight text-ink">$0</span>
            <span className="text-sm text-ink-muted">forever</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            For the occasional merge, split, or page-number rescue.
          </p>
          <ul className="mt-6 flex-1 space-y-3 text-sm text-ink-soft">
            {[
              `${FREE_DAILY_TASKS} tasks every day`,
              'Every tool, no watermark',
              'No account or email',
              'Files stay on your device',
              'Resets at local midnight',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <Button href="/tools" variant="outline" size="lg" className="mt-7 w-full">
            Start free
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Lifetime — featured */}
        <div className="relative flex flex-col rounded-3xl border border-mint-500 bg-ink p-6 text-cream shadow-lift sm:p-7">
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-mint-700 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white shadow-sm">
            Best value · launch price
          </span>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mint-300">Lifetime</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-5xl tracking-tight text-cream">${PRICING.lifetime}</span>
            <span className="text-sm text-cream/50 line-through">${PRICING.lifetimeCompareAt}</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-cream/60">
            One payment. No renewal, no card on file, no yearly reminder.
          </p>
          <ul className="mt-6 flex-1 space-y-3 text-sm text-cream/85">
            {[
              'Unlimited tasks, every day',
              'Every current and future tool',
              'Use it on the devices you work on',
              '14-day refund, no interrogation',
              'Priority email support',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-300" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-7">
            <CheckoutLink plan="lifetime" href={CHECKOUT.lifetime} variant="secondary" className="w-full">
              Buy lifetime — ${PRICING.lifetime}
            </CheckoutLink>
          </div>
          <p className="mt-3 text-center text-[11px] text-cream/60">
            Secure checkout by Gumroad · license key by email
          </p>
        </div>

        {/* Monthly */}
        <div className="flex flex-col rounded-3xl border border-line bg-white p-6 shadow-card sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Monthly</p>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-5xl tracking-tight text-ink">${PRICING.monthly}</span>
            <span className="text-sm text-ink-muted">/ month</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            If you would rather not commit. Cancel from your Gumroad receipt.
          </p>
          <ul className="mt-6 flex-1 space-y-3 text-sm text-ink-soft">
            {[
              'Unlimited tasks while active',
              'Every tool, no watermark',
              'Cancel anytime in Gumroad',
              'Same local processing',
              '14-day refund on your first payment',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-7">
            <CheckoutLink plan="monthly" href={CHECKOUT.monthly} variant="outline" className="w-full">
              Subscribe monthly
            </CheckoutLink>
          </div>
          <p className="mt-3 text-center text-[11px] text-ink-muted">
            Billed by Gumroad · cancel from your receipt
          </p>
        </div>
      </div>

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
            <Link href="/activate" className="text-mint-700 underline underline-offset-4">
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

      {/* What Pro does not change */}
      <section className="mx-auto mt-20 max-w-5xl">
        <div className="grid gap-6 rounded-3xl border border-line bg-cream p-7 sm:p-9 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <h2 className="font-display text-3xl tracking-tight text-ink">
              What Pro does not change
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              Privacy is not an upsell. Free and Pro both run entirely in the browser, both avoid
              accounts, and both avoid document uploads. Pro buys capacity and supports maintenance — not
              permission to handle your files.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              'Same no-upload processing',
              'Same toolset on day one',
              'No ads on either plan',
              'No selling analytics data',
              'No document retention',
              'No hidden export fees',
            ].map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 rounded-xl border border-line bg-white px-3.5 py-3 text-[13px] text-ink-soft"
              >
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto mt-20 max-w-3xl">
        <h2 className="text-center font-display text-4xl tracking-tight text-ink">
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
      </section>
    </div>
  );
}
