export type StoredLicense = {
  key: string;
  email?: string;
  activatedAt: string;
  lastCheckedAt: string;
};

export type ActivationStatus = 'valid' | 'invalid' | 'unconfigured' | 'error';

export type ActivationResponse = {
  status: ActivationStatus;
  email?: string;
  message: string;
};

const STORAGE_KEY = 'sheaf.license.v1';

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
      activatedAt: parsed.activatedAt,
      lastCheckedAt: parsed.lastCheckedAt,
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
 * Verifies a key with our server, which talks to Gumroad. The license key is
 * the only piece of customer data involved; document contents never leave the
 * browser.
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
      body: JSON.stringify({ key: trimmed }),
      cache: 'no-store',
    });

    let data: { valid?: boolean; email?: string; message?: string } = {};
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
          message: data.message || 'Pro unlocked. Thank you for supporting Sheaf.',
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
        message: data.message || 'License activation is not configured yet.',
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
      message: data.message || 'We could not reach the license server. Check your connection and try again.',
    };
  } catch {
    return {
      status: 'error',
      message: 'We could not reach the license server. Check your connection and try again.',
    };
  }
}
