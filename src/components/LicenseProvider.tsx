'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { track } from '@/lib/analytics';
import {
  clearStoredLicense,
  getDeviceId,
  OFFLINE_GRACE_DAYS,
  planLabel,
  readStoredLicense,
  requestActivation,
  REVALIDATE_DAYS,
  saveStoredLicense,
  verifyActivationToken,
  type LicenseKind,
  type LicensePlan,
  type StoredLicense,
} from '@/lib/license';
import { FREE_DAILY_TASKS } from '@/lib/pricing';
import { getUsage, recordFreeTask, undoFreeTask, type UsageSnapshot } from '@/lib/usage';

type ActivationType = 'signed' | 'legacy' | null;
type LastConsumed = 'free' | 'credit' | 'unlimited' | null;

type LicenseContextValue = {
  /** Paid access is active (unlimited or credits remaining). */
  pro: boolean;
  unlimited: boolean;
  creditsRemaining: number;
  creditsTotal: number;
  plan: LicensePlan | null;
  planName: string;
  email: string | null;
  ready: boolean;
  remaining: number;
  usage: UsageSnapshot;
  dailyLimit: number;
  lastCheckedAt: string | null;
  activationType: ActivationType;
  consumeTask: () => boolean;
  refundTask: () => void;
  activate: (key: string) => Promise<{ ok: boolean; message: string }>;
  refresh: () => Promise<{ ok: boolean; message: string }>;
  deactivate: () => void;
  upgradeOpen: boolean;
  openUpgrade: () => void;
  closeUpgrade: () => void;
};

const LicenseContext = createContext<LicenseContextValue | null>(null);

const DAY_MS = 24 * 60 * 60 * 1000;

function isUnlimitedKind(kind: LicenseKind | undefined): boolean {
  return kind !== 'credits';
}

export function LicenseProvider({ children }: { children: ReactNode }) {
  const [pro, setPro] = useState(false);
  const [unlimited, setUnlimited] = useState(false);
  const [creditsRemaining, setCreditsRemaining] = useState(0);
  const [creditsTotal, setCreditsTotal] = useState(0);
  const [plan, setPlan] = useState<LicensePlan | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [activationType, setActivationType] = useState<ActivationType>(null);
  const [ready, setReady] = useState(false);
  const [usage, setUsage] = useState<UsageSnapshot>({
    date: '',
    count: 0,
    remaining: FREE_DAILY_TASKS,
    limit: FREE_DAILY_TASKS,
  });
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const mounted = useRef(true);
  const licenseRef = useRef<StoredLicense | null>(null);
  const lastConsumed = useRef<LastConsumed>(null);

  const applyLicense = useCallback((license: StoredLicense, type: ActivationType) => {
    licenseRef.current = license;
    if (!mounted.current) return;

    const total = Math.max(0, Math.floor(license.creditsTotal ?? 0));
    const used = Math.min(total, Math.max(0, Math.floor(license.creditsUsed ?? 0)));
    const remainingCredits = Math.max(0, total - used);
    const unlimitedAccess = isUnlimitedKind(license.kind);

    setUnlimited(unlimitedAccess);
    setCreditsTotal(total);
    setCreditsRemaining(remainingCredits);
    setPro(unlimitedAccess || remainingCredits > 0);
    setPlan(license.plan ?? null);
    setEmail(license.email ?? null);
    setLastCheckedAt(license.lastCheckedAt);
    setActivationType(type);
  }, []);

  const dropLicense = useCallback(() => {
    clearStoredLicense();
    licenseRef.current = null;
    lastConsumed.current = null;
    if (!mounted.current) return;
    setPro(false);
    setUnlimited(false);
    setCreditsTotal(0);
    setCreditsRemaining(0);
    setPlan(null);
    setEmail(null);
    setLastCheckedAt(null);
    setActivationType(null);
  }, []);

  const revalidate = useCallback(
    async (license: StoredLicense, options: { silent?: boolean } = {}) => {
      const result = await requestActivation(license.key);
      if (result.status === 'valid') {
        const now = new Date().toISOString();
        const next: StoredLicense = {
          ...license,
          email: result.email ?? license.email,
          plan: result.plan ?? license.plan,
          kind: result.kind ?? license.kind,
          creditsTotal: result.credits ?? license.creditsTotal,
          creditsUsed: license.creditsUsed ?? 0,
          lastCheckedAt: now,
          token: result.token ?? license.token,
          tokenExpiresAt: result.expiresAt ?? license.tokenExpiresAt,
          deviceId: result.token ? getDeviceId() : license.deviceId,
        };
        saveStoredLicense(next);
        applyLicense(next, result.token ? 'signed' : 'legacy');
        if (!options.silent) track('license_revalidated', { plan: next.plan ?? 'pro' });
        return { ok: true, message: result.message };
      }
      if (result.status === 'invalid') {
        dropLicense();
        return { ok: false, message: result.message };
      }
      return { ok: false, message: result.message };
    },
    [applyLicense, dropLicense],
  );

  useEffect(() => {
    mounted.current = true;
    const stored = readStoredLicense();
    setUsage(getUsage());
    setReady(true);

    if (!stored) return;

    void (async () => {
      const deviceId = getDeviceId();
      const isExpired = (value: string | undefined) =>
        !value || !Number.isFinite(Date.parse(value)) || Date.parse(value) < Date.now();
      const tokenExpired = isExpired(stored.tokenExpiresAt);
      const overdue =
        tokenExpired ||
        !stored.token ||
        !Number.isFinite(Date.parse(stored.lastCheckedAt)) ||
        Date.now() - Date.parse(stored.lastCheckedAt) > REVALIDATE_DAYS * DAY_MS;

      if (stored.token) {
        const check = await verifyActivationToken(stored.token, deviceId);
        if (check.status === 'invalid') {
          // The token was edited or belongs to another device. Try the saved
          // key once (this also rebinds after clearing site data) before
          // revoking.
          await revalidate(stored);
          return;
        }
        if (check.status === 'valid') {
          const next: StoredLicense = {
            ...stored,
            plan: check.payload.plan,
            kind: check.payload.kind,
            creditsTotal: check.payload.credits ?? stored.creditsTotal,
            email: check.payload.email ?? stored.email,
          };
          saveStoredLicense(next);
          applyLicense(next, 'signed');
        } else if (check.status === 'expired') {
          const graceDays = check.payload.plan === 'day' ? 0 : OFFLINE_GRACE_DAYS;
          const graceEnds = check.payload.exp * 1000 + graceDays * DAY_MS;
          if (Date.now() > graceEnds) {
            const refreshed = await revalidate(stored);
            if (!refreshed.ok) {
              // Keep the saved key so a later reconnect can renew it. Do not
              // grant access on a token that is past its offline grace.
              if (!mounted.current) return;
              setPro(false);
              setUnlimited(false);
              setCreditsRemaining(0);
              setPlan(null);
            }
            return;
          }
          applyLicense(
            {
              ...stored,
              plan: check.payload.plan,
              kind: check.payload.kind,
              creditsTotal: check.payload.credits ?? stored.creditsTotal,
            },
            'signed',
          );
        } else {
          // Public key not configured yet: keep legacy activation working.
          applyLicense(stored, 'legacy');
        }
      } else {
        // Upgrade old raw-key activations to a signed token when possible.
        applyLicense(stored, 'legacy');
      }

      if (overdue) await revalidate(stored, { silent: true });
    })();
  }, [applyLicense, dropLicense, revalidate]);

  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const consumeTask = useCallback(() => {
    if (unlimited) {
      lastConsumed.current = 'unlimited';
      return true;
    }

    const currentLicense = licenseRef.current;
    if (currentLicense && creditsRemaining > 0) {
      const total = Math.max(0, Math.floor(currentLicense.creditsTotal ?? 0));
      const used = Math.min(total, Math.max(0, Math.floor(currentLicense.creditsUsed ?? 0)) + 1);
      const next: StoredLicense = { ...currentLicense, creditsUsed: used };
      saveStoredLicense(next);
      licenseRef.current = next;
      lastConsumed.current = 'credit';
      setCreditsRemaining(Math.max(0, total - used));
      setPro(total - used > 0);
      return true;
    }

    const current = getUsage();
    if (current.remaining <= 0) {
      setUsage(current);
      return false;
    }
    const next = recordFreeTask();
    setUsage(next);
    lastConsumed.current = 'free';
    return true;
  }, [creditsRemaining, unlimited]);

  const refundTask = useCallback(() => {
    if (lastConsumed.current === 'credit') {
      const currentLicense = licenseRef.current;
      if (currentLicense) {
        const used = Math.max(0, Math.floor(currentLicense.creditsUsed ?? 0) - 1);
        const next: StoredLicense = { ...currentLicense, creditsUsed: used };
        saveStoredLicense(next);
        licenseRef.current = next;
        const total = Math.max(0, Math.floor(next.creditsTotal ?? 0));
        setCreditsRemaining(Math.max(0, total - used));
        setPro(total - used > 0);
      }
    } else if (lastConsumed.current === 'free') {
      setUsage(undoFreeTask());
    }
    lastConsumed.current = null;
  }, []);

  const activate = useCallback(
    async (key: string) => {
      const result = await requestActivation(key);
      if (result.status === 'valid') {
        const now = new Date().toISOString();
        const trimmedKey = key.trim();
        // Re-entering the same pack key must not refill spent credits. A
        // different key starts a fresh balance.
        const existing = readStoredLicense();
        const carriedUsed =
          existing?.key === trimmedKey ? Math.max(0, Math.floor(existing.creditsUsed ?? 0)) : 0;
        const stored: StoredLicense = {
          key: trimmedKey,
          email: result.email,
          plan: result.plan ?? 'pro',
          kind: result.kind ?? 'unlimited',
          creditsTotal: result.credits,
          creditsUsed:
            result.kind === 'credits'
              ? Math.min(Math.max(0, Math.floor(result.credits ?? 0)), carriedUsed)
              : 0,
          activatedAt: now,
          lastCheckedAt: now,
          token: result.token,
          tokenExpiresAt: result.expiresAt,
          deviceId: result.token ? getDeviceId() : undefined,
        };
        saveStoredLicense(stored);
        applyLicense(stored, result.token ? 'signed' : 'legacy');
        track('license_activated', { plan: stored.plan ?? 'pro' });
        return { ok: true, message: result.message };
      }
      return { ok: false, message: result.message };
    },
    [applyLicense],
  );

  const refresh = useCallback(async () => {
    const stored = readStoredLicense();
    if (!stored) return { ok: false, message: 'No pass is saved on this browser.' };
    return revalidate(stored);
  }, [revalidate]);

  const deactivate = useCallback(() => {
    dropLicense();
    track('license_deactivated');
  }, [dropLicense]);

  const openUpgrade = useCallback(() => setUpgradeOpen(true), []);
  const closeUpgrade = useCallback(() => setUpgradeOpen(false), []);

  const value = useMemo<LicenseContextValue>(
    () => ({
      pro,
      unlimited,
      creditsRemaining,
      creditsTotal,
      plan,
      planName: planLabel(plan ?? undefined),
      email,
      ready,
      remaining: usage.remaining,
      usage,
      dailyLimit: usage.limit,
      lastCheckedAt,
      activationType,
      consumeTask,
      refundTask,
      activate,
      refresh,
      deactivate,
      upgradeOpen,
      openUpgrade,
      closeUpgrade,
    }),
    [
      pro,
      unlimited,
      creditsRemaining,
      creditsTotal,
      plan,
      email,
      ready,
      usage,
      lastCheckedAt,
      activationType,
      consumeTask,
      refundTask,
      activate,
      refresh,
      deactivate,
      upgradeOpen,
      openUpgrade,
      closeUpgrade,
    ],
  );

  return <LicenseContext.Provider value={value}>{children}</LicenseContext.Provider>;
}

export function useLicense(): LicenseContextValue {
  const context = useContext(LicenseContext);
  if (!context) {
    throw new Error('useLicense must be used inside LicenseProvider.');
  }
  return context;
}
