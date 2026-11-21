export type LicensePlan =
  | 'day'
  | 'batch'
  | 'studio'
  | 'monthly'
  | 'annual'
  | 'lifetime'
  | 'pro';

export type LicenseKind = 'unlimited' | 'credits';

export type StoredLicense = {
  key: string;
  email?: string;
  plan?: LicensePlan;
  kind?: LicenseKind;
  creditsTotal?: number;
  creditsUsed?: number;
  activatedAt: string;
  lastCheckedAt: string;
  /** Signed, device-bound activation token. Optional for older activations. */
  token?: string;
  /** ISO timestamp at which the signed token stops being valid. */
  tokenExpiresAt?: string;
  /** Device ID the token is bound to. */
  deviceId?: string;
};

export type ActivationStatus = 'valid' | 'invalid' | 'unconfigured' | 'error';

export type ActivationResponse = {
  status: ActivationStatus;
  email?: string;
  plan?: LicensePlan;
  kind?: LicenseKind;
  credits?: number;
  message: string;
  token?: string;
  issuedAt?: string;
  expiresAt?: string;
};

export type TokenPayload = {
  v: 1;
  iss: 'sheaf';
  sub: 'pass' | 'pro';
  plan: LicensePlan;
  kind: LicenseKind;
  credits?: number;
  did: string;
  email?: string;
  iat: number;
  exp: number;
};

export type TokenVerification =
  | { status: 'valid'; payload: TokenPayload }
  | { status: 'expired'; payload: TokenPayload }
  | { status: 'invalid'; reason: string }
  | { status: 'unconfigured' };

const STORAGE_KEY = 'sheaf.license.v1';
const DEVICE_KEY = 'sheaf.device.v1';
const DEVICE_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;

/** Offline tolerance after the signed token expires. Reconnecting refreshes it. */
export const OFFLINE_GRACE_DAYS = 14;
/** How often an online browser quietly re-checks the key with the server. */
export const REVALIDATE_DAYS = 7;

let memoryDeviceId: string | null = null;

/**
 * A random, local device identifier. It is not a fingerprint: no browser
 * details, no canvas tricks, no cross-site tracking. It exists only so an
 * activation token cannot be copied to another device.
 */
export function getDeviceId(): string {
  if (typeof window === 'undefined') return '';
  if (memoryDeviceId) return memoryDeviceId;

  try {
    const stored = window.localStorage.getItem(DEVICE_KEY);
    if (stored && DEVICE_PATTERN.test(stored)) {
      memoryDeviceId = stored;
      return stored;
    }
  } catch {
    // Storage can be blocked. Fall through to an in-memory ID.
  }

  const generated =
    typeof window.crypto?.randomUUID === 'function'
      ? window.crypto.randomUUID().replace(/-/g, '')
      : Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join('');

  memoryDeviceId = generated;
  try {
    window.localStorage.setItem(DEVICE_KEY, generated);
  } catch {
    // The in-memory ID still works for this tab.
  }
  return generated;
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = window.atob(padded);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

function isPlan(value: unknown): value is LicensePlan {
  return (
    value === 'day' ||
    value === 'batch' ||
    value === 'studio' ||
    value === 'monthly' ||
    value === 'annual' ||
    value === 'lifetime' ||
    value === 'pro'
  );
}

function isKind(value: unknown): value is LicenseKind {
  return value === 'unlimited' || value === 'credits';
}

/**
 * Verifies the ECDSA signature and device binding locally. The public key is
 * safe to ship. Without NEXT_PUBLIC_LICENSE_PUBLIC_KEY the result is
 * "unconfigured" so older deployments keep working.
 */
export async function verifyActivationToken(
  token: string,
  deviceId: string,
): Promise<TokenVerification> {
  if (typeof window === 'undefined') {
    return { status: 'invalid', reason: 'Tokens can only be checked in the browser.' };
  }

  const publicKeyBase64 = process.env.NEXT_PUBLIC_LICENSE_PUBLIC_KEY?.trim();
  if (!publicKeyBase64) return { status: 'unconfigured' };

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { status: 'invalid', reason: 'Malformed activation token.' };
  }

  let payload: TokenPayload;
  try {
    const decoded = base64UrlToBytes(parts[0]);
    if (!decoded) throw new Error('bad payload');
    payload = JSON.parse(new TextDecoder().decode(decoded)) as TokenPayload;
  } catch {
    return { status: 'invalid', reason: 'Unreadable activation token.' };
  }

  if (
    payload?.v !== 1 ||
    payload.iss !== 'sheaf' ||
    (payload.sub !== 'pass' && payload.sub !== 'pro') ||
    !isPlan(payload.plan) ||
    !isKind(payload.kind) ||
    typeof payload.did !== 'string' ||
    typeof payload.exp !== 'number' ||
    typeof payload.iat !== 'number'
  ) {
    return { status: 'invalid', reason: 'Unexpected activation token.' };
  }

  if (payload.did !== deviceId) {
    return { status: 'invalid', reason: 'This token belongs to another device.' };
  }

  const keyBytes = base64UrlToBytes(publicKeyBase64);
  const signature = base64UrlToBytes(parts[1]);
  if (!keyBytes || !signature) {
    return { status: 'invalid', reason: 'Malformed activation signature.' };
  }

  try {
    const key = await window.crypto.subtle.importKey(
      'spki',
      keyBytes,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const valid = await window.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      signature,
      new TextEncoder().encode(parts[0]),
    );
    if (!valid) return { status: 'invalid', reason: 'Activation signature did not match.' };
  } catch {
    return { status: 'invalid', reason: 'The activation signature could not be checked.' };
  }

  if (payload.exp * 1000 < Date.now()) {
    return { status: 'expired', payload };
  }

  return { status: 'valid', payload };
}

export function readStoredLicense(): StoredLicense | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLicense>;
    if (typeof parsed.key !== 'string' || parsed.key.length < 6) return null;
    if (typeof parsed.activatedAt !== 'string' || typeof parsed.lastCheckedAt !== 'string') return null;
    return {
      key: parsed.key,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      plan: isPlan(parsed.plan) ? parsed.plan : undefined,
      kind: isKind(parsed.kind) ? parsed.kind : undefined,
      creditsTotal:
        typeof parsed.creditsTotal === 'number' && Number.isFinite(parsed.creditsTotal)
          ? Math.max(0, Math.floor(parsed.creditsTotal))
          : undefined,
      creditsUsed:
        typeof parsed.creditsUsed === 'number' && Number.isFinite(parsed.creditsUsed)
          ? Math.max(0, Math.floor(parsed.creditsUsed))
          : undefined,
      activatedAt: parsed.activatedAt,
      lastCheckedAt: parsed.lastCheckedAt,
      token: typeof parsed.token === 'string' ? parsed.token : undefined,
      tokenExpiresAt: typeof parsed.tokenExpiresAt === 'string' ? parsed.tokenExpiresAt : undefined,
      deviceId: typeof parsed.deviceId === 'string' ? parsed.deviceId : undefined,
    };
  } catch {
    return null;
  }
}

export function saveStoredLicense(license: StoredLicense): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(license));
  } catch {
    // Private browsing can block storage. Activation still works for this tab.
  }
}

export function clearStoredLicense(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

/**
 * Verifies a key with our server, which talks to Gumroad. The server then
 * issues a signed, device-bound token. The license key is the only piece of
 * customer data involved; document contents never leave the browser.
 */
export async function requestActivation(key: string): Promise<ActivationResponse> {
  const trimmed = key.trim();
  if (trimmed.length < 6) {
    return { status: 'invalid', message: 'Enter the full license key from your receipt.' };
  }

  try {
    const response = await fetch('/api/license', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: trimmed, deviceId: getDeviceId() }),
      cache: 'no-store',
    });

    let data: {
      valid?: boolean;
      email?: string;
      plan?: LicensePlan;
      kind?: LicenseKind;
      credits?: number;
      message?: string;
      token?: string;
      issuedAt?: string;
      expiresAt?: string;
    } = {};
    try {
      data = (await response.json()) as typeof data;
    } catch {
      // Non-JSON error page.
    }

    if (response.ok) {
      if (data.valid) {
        return {
          status: 'valid',
          email: data.email,
          plan: isPlan(data.plan) ? data.plan : 'pro',
          kind: isKind(data.kind) ? data.kind : 'unlimited',
          credits: typeof data.credits === 'number' ? data.credits : undefined,
          message: data.message || 'Plan unlocked. Thank you for supporting PDFNest.',
          token: data.token,
          issuedAt: data.issuedAt,
          expiresAt: data.expiresAt,
        };
      }
      return {
        status: 'invalid',
        message: data.message || 'That key was not recognized. Check the key and try again.',
      };
    }

    if (response.status === 503) {
      return {
        status: 'unconfigured',
        message: data.message || 'Plan activation is not configured yet.',
      };
    }

    if (response.status === 429) {
      return {
        status: 'error',
        message: data.message || 'Too many attempts. Wait a few minutes and try again.',
      };
    }

    return {
      status: 'error',
      message: data.message || 'We could not reach the activation server. Check your connection and try again.',
    };
  } catch {
    return {
      status: 'error',
      message: 'We could not reach the activation server. Check your connection and try again.',
    };
  }
}

export function planLabel(plan: LicensePlan | undefined): string {
  switch (plan) {
    case 'day':
      return 'Day Pass';
    case 'batch':
      return 'Batch Pack';
    case 'studio':
      return 'Studio Pack';
    case 'monthly':
      return 'Pro Monthly';
    case 'annual':
      return 'Pro Yearly';
    case 'lifetime':
      return 'Lifetime Pro';
    case 'pro':
      return 'Pro';
    default:
      return 'Plan';
  }
}
