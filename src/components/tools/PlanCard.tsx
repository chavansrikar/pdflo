'use client';

import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useLicense } from '@/components/LicenseProvider';
import { pluralize } from '@/lib/format';

export function PlanCard() {
  const { pro, unlimited, creditsRemaining, creditsTotal, remaining, ready, planName } = useLicense();

  return (
    <div className="rounded-2xl border border-line bg-cream p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        {pro ? planName : 'Free plan'}
      </p>
      {!ready ? (
        <div className="mt-2 h-7 w-32 animate-pulse rounded-md bg-line/60" aria-hidden="true" />
      ) : (
        <p className="mt-1.5 font-display text-xl leading-tight text-ink">
          {!pro
            ? `${remaining} ${pluralize(remaining, 'task')} left today`
            : unlimited
              ? 'Unlimited tasks.'
              : `${creditsRemaining} ${pluralize(creditsRemaining, 'task')} left`}
        </p>
      )}
      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
        {pro
          ? unlimited
            ? 'Pass active. Ads are off, and every tool is open.'
            : `${creditsRemaining} of ${creditsTotal} pass tasks remaining. They do not expire.`
          : 'Resets at midnight. Small ads keep the free tools alive.'}
      </p>
      {!pro && ready ? (
        <Link
          href="/pricing"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-mint-700 underline-offset-4 hover:underline"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          See one-time passes
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      ) : null}
      {pro && !unlimited ? (
        <Link
          href="/pricing"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-mint-700 underline-offset-4 hover:underline"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Top up tasks
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
