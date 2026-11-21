'use client';

import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { CheckoutLink } from '@/components/CheckoutLink';
import { Button } from '@/components/ui';
import { CHECKOUT, formatINR, FREE_DAILY_TASKS, PRICING, PRICING_INR } from '@/lib/pricing';

const FREE_FEATURES = [
  `${FREE_DAILY_TASKS} tasks every day`,
  'Every tool, no watermark',
  'No account or email',
  'Files stay on your device',
  'Supported by small ads',
];

const PRO_MONTHLY_FEATURES = [
  'Unlimited tasks',
  'No ads anywhere',
  'Every tool, including new ones',
  'Cancel anytime',
  'Works on every device you activate',
];

const PRO_YEARLY_FEATURES = [
  'Unlimited tasks',
  'No ads anywhere',
  'Every tool, including new ones',
  'Six months free vs monthly',
  'Priority email support',
  'Cancel anytime',
];

const DAY_FEATURES = [
  'Unlimited tasks for 24 hours',
  'No ads',
  'Every tool',
  'One payment, no renewal',
  'Great for a single urgent job',
];

const BATCH_FEATURES = [
  `${PRICING.batchTasks} tasks, no expiry`,
  'No ads',
  'Every tool',
  'About 6¢ per task',
  'Use them whenever you need',
];

const STUDIO_FEATURES = [
  `${PRICING.studioTasks.toLocaleString()} tasks, no expiry`,
  'No ads',
  'Every tool',
  'About 2.4¢ per task',
  'Priority email support',
];

function FeatureList({ items, dark = false }: { items: string[]; dark?: boolean }) {
  return (
    <ul className={`mt-5 flex-1 space-y-2.5 text-xs ${dark ? 'text-cream/85' : 'text-ink-soft'}`}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2">
          <Check
            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${dark ? 'text-mint-300' : 'text-mint-600'}`}
            aria-hidden="true"
          />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function PricingPlans() {
  return (
    <div className="mx-auto mt-10 grid max-w-6xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {/* Free */}
      <div className="flex flex-col rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Free</p>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-ink">$0</span>
          <span className="text-sm text-ink-muted">forever</span>
        </div>
        <p className="mt-1 text-xs font-semibold text-mint-700">
          {formatINR(PRICING_INR.free)} · free forever, for everyone
        </p>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          For the occasional merge, split, compress, or page-number rescue.
        </p>
        <FeatureList items={FREE_FEATURES} />
        <Button href="/tools" variant="outline" size="lg" className="mt-6 w-full">
          Start free
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Pro Monthly */}
      <div className="flex flex-col rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Pro Monthly</p>
          <span className="rounded-full bg-mint-50 px-2 py-0.5 text-[9px] font-medium text-mint-700">
            Flexible
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-ink">${PRICING.proMonthly}</span>
          <span className="text-sm text-ink-muted">/ month</span>
        </div>
        <p className="mt-1 text-[11px] text-ink-muted">
          {formatINR(PRICING_INR.proMonthly)} / month · India price
        </p>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          For a busy month with no long commitment. Cancel whenever you like.
        </p>
        <FeatureList items={PRO_MONTHLY_FEATURES} />
        <div className="mt-6">
          <CheckoutLink plan="monthly" href={CHECKOUT.monthly} variant="outline" className="w-full">
            Go Pro — ${PRICING.proMonthly}/mo
          </CheckoutLink>
        </div>
        <p className="mt-2 text-center text-[10px] text-ink-muted">Billed monthly through Gumroad</p>
      </div>

      {/* Pro Yearly — featured */}
      <div className="relative flex flex-col rounded-3xl border border-mint-500 bg-ink p-5 text-cream shadow-lift sm:p-6">
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-mint-700 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-white shadow-sm">
          Best for regular use
        </span>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mint-300">Pro Yearly</p>
          <Sparkles className="h-4 w-4 text-mint-300" aria-hidden="true" />
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-cream">${PRICING.proYearly}</span>
          <span className="text-sm text-cream/60">/ year</span>
        </div>
        <p className="mt-1 text-[11px] text-mint-300">
          {formatINR(PRICING_INR.proYearly)} / year · India price (~{formatINR(PRICING_INR.proYearlyMonthly)}/mo)
        </p>
        <p className="mt-2 text-xs leading-relaxed text-cream/60">
          ${PRICING.proYearlyMonthly}/month effective. The iLovePDF-style plan, without the iLovePDF price.
        </p>
        <FeatureList items={PRO_YEARLY_FEATURES} dark />
        <div className="mt-6">
          <CheckoutLink plan="annual" href={CHECKOUT.annual} variant="secondary" className="w-full">
            Go Pro — ${PRICING.proYearly}/yr
          </CheckoutLink>
        </div>
        <p className="mt-2 text-center text-[10px] text-cream/60">
          Billed yearly · {PRICING.refundDays}-day refund
        </p>
      </div>

      {/* Day Pass */}
      <div className="flex flex-col rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Day Pass</p>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-ink">${PRICING.day}</span>
          <span className="text-sm text-ink-muted">/ 24h</span>
        </div>
        <p className="mt-1 text-[11px] text-ink-muted">
          {formatINR(PRICING_INR.day)} · India price
        </p>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          One urgent job, no subscription, no reminder email next month.
        </p>
        <FeatureList items={DAY_FEATURES} />
        <div className="mt-6">
          <CheckoutLink plan="day" href={CHECKOUT.day} variant="outline" className="w-full">
            Get a Day Pass — ${PRICING.day}
          </CheckoutLink>
        </div>
        <p className="mt-2 text-center text-[10px] text-ink-muted">Valid 24h from purchase</p>
      </div>

      {/* Batch Pack */}
      <div className="flex flex-col rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Batch Pack</p>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-medium text-amber-700">
            No subscription
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-ink">${PRICING.batch}</span>
          <span className="text-sm text-ink-muted">once</span>
        </div>
        <p className="mt-1 text-[11px] text-ink-muted">
          {formatINR(PRICING_INR.batch)} · India price
        </p>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {PRICING.batchTasks} tasks that never expire. For the month you actually have PDF work.
        </p>
        <FeatureList items={BATCH_FEATURES} />
        <div className="mt-6">
          <CheckoutLink plan="batch" href={CHECKOUT.batch} variant="outline" className="w-full">
            Get {PRICING.batchTasks} tasks — ${PRICING.batch}
          </CheckoutLink>
        </div>
        <p className="mt-2 text-center text-[10px] text-ink-muted">
          One-time payment · {PRICING.refundDays}-day refund
        </p>
      </div>

      {/* Studio Pack */}
      <div className="flex flex-col rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Studio Pack</p>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-medium text-amber-700">
            Bulk
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-ink">${PRICING.studio}</span>
          <span className="text-sm text-ink-muted">once</span>
        </div>
        <p className="mt-1 text-[11px] text-ink-muted">
          {formatINR(PRICING_INR.studio)} · India price
        </p>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {PRICING.studioTasks.toLocaleString()} tasks for freelancers, offices, and batch weeks.
        </p>
        <FeatureList items={STUDIO_FEATURES} />
        <div className="mt-6">
          <CheckoutLink plan="studio" href={CHECKOUT.studio} variant="outline" className="w-full">
            Get {PRICING.studioTasks.toLocaleString()} tasks — ${PRICING.studio}
          </CheckoutLink>
        </div>
        <p className="mt-2 text-center text-[10px] text-ink-muted">
          One-time payment · {PRICING.refundDays}-day refund
        </p>
      </div>
    </div>
  );
}
