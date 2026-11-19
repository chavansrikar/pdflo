export const FREE_DAILY_TASKS = 3;

export const PRICING = {
  monthly: 8,
  lifetime: 29,
  lifetimeCompareAt: 59,
} as const;

/**
 * Checkout URLs are public on purpose: they only ever point at the payment
 * processor's hosted checkout. Use Gumroad (free to start) or Stripe Payment
 * Links. If a link is missing, checkout CTAs fall back to email so the site
 * never shows a dead button.
 */
export const CHECKOUT = {
  monthly: process.env.NEXT_PUBLIC_CHECKOUT_MONTHLY_URL || '',
  lifetime: process.env.NEXT_PUBLIC_CHECKOUT_LIFETIME_URL || '',
} as const;

export type PaidPlan = 'monthly' | 'lifetime';

export function hasCheckout(): boolean {
  return Boolean(CHECKOUT.monthly || CHECKOUT.lifetime);
}
