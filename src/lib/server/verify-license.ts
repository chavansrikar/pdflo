export type LicenseVerification = {
  valid: boolean;
  status: number;
  email?: string;
  message: string;
};

type GumroadPurchase = {
  email?: string;
  refunded?: boolean;
  chargebacked?: boolean;
  subscription_cancelled_at?: string | null;
  product_name?: string;
};

type GumroadResponse = {
  success?: boolean;
  message?: string;
  purchase?: GumroadPurchase;
};

type ProductAttempt =
  | { kind: 'valid'; email?: string }
  | { kind: 'inactive' }
  | { kind: 'invalid' }
  | { kind: 'error' };

const GUMROAD_ENDPOINT = 'https://api.gumroad.com/v2/licenses/verify';

/**
 * Verifies a Gumroad license key. Gumroad is free to start and generates
 * license keys automatically when enabled on a product.
 *
 * A monthly membership and a lifetime product are normally two separate
 * Gumroad products, each with its own product ID. Set GUMROAD_PRODUCT_IDS to a
 * comma-separated list so a key from either product can unlock Pro.
 *
 * The local demo key is intentionally accepted only outside production.
 */
export async function verifyLicenseKey(rawKey: string): Promise<LicenseVerification> {
  const key = rawKey.trim();
  const productIds = (process.env.GUMROAD_PRODUCT_IDS || process.env.GUMROAD_PRODUCT_ID || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const demoKey = process.env.DEMO_LICENSE_KEY || 'SHEAF-PRO-DEMO';

  if (process.env.NODE_ENV !== 'production' && key === demoKey) {
    return {
      valid: true,
      status: 200,
      message: 'Demo license activated. All Pro features are unlocked on this device.',
    };
  }

  if (!productIds.length) {
    return {
      valid: false,
      status: 503,
      message:
        'License activation is not open yet. If you just purchased, contact support and we will sort it out.',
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

  for (const productId of productIds) {
    const attempt = await verifyWithProduct(productId, key);

    if (attempt.kind === 'valid') {
      return {
        valid: true,
        status: 200,
        email: attempt.email,
        message: 'Pro unlocked. Thank you for supporting private software.',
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
      message: 'This license is no longer active. If you think that is a mistake, contact support.',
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
    message: 'The license server is unavailable right now. Try again in a moment.',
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
    return { kind: 'valid', email: purchase.email };
  }

  if (response.status === 404 || response.status === 422 || data.success === false) {
    return { kind: 'invalid' };
  }

  return { kind: 'error' };
}
