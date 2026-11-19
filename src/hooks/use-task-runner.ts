'use client';

import { useCallback, useRef, useState } from 'react';
import { useLicense } from '@/components/LicenseProvider';
import { track } from '@/lib/analytics';
import { friendlyError } from '@/lib/pdf/errors';
import type { ToolResult } from '@/types/pdf';

export type RunProgress = {
  done: number;
  total: number;
  label?: string;
};

/**
 * Shared task lifecycle: gate the free daily limit, track analytics, turn
 * library errors into readable messages, and refund a task if processing
 * fails before producing a file.
 */
export function useTaskRunner(tool: string) {
  const { consumeTask, refundTask, openUpgrade } = useLicense();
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

      if (!consumeTask()) {
        openUpgrade();
        return;
      }

      running.current = true;
      setBusy(true);
      track('run_start', { tool, action });

      try {
        const next = await task();
        setResult(next);
        track('run_success', { tool, action });
      } catch (caught) {
        refundTask();
        setError(friendlyError(caught));
        track('run_error', { tool, action });
      } finally {
        running.current = false;
        setBusy(false);
        setProgress(null);
      }
    },
    [consumeTask, openUpgrade, refundTask, tool],
  );

  const reset = useCallback(() => {
    setError(null);
    setResult(null);
    setProgress(null);
  }, []);

  return { busy, error, result, progress, setProgress, run, reset, setError };
}
