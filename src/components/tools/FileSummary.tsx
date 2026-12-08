'use client';

import { FileText, X } from 'lucide-react';
import { IconButton } from '@/components/ui';
import { formatBytes } from '@/lib/format';

export function FileSummary({
  name,
  size,
  meta,
  onRemove,
  disabled = false,
  icon,
}: {
  name: string;
  size: number;
  meta?: string;
  onRemove?: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-cream px-3.5 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-mint-700 shadow-sm">
        {icon ?? <FileText className="h-5 w-5" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink" title={name}>
          {name}
        </p>
        <p className="mt-0.5 text-xs text-ink-muted">
          {formatBytes(size)}
          {meta ? ` · ${meta}` : ''}
        </p>
      </div>
      {onRemove ? (
        <IconButton label={`Remove ${name}`} onClick={onRemove} disabled={disabled}>
          <X className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      ) : null}
    </div>
  );
}
