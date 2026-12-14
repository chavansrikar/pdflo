'use client';

import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

const VISITS_KEY = 'pdfnest:visits';
const DISMISSED_KEY = 'pdfnest:install-dismissed-at';
const MIN_VISITS = 2;
const SHOW_AFTER_MS = 10_000;
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

/** Count each real page load once (guards against StrictMode double effects). */
let visitCounted = false;

function readNumber(key: string): number | null {
  try {
    const value = localStorage.getItem(key);
    if (value === null) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeValue(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode, quotas); banner is best-effort.
  }
}

function isStandalone() {
  if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isAppleIOS() {
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return true;
  // iPadOS 13+ reports a desktop-class Mac user agent.
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

/**
 * Registers the offline service worker in production only, and shows the
 * PWA install banner once the visitor has come back and settled in:
 * at least the second visit, and never during the first 10 seconds.
 * Dismissing (X or "Not now") snoozes it for 30 days.
 */
export function ServiceWorkerRegister() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visits, setVisits] = useState(0);
  const [ready, setReady] = useState(false);
  const [snoozed, setSnoozed] = useState(false);
  const [closed, setClosed] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [appleIOS, setAppleIOS] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline support is progressive enhancement; ignore failures.
    });
  }, []);

  useEffect(() => {
    if (!visitCounted) {
      visitCounted = true;
      const next = (readNumber(VISITS_KEY) ?? 0) + 1;
      writeValue(VISITS_KEY, String(next));
      setVisits(next);
    } else {
      setVisits(readNumber(VISITS_KEY) ?? 0);
    }

    const dismissedAt = readNumber(DISMISSED_KEY);
    if (dismissedAt !== null && Date.now() - dismissedAt < SNOOZE_MS) {
      setSnoozed(true);
    }
    setStandalone(isStandalone());
    setAppleIOS(isAppleIOS());

    const timer = setTimeout(() => setReady(true), SHOW_AFTER_MS);

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setClosed(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt as EventListener);
    window.addEventListener('appinstalled', onAppInstalled as EventListener);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt as EventListener);
      window.removeEventListener('appinstalled', onAppInstalled as EventListener);
    };
  }, []);

  const snooze = () => {
    writeValue(DISMISSED_KEY, String(Date.now()));
    setClosed(true);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // The browser may refuse after a recent dismissal; snoozing still applies.
    }
    setDeferredPrompt(null);
    snooze();
  };

  const showBanner =
    !closed &&
    !snoozed &&
    ready &&
    visits >= MIN_VISITS &&
    !standalone &&
    (deferredPrompt !== null || appleIOS);

  if (!showBanner) return null;

  const showInstallButton = deferredPrompt !== null;

  return (
    <div
      role="region"
      aria-label="Install PDFNest"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4"
    >
      <div className="mx-auto flex max-w-content flex-wrap items-center gap-x-3 gap-y-3 rounded-2xl bg-ink px-4 py-3 text-cream shadow-xl">
        <span
          aria-hidden="true"
          className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint-700 sm:grid"
        >
          {appleIOS && !showInstallButton ? (
            <Share className="h-5 w-5" />
          ) : (
            <Download className="h-5 w-5" />
          )}
        </span>
        <div className="min-w-0 flex-1 basis-[180px]">
          <p className="text-sm font-medium">
            {appleIOS && !showInstallButton
              ? 'Add PDFNest to your Home Screen'
              : 'Install PDFNest'}
          </p>
          <p className="text-xs leading-relaxed text-cream/75">
            {appleIOS && !showInstallButton
              ? 'In Safari, tap the Share button, then “Add to Home Screen”.'
              : 'Add PDFNest to this device for quick access — it works offline, and your files never leave it.'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {showInstallButton ? (
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-xl bg-mint-700 px-5 text-sm font-medium text-white transition-colors hover:bg-mint-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
            >
              Install
            </button>
          ) : null}
          <button
            type="button"
            onClick={snooze}
            className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-xl border border-white/25 px-4 text-sm font-medium text-cream transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={snooze}
            aria-label="Dismiss install prompt"
            className="inline-grid h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-xl text-cream/80 transition-colors hover:bg-white/10 hover:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
