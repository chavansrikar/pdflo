'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { ArrowRight, Megaphone, Ticket } from 'lucide-react';
import { useLicense } from './LicenseProvider';
import { PRICING } from '@/lib/pricing';
import { cx } from '@/lib/format';

type AdSlotProps = {
  /** AdSense ad unit slot ID. */
  slot?: string;
  className?: string;
  /** Hide the house ad when there is no ad network configured. */
  houseAd?: boolean;
};

/**
 * A deliberately quiet ad slot. It only loads AdSense when
 * NEXT_PUBLIC_ADSENSE_CLIENT is configured, never appears for pass holders,
 * and is never placed inside the tool workspace where files are processed.
 */
export function AdSlot({ slot, className, houseAd = true }: AdSlotProps) {
  const { pro, ready } = useLicense();
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();
  const adSlot = slot || process.env.NEXT_PUBLIC_ADSENSE_SLOT?.trim();

  useEffect(() => {
    if (!client || !adSlot || pro || !ready) return;
    try {
      const target = window as unknown as { adsbygoogle?: unknown[] };
      target.adsbygoogle = target.adsbygoogle || [];
      target.adsbygoogle.push({});
    } catch {
      // Ad blockers and strict privacy modes can make this fail. Never break
      // the tool for an ad.
    }
  }, [adSlot, client, pro, ready]);

  if (!ready || pro) return null;

  if (client && adSlot) {
    return (
      <aside className={cx('overflow-hidden rounded-2xl border border-line bg-white p-2', className)}>
        <p className="px-2 pb-1 pt-0.5 text-[9px] font-medium uppercase tracking-[0.16em] text-ink-muted">
          Advertisement
        </p>
        <Script
          async
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
        <ins
          className="adsbygoogle block"
          style={{ display: 'block' }}
          data-ad-client={client}
          data-ad-slot={adSlot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </aside>
    );
  }

  if (!houseAd) return null;

  return (
    <aside
      className={cx(
        'flex flex-col gap-3 rounded-2xl border border-line bg-cream/80 p-4 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
      aria-label="Sponsored message"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink text-cream">
          <Ticket className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            <Megaphone className="h-3 w-3" aria-hidden="true" />
            House message
          </p>
          <p className="mt-1 text-sm font-medium text-ink">
            Tired of the daily limit? {PRICING.batchTasks} tasks for ${PRICING.batch}, once.
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">
            Or go Pro from ${PRICING.proYearlyMonthly}/mo. Tasks do not expire. Ads disappear on any paid plan.
          </p>
        </div>
      </div>
      <Link
        href="/pricing"
        className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-mint-300 hover:text-mint-700"
      >
        See plans
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </aside>
  );
}
