import { NextResponse } from 'next/server';
import { issueLicenseToken } from '@/lib/server/license-token';
import { verifyLicenseKey } from '@/lib/server/verify-license';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 12;
const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;

type Bucket = { count: number; resetAt: number };

/**
 * Best-effort, in-memory rate limiting. Serverless instances do not share
 * memory, so this deters casual key guessing without pretending to be a
 * distributed limiter. Verification is cheap and read-only.
 */
const buckets = new Map<string, Bucket>();

function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

function takeAttempt(key: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }

  bucket.count += 1;
  if (bucket.count > MAX_ATTEMPTS) {
    return { allowed: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfter: 0 };
}

export async function POST(request: Request) {
  const length = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(length) && length > 4096) {
    return NextResponse.json({ valid: false, message: 'Request too large.' }, { status: 413 });
  }

  const attempt = takeAttempt(clientKey(request));
  if (!attempt.allowed) {
    return NextResponse.json(
      {
        valid: false,
        message: 'Too many activation attempts. Wait a few minutes and try again.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(attempt.retryAfter) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { valid: false, message: 'Send a JSON body with a license key.' },
      { status: 400 },
    );
  }

  const key =
    body && typeof body === 'object' && 'key' in body
      ? (body as { key?: unknown }).key
      : undefined;
  const deviceId =
    body && typeof body === 'object' && 'deviceId' in body
      ? (body as { deviceId?: unknown }).deviceId
      : undefined;

  if (typeof key !== 'string' || key.trim().length < 6 || key.length > 256) {
    return NextResponse.json(
      { valid: false, message: 'Enter the full license key from your receipt.' },
      { status: 200 },
    );
  }

  const result = await verifyLicenseKey(key);

  if (!result.valid) {
    return NextResponse.json(
      { valid: false, message: result.message },
      { status: result.status, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  // A signed token is optional so existing deployments keep working while
  // LICENSE_SIGNING_PRIVATE_KEY is unconfigured. Once configured, the client
  // requires a verified token for the persisted plan state.
  const signed =
    typeof deviceId === 'string' && DEVICE_ID_PATTERN.test(deviceId)
      ? issueLicenseToken({
          plan: result.plan ?? 'pro',
          kind: result.kind ?? 'unlimited',
          credits: result.credits,
          deviceId,
          email: result.email,
          expiresAt: result.expiresAt,
        })
      : null;

  return NextResponse.json(
    {
      valid: true,
      email: result.email,
      plan: result.plan ?? 'pro',
      kind: result.kind ?? 'unlimited',
      credits: result.credits,
      message: result.message,
      ...(signed
        ? {
            token: signed.token,
            issuedAt: signed.issuedAt,
            expiresAt: signed.expiresAt,
            signature: 'ecdsa-p256-sha256',
          }
        : {}),
    },
    {
      status: result.status,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export function GET() {
  return NextResponse.json(
    { message: 'Use POST with a license key.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
