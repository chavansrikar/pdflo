export const FREE_DAILY_TASKS = 3;

/**
 * Starter-friendly monetization:
 * - ads on the free tier,
 * - one-time passes instead of a subscription,
 * - a bigger one-time pack for bulk work.
 *
 * No recurring billing, no “unlimited forever” promise. A pass is something a
 * normal person can buy for one urgent PDF job and understand immediately.
 */
export const PRICING = {
  day: 2,
  batch: 6,
  batchTasks: 100,
  studio: 24,
  studioTasks: 1000,
  refundDays: 14,
  /** Legacy plans kept for customers who bought before the pass model. */
  monthly: 6,
  annual: 36,
  annualMonthly: 3,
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
  /** Legacy links. */
  monthly: process.env.NEXT_PUBLIC_CHECKOUT_MONTHLY_URL || '',
  annual: process.env.NEXT_PUBLIC_CHECKOUT_ANNUAL_URL || '',
  lifetime: process.env.NEXT_PUBLIC_CHECKOUT_LIFETIME_URL || '',
} as const;

export type PaidPlan = 'day' | 'batch' | 'studio' | 'monthly' | 'annual' | 'lifetime';

export function hasCheckout(): boolean {
  return Boolean(CHECKOUT.day || CHECKOUT.batch || CHECKOUT.studio);
}
