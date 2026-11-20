'use client';

import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { CheckoutLink } from '@/components/CheckoutLink';
import { Button } from '@/components/ui';
import { CHECKOUT, FREE_DAILY_TASKS, PRICING } from '@/lib/pricing';

const FREE_FEATURES = [
  `${FREE_DAILY_TASKS} tasks every day`,
  'Every tool, no watermark',
  'No account or email',
  'Files stay on your device',
  'Supported by small ads',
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

export function PricingPlans() {
  return (
    <div className="mx-auto mt-10 grid max-w-6xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {/* Free */}
      <div className="flex flex-col rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Free</p>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-ink">$0</span>
          <span className="text-sm text-ink-muted">forever</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          For the occasional merge, split, or page-number rescue.
        </p>
        <ul className="mt-5 flex-1 space-y-2.5 text-xs text-ink-soft">
          {FREE_FEATURES.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
        <Button href="/tools" variant="outline" size="lg" className="mt-6 w-full">
          Start free
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Day Pass */}
      <div className="flex flex-col rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">Day Pass</p>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-ink">${PRICING.day}</span>
          <span className="text-sm text-ink-muted">/ 24h</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          One urgent job, no subscription, no reminder email next month.
        </p>
        <ul className="mt-5 flex-1 space-y-2.5 text-xs text-ink-soft">
          {DAY_FEATURES.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <CheckoutLink plan="day" href={CHECKOUT.day} variant="outline" className="w-full">
            Get a Day Pass — ${PRICING.day}
          </CheckoutLink>
        </div>
        <p className="mt-2 text-center text-[10px] text-ink-muted">Valid 24h from purchase</p>
      </div>

      {/* Batch Pack — featured */}
      <div className="relative flex flex-col rounded-3xl border border-mint-500 bg-ink p-5 text-cream shadow-lift sm:p-6">
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-mint-700 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-white shadow-sm">
          Best for regular jobs
        </span>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-mint-300">Batch Pack</p>
          <Sparkles className="h-4 w-4 text-mint-300" aria-hidden="true" />
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-display text-4xl tracking-tight text-cream">${PRICING.batch}</span>
          <span className="text-sm text-cream/60">once</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-cream/60">
          {PRICING.batchTasks} tasks that never expire. For the month you actually have PDF work.
        </p>
        <ul className="mt-5 flex-1 space-y-2.5 text-xs text-cream/85">
          {BATCH_FEATURES.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-300" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <CheckoutLink plan="batch" href={CHECKOUT.batch} variant="secondary" className="w-full">
            Get {PRICING.batchTasks} tasks — ${PRICING.batch}
          </CheckoutLink>
        </div>
        <p className="mt-2 text-center text-[10px] text-cream/60">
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
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {PRICING.studioTasks.toLocaleString()} tasks for freelancers, offices, and batch weeks.
        </p>
        <ul className="mt-5 flex-1 space-y-2.5 text-xs text-ink-soft">
          {STUDIO_FEATURES.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-600" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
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
