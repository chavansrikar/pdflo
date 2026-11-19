import { FREE_DAILY_TASKS } from './pricing';
import { todayKey } from './format';

const STORAGE_KEY = 'sheaf.usage.v1';

export type UsageSnapshot = {
  date: string;
  count: number;
  remaining: number;
  limit: number;
};

type StoredUsage = {
  date: string;
  count: number;
};

function readRaw(): StoredUsage {
  if (typeof window === 'undefined') {
    return { date: todayKey(), count: 0 };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { date: todayKey(), count: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredUsage>;
    if (
      typeof parsed.date !== 'string' ||
      typeof parsed.count !== 'number' ||
      !Number.isFinite(parsed.count) ||
      parsed.date !== todayKey()
    ) {
      return { date: todayKey(), count: 0 };
    }
    return { date: parsed.date, count: Math.max(0, Math.floor(parsed.count)) };
  } catch {
    return { date: todayKey(), count: 0 };
  }
}

function writeRaw(count: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ date: todayKey(), count: Math.max(0, Math.floor(count)) } satisfies StoredUsage),
    );
  } catch {
    // Storage can be unavailable in private browsing. The app still works,
    // the free counter just won't persist between page loads.
  }
}

export function getUsage(limit = FREE_DAILY_TASKS): UsageSnapshot {
  const raw = readRaw();
  return {
    date: raw.date,
    count: raw.count,
    remaining: Math.max(0, limit - raw.count),
    limit,
  };
}

export function recordFreeTask(limit = FREE_DAILY_TASKS): UsageSnapshot {
  const raw = readRaw();
  const count = Math.min(limit, raw.count + 1);
  writeRaw(count);
  return {
    date: raw.date,
    count,
    remaining: Math.max(0, limit - count),
    limit,
  };
}

export function undoFreeTask(limit = FREE_DAILY_TASKS): UsageSnapshot {
  const raw = readRaw();
  const count = Math.max(0, raw.count - 1);
  writeRaw(count);
  return {
    date: raw.date,
    count,
    remaining: Math.max(0, limit - count),
    limit,
  };
}
