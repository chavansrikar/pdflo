export const FREE_DAILY_TASKS = 10;

/**
 * iLovePDF-style monetization with a lower-pressure option:
 * - ads on the free tier,
 * - optional Pro monthly/yearly subscriptions for people who use PDF tools often,
 * - one-time Day/Batch/Studio passes for people who hate subscriptions.
 *
 * The free plan stays genuinely useful. Paid plans buy capacity and remove
 * ads; they never buy access to your own files.
 */
export const PRICING = {
  day: 2,
  batch: 6,
  batchTasks: 100,
  studio: 24,
  studioTasks: 1000,
  refundDays: 14,
  proMonthly: 6,
  proYearly: 36,
  /** Effective monthly price when Pro Yearly is paid up front. */
  proYearlyMonthly: 3,
  lifetime: 59,
  lifetimeCompareAt: 99,
} as const;

/**
 * Checkout URLs are public on purpose: they only ever point at the payment
 * processor's hosted checkout. Use Gumroad (free to start) or Stripe Payment
 * Links. If a link is missing, checkout CTAs fall back to email so the site
 * never shows a dead button.
 */
export const CHECKOUT = {
  day: process.env.NEXT_PUBLIC_CHECKOUT_DAY_URL || '',
  batch: process.env.NEXT_PUBLIC_CHECKOUT_BATCH_URL || '',
  studio: process.env.NEXT_PUBLIC_CHECKOUT_STUDIO_URL || '',
  /** Pro subscription links. The env names are kept for backwards compatibility. */
  monthly: process.env.NEXT_PUBLIC_CHECKOUT_MONTHLY_URL || '',
  annual: process.env.NEXT_PUBLIC_CHECKOUT_ANNUAL_URL || '',
  lifetime: process.env.NEXT_PUBLIC_CHECKOUT_LIFETIME_URL || '',
} as const;

export type PaidPlan = 'day' | 'batch' | 'studio' | 'monthly' | 'annual' | 'lifetime';

export function hasCheckout(): boolean {
  return Boolean(
    CHECKOUT.monthly || CHECKOUT.annual || CHECKOUT.day || CHECKOUT.batch || CHECKOUT.studio,
  );
}
