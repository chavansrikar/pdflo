import { sign } from 'node:crypto';

export type LicensePlan =
  | 'day'
  | 'batch'
  | 'studio'
  | 'monthly'
  | 'annual'
  | 'lifetime'
  | 'pro';

export type LicenseKind = 'unlimited' | 'credits';

export type LicenseTokenPayload = {
  v: 1;
  iss: 'sheaf';
  sub: 'pass';
  plan: LicensePlan;
  kind: LicenseKind;
  credits?: number;
  did: string;
  email?: string;
  iat: number;
  exp: number;
};

const DEFAULT_TTL_DAYS = 45;
const PACK_TTL_DAYS = 365;

export function tokenTtlDays(): number {
  const raw = Number(process.env.LICENSE_TOKEN_DAYS ?? DEFAULT_TTL_DAYS);
  return Number.isFinite(raw) && raw >= 1 && raw <= 365 ? Math.floor(raw) : DEFAULT_TTL_DAYS;
}

export function signingConfigured(): boolean {
  return Boolean(process.env.LICENSE_SIGNING_PRIVATE_KEY?.trim());
}

/**
 * Issues a compact, signed activation token. The client verifies it with the
 * matching public key and checks that it is bound to its own device ID. This
 * gives paid users a no-login, no-account proof of purchase that cannot be
 * forged by editing localStorage (unlike the old raw-key storage).
 *
 * The payload is base64url JSON; the signature is ECDSA P-256 / SHA-256 in
 * IEEE P1363 format, which Web Crypto verifies natively.
 */
export function issueLicenseToken({
  plan,
  kind,
  credits,
  deviceId,
  email,
  expiresAt,
}: {
  plan: LicensePlan;
  kind: LicenseKind;
  credits?: number;
  deviceId: string;
  email?: string;
  expiresAt?: string;
}): { token: string; issuedAt: string; expiresAt: string } | null {
  const privateKey = process.env.LICENSE_SIGNING_PRIVATE_KEY?.trim();
  if (!privateKey) return null;

  const now = Date.now();
  const defaultExpiry =
    plan === 'batch' || plan === 'studio'
      ? now + PACK_TTL_DAYS * 24 * 60 * 60 * 1000
      : now + tokenTtlDays() * 24 * 60 * 60 * 1000;
  const requestedExpiry = expiresAt ? Date.parse(expiresAt) : NaN;
  const expiresAtMs = Number.isFinite(requestedExpiry) ? requestedExpiry : defaultExpiry;

  if (expiresAtMs <= now) return null;

  const payload: LicenseTokenPayload = {
    v: 1,
    iss: 'sheaf',
    sub: 'pass',
    plan,
    kind,
    ...(kind === 'credits' && typeof credits === 'number' ? { credits } : {}),
    did: deviceId,
    ...(email ? { email } : {}),
    iat: Math.floor(now / 1000),
    exp: Math.floor(expiresAtMs / 1000),
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');

  let signature: Buffer;
  try {
    signature = sign('sha256', Buffer.from(encoded, 'utf8'), {
      key: Buffer.from(privateKey, 'base64'),
      dsaEncoding: 'ieee-p1363',
    });
  } catch {
    // A misconfigured key should disable signed activation, not break the
    // whole activation endpoint. The caller falls back to legacy activation.
    return null;
  }

  return {
    token: `${encoded}.${signature.toString('base64url')}`,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}
