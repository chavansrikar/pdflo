'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Favorites + recent tools, persisted locally by tool *slug only*.
 *
 * Nothing else is ever written to storage: no filenames, no file content,
 * no tool input. Both lists live in `localStorage` on this device, are
 * SSR-safe (empty on the server and on first client render, then loaded
 * in an effect so there is no hydration mismatch), and stay in sync
 * across components — and tabs — via the `pdfnest:favs-changed` window
 * event (plus the native `storage` event for other tabs).
 */

export const FAVORITES_STORAGE_KEY = 'pdfnest:favorites';
export const RECENT_STORAGE_KEY = 'pdfnest:recent';
export const FRECENCY_CHANGED_EVENT = 'pdfnest:favs-changed';

export const MAX_FAVORITES = 100;
export const MAX_RECENT_TOOLS = 12;

export type RecentToolVisit = {
  slug: string;
  ts: number;
};

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function sanitizeSlugs(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const slugs: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string' || !entry || seen.has(entry)) continue;
    seen.add(entry);
    slugs.push(entry);
    if (slugs.length >= MAX_FAVORITES) break;
  }
  return slugs;
}

function sanitizeRecent(value: unknown): RecentToolVisit[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const visits: RecentToolVisit[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const { slug, ts } = entry as { slug?: unknown; ts?: unknown };
    if (typeof slug !== 'string' || !slug || seen.has(slug)) continue;
    if (typeof ts !== 'number' || !Number.isFinite(ts)) continue;
    seen.add(slug);
    visits.push({ slug, ts });
    if (visits.length >= MAX_RECENT_TOOLS) break;
  }
  return visits;
}

export function readFavorites(): string[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSlugs(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function readRecentTools(): RecentToolVisit[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeRecent(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeFavorites(slugs: string[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(slugs.slice(0, MAX_FAVORITES)));
  } catch {
    // Storage can be unavailable (private mode, quota); favorites are a
    // convenience only, so fail silently rather than breaking the tool.
  }
}

function writeRecentTools(visits: RecentToolVisit[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(visits.slice(0, MAX_RECENT_TOOLS)));
  } catch {
    // See writeFavorites.
  }
}

function dispatchFrecencyChanged(): void {
  if (!isBrowser()) return;
  window.dispatchEvent(new Event(FRECENCY_CHANGED_EVENT));
}

/** Toggle a slug in favorites. Returns the new favorite state. */
export function toggleFavorite(slug: string): boolean {
  if (!slug) return false;
  const current = readFavorites();
  const isFavorite = current.includes(slug);
  const next = isFavorite
    ? current.filter((item) => item !== slug)
    : [slug, ...current].slice(0, MAX_FAVORITES);
  writeFavorites(next);
  dispatchFrecencyChanged();
  return !isFavorite;
}

/** Record a tool visit: dedupes by slug and moves it to the front. */
export function recordToolVisit(slug: string): RecentToolVisit[] {
  if (!slug) return readRecentTools();
  const next: RecentToolVisit[] = [
    { slug, ts: Date.now() },
    ...readRecentTools().filter((visit) => visit.slug !== slug),
  ].slice(0, MAX_RECENT_TOOLS);
  writeRecentTools(next);
  dispatchFrecencyChanged();
  return next;
}

function subscribeToFrecency(onChange: () => void, storageKey: string): () => void {
  if (!isBrowser()) return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === storageKey) onChange();
  };
  window.addEventListener(FRECENCY_CHANGED_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(FRECENCY_CHANGED_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Favorite slugs in most-recently-saved-first order. Starts empty on the
 * server / first render, then hydrates from `localStorage` in an effect.
 */
export function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    setFavorites(readFavorites());
    return subscribeToFrecency(() => setFavorites(readFavorites()), FAVORITES_STORAGE_KEY);
  }, []);

  const isFavorite = useCallback(
    (slug: string) => favorites.includes(slug),
    [favorites],
  );

  const toggle = useCallback((slug: string): boolean => {
    const nowFavorite = toggleFavorite(slug);
    setFavorites(readFavorites());
    return nowFavorite;
  }, []);

  return { favorites, isFavorite, toggleFavorite: toggle };
}

/** Recent tool visits, most recent first. Hydrates in an effect like `useFavorites`. */
export function useRecentTools() {
  const [recent, setRecent] = useState<RecentToolVisit[]>([]);

  useEffect(() => {
    setRecent(readRecentTools());
    return subscribeToFrecency(() => setRecent(readRecentTools()), RECENT_STORAGE_KEY);
  }, []);

  const recordVisit = useCallback((slug: string) => {
    recordToolVisit(slug);
    setRecent(readRecentTools());
  }, []);

  const recentSlugs = useMemo(() => recent.map((visit) => visit.slug), [recent]);

  return { recent, recentSlugs, recordToolVisit: recordVisit };
}

/** Whether a single slug is favorited; updates live when any star is toggled. */
export function useIsFavorite(slug: string): boolean {
  const { isFavorite } = useFavorites();
  return isFavorite(slug);
}

/** Records a visit for `slug` on mount (and whenever the slug changes). */
export function useRecordToolVisit(slug: string | null | undefined): void {
  useEffect(() => {
    if (slug) recordToolVisit(slug);
  }, [slug]);
}
