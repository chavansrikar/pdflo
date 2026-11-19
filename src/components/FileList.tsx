'use client';

import { ArrowDown, ArrowUp, FileText, X } from 'lucide-react';
import { formatBytes } from '@/lib/format';
import { IconButton } from './ui';

export type FileListItem = {
  id: string;
  name: string;
  size: number;
  meta?: string;
  preview?: string;
};

export function FileList({
  items,
  onRemove,
  onMove,
  disabled = false,
  showOrder = true,
}: {
  items: FileListItem[];
  onRemove?: (id: string) => void;
  onMove?: (index: number, direction: -1 | 1) => void;
  disabled?: boolean;
  showOrder?: boolean;
}) {
  if (!items.length) return null;

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
      {items.map((item, index) => (
        <li key={item.id} className="flex items-center gap-3 px-3.5 py-3 sm:px-4">
          {showOrder ? (
            <span className="w-5 shrink-0 text-center text-xs tabular-nums text-ink-muted">{index + 1}</span>
          ) : null}

          {item.preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.preview}
              alt=""
              loading="lazy"
              className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-line"
            />
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint-50 text-mint-700">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{item.name}</p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {[item.meta, formatBytes(item.size)].filter(Boolean).join(' · ')}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {onMove ? (
              <>
                <IconButton
                  label={`Move ${item.name} up`}
                  disabled={disabled || index === 0}
                  onClick={() => onMove(index, -1)}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={`Move ${item.name} down`}
                  disabled={disabled || index === items.length - 1}
                  onClick={() => onMove(index, 1)}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </>
            ) : null}
            {onRemove ? (
              <IconButton
                label={`Remove ${item.name}`}
                tone="danger"
                disabled={disabled}
                onClick={() => onRemove(item.id)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
