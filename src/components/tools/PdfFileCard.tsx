'use client';

import { ArrowDown, ArrowUp, Download, FileImage, FileText, Pencil, X } from 'lucide-react';
import { PdfThumbnail } from '@/components/tools/PdfThumbnail';
import { IconButton } from '@/components/ui';
import { cx, formatBytes } from '@/lib/format';

export type FileCardItem = {
  id: string;
  name: string;
  size: number;
  /** Used to decide whether the card can open the PDF editor. */
  mime?: string;
  pages?: number;
  data?: Blob | Uint8Array;
  /** Image URL for image results, or a ready-made preview. */
  preview?: string;
  meta?: string;
};

export const FILE_CARD_GRID =
  'grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-4';

export function isPdfCard(item: FileCardItem): boolean {
  return item.mime === 'application/pdf' || /\.pdf$/i.test(item.name);
}

function isImageCard(item: FileCardItem): boolean {
  return /^image\//.test(item.mime ?? '') || /\.(png|jpe?g|webp|gif|avif)$/i.test(item.name);
}

/**
 * A file card for inputs and results. PDFs get a real first-page thumbnail and
 * an Edit action that opens the local inspector/OCR/text editor. Images use
 * their preview. Everything stays in memory on this device.
 */
export function FileCard({
  item,
  index,
  total,
  onMove,
  onRemove,
  onDownload,
  onEdit,
  onOpen,
  disabled = false,
  showIndex = false,
  showPages = true,
  thumbnail = true,
  draggable = false,
  dragging = false,
  onDragStart,
  onDrop,
  onDragEnd,
}: {
  item: FileCardItem;
  index: number;
  total: number;
  onMove?: (index: number, direction: -1 | 1) => void;
  onRemove?: () => void;
  onDownload?: () => void;
  onEdit?: () => void;
  onOpen?: () => void;
  disabled?: boolean;
  showIndex?: boolean;
  showPages?: boolean;
  /** Turn off for very large result sets; Edit still works. */
  thumbnail?: boolean;
  draggable?: boolean;
  dragging?: boolean;
  onDragStart?: () => void;
  onDrop?: () => void;
  onDragEnd?: () => void;
}) {
  const pdf = isPdfCard(item);
  const image = isImageCard(item);
  const pagesLabel =
    showPages && item.pages !== undefined
      ? `${item.pages} ${item.pages === 1 ? 'page' : 'pages'}`
      : item.meta;

  return (
    <article
      draggable={draggable}
      onDragStart={
        draggable
          ? (event) => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', String(index));
              onDragStart?.();
            }
          : undefined
      }
      onDragOver={draggable ? (event) => event.preventDefault() : undefined}
      onDrop={
        draggable
          ? (event) => {
              event.preventDefault();
              onDrop?.();
            }
          : undefined
      }
      onDragEnd={draggable ? onDragEnd : undefined}
      className={cx(
        'group flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-all hover:border-mint-300 hover:shadow-card',
        draggable && 'cursor-grab active:cursor-grabbing',
        dragging && 'opacity-70 ring-2 ring-mint-500',
      )}
    >
      <div className="relative bg-cream/60 px-3 pb-2 pt-5">
        {showIndex ? (
          <span className="absolute left-2 top-2 z-10 grid h-5 min-w-5 place-items-center rounded-full bg-ink/75 px-1 text-[9px] font-semibold tabular-nums text-cream">
            {index + 1}
          </span>
        ) : null}
        {showPages && item.pages !== undefined ? (
          <span className="absolute right-2 top-2 z-10 rounded-full border border-line bg-white/95 px-1.5 py-0.5 text-[9px] font-medium tabular-nums text-ink-muted">
            {item.pages}p
          </span>
        ) : null}

        <div className="relative mx-auto flex h-[104px] w-full items-center justify-center sm:h-[116px]">
          <span className="absolute left-1/2 top-2 h-full w-[72%] -translate-x-1/2 rotate-[-3deg] rounded-sm border border-line bg-white shadow-sm" />
          <span className="absolute left-1/2 top-1 h-full w-[76%] -translate-x-1/2 rotate-[1.5deg] rounded-sm border border-line bg-white shadow-sm" />
          {item.preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.preview}
              alt={`Preview of ${item.name}`}
              className="relative z-[1] max-h-full max-w-[82%] rounded-sm bg-white object-contain shadow-card ring-1 ring-line"
            />
          ) : pdf && item.data && thumbnail ? (
            <button
              type="button"
              onClick={onOpen ?? onEdit}
              disabled={disabled || (!onOpen && !onEdit)}
              aria-label={`Open ${item.name}`}
              className="relative z-[1] max-h-full max-w-[82%] overflow-hidden rounded-sm bg-white shadow-card ring-1 ring-line transition hover:ring-mint-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 disabled:cursor-default"
            >
              <PdfThumbnail
                data={item.data}
                alt={`First page of ${item.name}`}
                width={260}
                className="block max-h-[104px] w-auto object-contain sm:max-h-[116px]"
                fallbackClassName="h-[104px] w-[78px] sm:h-[116px] sm:w-[86px]"
              />
            </button>
          ) : (
            <span
              className={cx(
                'relative z-[1] grid h-[104px] w-[78px] place-items-center rounded-sm bg-white shadow-card ring-1 ring-line sm:h-[116px] sm:w-[86px]',
                image ? 'text-mint-600' : 'text-mint-700',
              )}
            >
              {image ? (
                <FileImage className="h-6 w-6" aria-hidden="true" />
              ) : (
                <FileText className="h-6 w-6" aria-hidden="true" />
              )}
            </span>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col border-t border-line px-3 py-2.5">
        <p className="truncate text-xs font-medium text-ink" title={item.name}>
          {item.name}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-ink-muted">
          {[pagesLabel, formatBytes(item.size)].filter(Boolean).join(' · ')}
        </p>

        <div className="mt-auto flex items-center gap-0.5 border-t border-line/70 pt-2">
          {pdf && onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              disabled={disabled}
              aria-label={`Edit ${item.name}`}
              className="inline-flex h-8 min-h-[44px] items-center gap-1 rounded-md px-2 text-[11px] font-semibold text-mint-700 transition-colors hover:bg-mint-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 disabled:opacity-40"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </button>
          ) : null}

          <div className="ml-auto flex items-center gap-0.5">
            {onMove ? (
              <>
                <IconButton
                  label={`Move ${item.name} earlier`}
                  className="h-11 w-11 min-h-[44px] min-w-[44px]"
                  disabled={disabled || index === 0}
                  onClick={() => onMove(index, -1)}
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={`Move ${item.name} later`}
                  className="h-11 w-11 min-h-[44px] min-w-[44px]"
                  disabled={disabled || index === total - 1}
                  onClick={() => onMove(index, 1)}
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
              </>
            ) : null}
            {onDownload ? (
              <IconButton
                label={`Download ${item.name}`}
                className="h-11 w-11 min-h-[44px] min-w-[44px]"
                disabled={disabled}
                onClick={onDownload}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            ) : null}
            {onRemove ? (
              <IconButton
                label={`Remove ${item.name}`}
                tone="danger"
                className="h-11 w-11 min-h-[44px] min-w-[44px]"
                disabled={disabled}
                onClick={onRemove}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

export function FileCardGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cx(FILE_CARD_GRID, className)}>{children}</div>;
}

/** @deprecated Use FileCard. Kept for call sites that only handle PDFs. */
export const PdfFileCard = FileCard;
/** @deprecated Use FileCardGrid. */
export const PdfFileGrid = FileCardGrid;
