'use client';

import { useCallback, useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { errorCode, friendlyError } from '@/lib/pdf/errors';
import type { ToolResult } from '@/types/pdf';

export type RunProgress = {
  done: number;
  total: number;
  label?: string;
};

/**
 * Shared task lifecycle for every tool. There are no accounts, no quotas, and
 * no paywalls: every run is allowed. The hook only manages busy/error/result
 * state, readable error messages, and anonymous analytics.
 */
export function useTaskRunner(tool: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ToolResult | null>(null);
  const [progress, setProgress] = useState<RunProgress | null>(null);
  const running = useRef(false);

  const run = useCallback(
    async (action: string, task: () => Promise<ToolResult>) => {
      if (running.current) return;
      setError(null);
      setResult(null);
      setProgress(null);

      running.current = true;
      setBusy(true);
      track('run_start', { tool, action });

      try {
        const next = await task();
        setResult(next);
        track('run_success', { tool, action });
      } catch (caught) {
        // Keep the friendly copy in the UI, but leave the original error and
        // stack in the console during development. `data-tool` on the shell
        // identifies the failing workspace when several tabs are open.
        if (process.env.NODE_ENV !== 'production') {
          console.error(`[PDFNest] ${tool}:${action} failed`, caught);
        }
        setError(friendlyError(caught));
        // Privacy-safe telemetry: tool slug, source action name, and a bounded
        // error category. No messages, filenames, or document content.
        track('run_error', { tool, action, code: errorCode(caught) });
      } finally {
        running.current = false;
        setBusy(false);
        setProgress(null);
      }
    },
    [tool],
  );

  const reset = useCallback(() => {
    setError(null);
    setResult(null);
    setProgress(null);
  }, []);

  return { busy, error, result, progress, setProgress, run, reset, setError };
}
