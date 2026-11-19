'use client';

import { CheckCircle2, Download, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui';
import { track } from '@/lib/analytics';
import { downloadBlob } from '@/lib/pdf/download';
import type { ToolResult } from '@/types/pdf';

export function ResultPanel({
  result,
  onReset,
  tool,
  title = 'Done. Your file is ready.',
}: {
  result: ToolResult;
  onReset: () => void;
  tool: string;
  title?: string;
}) {
  function handleDownload() {
    downloadBlob(result.blob, result.name);
    track('download', { tool });
  }

  return (
    <div className="mt-5 rounded-2xl border border-mint-200 bg-mint-50/70 p-5" role="status">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-mint-600 text-white">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink">{title}</p>
          <p className="mt-0.5 break-all text-sm text-ink-muted">
            {result.name}
            {result.meta ? ` · ${result.meta}` : ''}
          </p>
          {result.note ? <p className="mt-2 text-xs leading-relaxed text-ink-muted">{result.note}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={handleDownload}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download result
            </Button>
            <Button type="button" variant="ghost" onClick={onReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Start over
            </Button>
          </div>
          <p className="mt-3 text-[11px] text-ink-muted">Saved to your device. Nothing was uploaded.</p>
        </div>
      </div>
    </div>
  );
}
