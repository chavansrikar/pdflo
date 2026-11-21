import type { LicenseKind, LicensePlan } from './license-token';

export type LicenseVerification = {
  valid: boolean;
  status: number;
  email?: string;
  plan?: LicensePlan;
  kind?: LicenseKind;
  credits?: number;
  expiresAt?: string;
  message: string;
};

type GumroadPurchase = {
  email?: string;
  refunded?: boolean;
  chargebacked?: boolean;
  subscription_cancelled_at?: string | null;
  product_name?: string;
  sale_timestamp?: string;
  created_at?: string;
  sale_id?: string;
  order_number?: number;
};

type GumroadResponse = {
  success?: boolean;
  message?: string;
  purchase?: GumroadPurchase;
};

type ProductAttempt =
  | { kind: 'valid'; email?: string; saleTimestamp?: string; saleId?: string }
  | { kind: 'inactive' }
  | { kind: 'invalid' }
  | { kind: 'error' };

type ProductTarget = {
  id: string;
  plan: LicensePlan;
  access: LicenseKind;
  credits?: number;
  dayPass?: boolean;
};

const GUMROAD_ENDPOINT = 'https://api.gumroad.com/v2/licenses/verify';
const DAY_MS = 24 * 60 * 60 * 1000;

function splitIds(value: string | undefined): string[] {
  return (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Product IDs are grouped by plan so the signed token can carry the right
 * access: Pro monthly/yearly, a 24-hour day pass, a 100-task batch pack, or a
 * 1,000-task studio pack. Lifetime product IDs still work for old buyers.
 */
function productTargets(): ProductTarget[] {
  const targets: ProductTarget[] = [];
  const seen = new Set<string>();

  const add = (ids: string[], target: Omit<ProductTarget, 'id'>) => {
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      targets.push({ id, ...target });
    }
  };

  add(splitIds(process.env.GUMROAD_DAY_PRODUCT_IDS), {
    plan: 'day',
    access: 'unlimited',
    dayPass: true,
  });
  add(splitIds(process.env.GUMROAD_BATCH_PRODUCT_IDS), {
    plan: 'batch',
    access: 'credits',
    credits: 100,
  });
  add(splitIds(process.env.GUMROAD_STUDIO_PRODUCT_IDS), {
    plan: 'studio',
    access: 'credits',
    credits: 1000,
  });

  // Pro subscriptions and the legacy lifetime plan both grant unlimited access.
  add(splitIds(process.env.GUMROAD_MONTHLY_PRODUCT_IDS), {
    plan: 'monthly',
    access: 'unlimited',
  });
  add(splitIds(process.env.GUMROAD_ANNUAL_PRODUCT_IDS), {
    plan: 'annual',
    access: 'unlimited',
  });
  add(splitIds(process.env.GUMROAD_LIFETIME_PRODUCT_IDS), {
    plan: 'lifetime',
    access: 'unlimited',
  });
  add(splitIds(process.env.GUMROAD_PRODUCT_IDS || process.env.GUMROAD_PRODUCT_ID), {
    plan: 'pro',
    access: 'unlimited',
  });

  return targets;
}

/**
 * Verifies a Gumroad license key. Gumroad is free to start and generates
 * license keys automatically when enabled on a product.
 *
 * The local demo key is intentionally accepted only outside production.
 */
export async function verifyLicenseKey(rawKey: string): Promise<LicenseVerification> {
  const key = rawKey.trim();
  const targets = productTargets();
  const demoKey = process.env.DEMO_LICENSE_KEY || 'SHEAF-PRO-DEMO';

  if (process.env.NODE_ENV !== 'production' && key === demoKey) {
    return {
      valid: true,
      status: 200,
      plan: 'studio',
      kind: 'credits',
      credits: 1000,
      message: 'Demo pass activated. 1,000 tasks are available on this device.',
    };
  }

  if (!targets.length) {
    return {
      valid: false,
      status: 503,
      message:
        'Plan activation is not open yet. If you just purchased, contact support and we will sort it out.',
    };
  }

  if (!/^[A-Za-z0-9._-]{6,256}$/.test(key)) {
    return {
      valid: false,
      status: 200,
      message: 'That does not look like a license key. Copy the key from your receipt and try again.',
    };
  }

  let sawInactive = false;
  let sawInvalid = false;
  let sawError = false;

  for (const target of targets) {
    const attempt = await verifyWithProduct(target.id, key);

    if (attempt.kind === 'valid') {
      if (target.dayPass) {
        const started = Date.parse(attempt.saleTimestamp ?? '');
        const expiry = (Number.isFinite(started) ? started : Date.now()) + DAY_MS;
        if (expiry <= Date.now()) {
          return {
            valid: false,
            status: 200,
            message:
              'This Day Pass has already expired. Day Passes are valid for 24 hours from purchase; choose a Batch Pack for tasks that do not expire.',
          };
        }
        return {
          valid: true,
          status: 200,
          email: attempt.email,
          plan: target.plan,
          kind: 'unlimited',
          expiresAt: new Date(expiry).toISOString(),
          message: 'Day Pass active. Unlimited tasks for the next 24 hours.',
        };
      }

      return {
        valid: true,
        status: 200,
        email: attempt.email,
        plan: target.plan,
        kind: target.access,
        ...(target.credits ? { credits: target.credits } : {}),
        message:
          target.access === 'credits'
            ? `${target.credits?.toLocaleString()} tasks unlocked. They do not expire.`
            : target.plan === 'monthly' || target.plan === 'annual'
              ? `${target.plan === 'monthly' ? 'Pro Monthly' : 'Pro Yearly'} active. Unlimited tasks and no ads.`
              : 'Plan unlocked. Thank you for supporting private software.',
      };
    }
    if (attempt.kind === 'inactive') sawInactive = true;
    if (attempt.kind === 'invalid') sawInvalid = true;
    if (attempt.kind === 'error') sawError = true;
  }

  if (sawInactive) {
    return {
      valid: false,
      status: 200,
      message: 'This plan is no longer active. If you think that is a mistake, contact support.',
    };
  }

  if (sawInvalid && !sawError) {
    return {
      valid: false,
      status: 200,
      message: 'That license key was not recognized. Check the key from your receipt and try again.',
    };
  }

  return {
    valid: false,
    status: 502,
    message: 'The activation server is unavailable right now. Try again in a moment.',
  };
}

async function verifyWithProduct(productId: string, key: string): Promise<ProductAttempt> {
  let response: Response;
  try {
    response = await fetch(GUMROAD_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        product_id: productId,
        license_key: key,
        increment_uses_count: 'false',
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { kind: 'error' };
  }

  let data: GumroadResponse = {};
  try {
    data = (await response.json()) as GumroadResponse;
  } catch {
    return { kind: 'error' };
  }

  if (data.success && data.purchase) {
    const purchase = data.purchase;
    if (purchase.refunded || purchase.chargebacked || purchase.subscription_cancelled_at) {
      return { kind: 'inactive' };
    }
    return {
      kind: 'valid',
      email: purchase.email,
      saleTimestamp: purchase.sale_timestamp ?? purchase.created_at,
      saleId: purchase.sale_id ?? (purchase.order_number ? String(purchase.order_number) : undefined),
    };
  }

  if (response.status === 404 || response.status === 422 || data.success === false) {
    return { kind: 'invalid' };
  }

  return { kind: 'error' };
}
