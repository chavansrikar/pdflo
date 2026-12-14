'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Pencil, X } from 'lucide-react';
import { PdfEditor, type PdfEditorTab } from '@/components/tools/PdfEditor';
import { PdfThumbnail } from '@/components/tools/PdfThumbnail';
import { formatBytes } from '@/lib/format';
import { IconButton } from './ui';

export type FileListItem = {
  id: string;
  name: string;
  size: number;
  meta?: string;
  preview?: string;
  /** In-memory PDF bytes. When present, the row gets a thumbnail and Edit. */
  data?: Blob | Uint8Array;
  pages?: number;
  mime?: string;
};

export type FileListReplacement = {
  data: Uint8Array;
  name: string;
  size: number;
  pages?: number;
};

function isPdfItem(item: FileListItem): boolean {
  return item.mime === 'application/pdf' || /\.pdf$/i.test(item.name);
}

/**
 * Compact input list shared by the toolkit. PDF rows render a real first-page
 * thumbnail and an Edit action that opens the local inspector, text editor, and
 * OCR. Tools that pass onReplace can apply the edited copy as their new input.
 */
export function FileList({
  items,
  onRemove,
  onMove,
  onReplace,
  disabled = false,
  showOrder = true,
}: {
  items: FileListItem[];
  onRemove?: (id: string) => void;
  onMove?: (index: number, direction: -1 | 1) => void;
  onReplace?: (id: string, next: FileListReplacement) => void;
  disabled?: boolean;
  showOrder?: boolean;
}) {
  const [editing, setEditing] = useState<{ item: FileListItem; tab: PdfEditorTab } | null>(null);

  if (!items.length) return null;

  return (
    <>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
        {items.map((item, index) => {
          const pdf = isPdfItem(item);
          const canEdit = pdf && Boolean(item.data);
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-3 sm:px-4">
              {showOrder ? (
                <span className="hidden w-5 shrink-0 text-center text-xs tabular-nums text-ink-muted min-[420px]:block">
                  {index + 1}
                </span>
              ) : null}

              {item.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.preview}
                  alt=""
                  loading="lazy"
                  className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-line"
                />
              ) : canEdit && item.data ? (
                <button
                  type="button"
                  onClick={() => setEditing({ item, tab: 'inspect' })}
                  aria-label={`Open ${item.name}`}
                  className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-mint-50 ring-1 ring-line transition hover:ring-mint-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
                >
                  <PdfThumbnail
                    data={item.data}
                    alt={`First page of ${item.name}`}
                    width={88}
                    className="h-full w-full object-cover"
                    fallbackClassName="h-full w-full"
                  />
                </button>
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-mint-50 text-mint-700">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{item.name}</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {[
                    item.pages !== undefined
                      ? `${item.pages} ${item.pages === 1 ? 'page' : 'pages'}`
                      : item.meta,
                    formatBytes(item.size),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => setEditing({ item, tab: 'edit' })}
                    disabled={disabled}
                    aria-label={`Edit ${item.name}`}
                    className="inline-flex h-11 min-h-[44px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-mint-700 transition-colors hover:bg-mint-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 disabled:opacity-40"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden min-[420px]:inline">Edit</span>
                  </button>
                ) : null}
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
          );
        })}
      </ul>

      {editing ? (
        <PdfEditor
          data={editing.item.data ?? new Uint8Array()}
          name={editing.item.name}
          initialTab={editing.tab}
          onClose={() => setEditing(null)}
          onSaved={(bytes, name) => {
            onReplace?.(editing.item.id, {
              data: bytes,
              name,
              size: bytes.byteLength,
              pages: editing.item.pages,
            });
          }}
        />
      ) : null}
    </>
  );
}
