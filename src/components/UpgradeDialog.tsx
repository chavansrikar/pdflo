'use client';

import Link from 'next/link';
import { ArrowRight, Check, KeyRound } from 'lucide-react';
import { Modal } from './Modal';
import { useLicense } from './LicenseProvider';
import { Button } from './ui';
import { PRICING } from '@/lib/pricing';

export function UpgradeDialog() {
  const { upgradeOpen, closeUpgrade } = useLicense();

  return (
    <Modal
      open={upgradeOpen}
      onClose={closeUpgrade}
      title="Stop counting tasks."
      labelledBy="upgrade-title"
    >
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
        You have used today’s free tasks. Sheaf Pro removes the daily limit, keeps the same
        no-upload processing, and supports the work behind these tools.
      </p>

      <ul className="mt-5 space-y-2.5 text-sm text-ink-soft">
        {[
          'No daily task limit',
          'Every current and future tool',
          'Priority email support',
          'One license for the devices you use',
        ].map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-mint-600" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-2xl border border-line bg-white p-4">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-sm font-medium text-ink">Lifetime license</span>
          <span className="font-display text-2xl text-ink">
            ${PRICING.lifetime}
            <span className="ml-2 font-sans text-xs font-normal text-ink-muted line-through">
              ${PRICING.lifetimeCompareAt}
            </span>
          </span>
        </div>
        <p className="mt-1 text-xs text-ink-muted">One payment. No subscription. 14-day refund.</p>
      </div>

      <div className="mt-6 flex flex-col gap-2.5">
        <Button href="/pricing" variant="secondary" size="lg" onClick={closeUpgrade}>
          See plans
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button href="/activate" variant="outline" onClick={closeUpgrade}>
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          I already have a key
        </Button>
        <button
          type="button"
          onClick={closeUpgrade}
          className="mt-1 self-center rounded-lg px-3 py-1.5 text-xs text-ink-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
        >
          Not now — I’ll come back later
        </button>
      </div>

      <p className="mt-4 text-center text-[11px] text-ink-muted">
        Free tasks reset at midnight, in your local time.
      </p>
      <p className="sr-only">
        <Link href="/pricing">Compare Sheaf plans</Link>
      </p>
    </Modal>
  );
}
