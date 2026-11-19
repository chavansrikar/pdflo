'use client';

import type { ReactNode } from 'react';
import { Button, type ButtonVariant } from './ui';
import { track } from '@/lib/analytics';
import { site } from '@/lib/site';

/**
 * Sends buyers to the hosted Gumroad checkout. When the environment has no
 * checkout URL yet, it falls back to a pre-filled email so the site never
 * presents a dead button.
 */
export function CheckoutLink({
  plan,
  href,
  children,
  variant = 'primary',
  className,
}: {
  plan: 'monthly' | 'lifetime';
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
}) {
  const fallback = `mailto:${site.contactEmail}?subject=${encodeURIComponent(
    `Sheaf Pro — ${plan} plan`,
  )}&body=${encodeURIComponent(
    `Hi Sheaf,\n\nI would like to buy the ${plan} plan. Please send me a checkout link.\n\nThanks!`,
  )}`;

  const target = href || fallback;
  const external = Boolean(href);

  return (
    <Button
      href={target}
      variant={variant}
      size="lg"
      className={className}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      onClick={() => track('checkout_click', { plan, fallback: !external })}
    >
      {children}
    </Button>
  );
}
