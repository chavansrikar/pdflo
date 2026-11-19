'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { track } from '@/lib/analytics';
import {
  clearStoredLicense,
  readStoredLicense,
  requestActivation,
  saveStoredLicense,
} from '@/lib/license';
import { FREE_DAILY_TASKS } from '@/lib/pricing';
import { getUsage, recordFreeTask, undoFreeTask, type UsageSnapshot } from '@/lib/usage';

type LicenseContextValue = {
  pro: boolean;
  email: string | null;
  ready: boolean;
  remaining: number;
  usage: UsageSnapshot;
  dailyLimit: number;
  consumeTask: () => boolean;
  refundTask: () => void;
  activate: (key: string) => Promise<{ ok: boolean; message: string }>;
  deactivate: () => void;
  upgradeOpen: boolean;
  openUpgrade: () => void;
  closeUpgrade: () => void;
};

const LicenseContext = createContext<LicenseContextValue | null>(null);

export function LicenseProvider({ children }: { children: ReactNode }) {
  const [pro, setPro] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [usage, setUsage] = useState<UsageSnapshot>({
    date: '',
    count: 0,
    remaining: FREE_DAILY_TASKS,
    limit: FREE_DAILY_TASKS,
  });
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    const stored = readStoredLicense();
    if (stored) {
      setPro(true);
      setEmail(stored.email ?? null);
    }
    setUsage(getUsage());
    setReady(true);

    if (!stored) return;

    const lastChecked = Date.parse(stored.lastCheckedAt);
    const stale = !Number.isFinite(lastChecked) || Date.now() - lastChecked > 7 * 24 * 60 * 60 * 1000;
    if (!stale) return;

    // Re-validate quietly. A network failure never locks a paying customer
    // out; only an explicit "invalid" response revokes Pro.
    requestActivation(stored.key).then((result) => {
      if (result.status === 'valid') {
        saveStoredLicense({
          ...stored,
          email: result.email ?? stored.email,
          lastCheckedAt: new Date().toISOString(),
        });
        setEmail(result.email ?? stored.email ?? null);
      } else if (result.status === 'invalid') {
        clearStoredLicense();
        setPro(false);
        setEmail(null);
      }
    });
  }, []);

  const consumeTask = useCallback(() => {
    if (pro) return true;
    const current = getUsage();
    if (current.remaining <= 0) {
      setUsage(current);
      return false;
    }
    const next = recordFreeTask();
    setUsage(next);
    return true;
  }, [pro]);

  const refundTask = useCallback(() => {
    if (pro) return;
    setUsage(undoFreeTask());
  }, [pro]);

  const activate = useCallback(async (key: string) => {
    const result = await requestActivation(key);
    if (result.status === 'valid') {
      const now = new Date().toISOString();
      saveStoredLicense({
        key: key.trim(),
        email: result.email,
        activatedAt: now,
        lastCheckedAt: now,
      });
      setPro(true);
      setEmail(result.email ?? null);
      track('license_activated');
      return { ok: true, message: result.message };
    }
    return { ok: false, message: result.message };
  }, []);

  const deactivate = useCallback(() => {
    clearStoredLicense();
    setPro(false);
    setEmail(null);
    track('license_deactivated');
  }, []);

  const openUpgrade = useCallback(() => setUpgradeOpen(true), []);
  const closeUpgrade = useCallback(() => setUpgradeOpen(false), []);

  const value = useMemo<LicenseContextValue>(
    () => ({
      pro,
      email,
      ready,
      remaining: usage.remaining,
      usage,
      dailyLimit: usage.limit,
      consumeTask,
      refundTask,
      activate,
      deactivate,
      upgradeOpen,
      openUpgrade,
      closeUpgrade,
    }),
    [
      pro,
      email,
      ready,
      usage,
      consumeTask,
      refundTask,
      activate,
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
