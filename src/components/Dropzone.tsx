'use client';

import { useId, useRef, useState } from 'react';
import { Lock, Upload } from 'lucide-react';
import { cx } from '@/lib/format';

export function Dropzone({
  onFiles,
  accept,
  multiple = true,
  title,
  hint,
  compact = false,
  disabled = false,
}: {
  onFiles: (files: File[]) => void;
  accept: string;
  multiple?: boolean;
  title: string;
  hint: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const hintId = useId();

  function handleFiles(fileList: FileList | null) {
    if (!fileList || disabled) return;
    const files = Array.from(fileList);
    if (!files.length) return;
    onFiles(multiple ? files : files.slice(0, 1));
  }

  return (
    <div
      onDragEnter={(event) => {
        event.preventDefault();
        if (disabled) return;
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (disabled) return;
        event.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        if (disabled) return;
        handleFiles(event.dataTransfer.files);
      }}
      className={cx(
        'relative rounded-2xl border border-dashed transition-colors',
        !compact && 'mx-auto w-full max-w-2xl',
        dragging ? 'border-mint-500 bg-mint-50' : 'border-line bg-cream hover:border-mint-400',
        disabled && 'opacity-60',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        aria-label={title}
        disabled={disabled}
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        aria-describedby={hintId}
        className={cx(
          'group flex w-full flex-col items-center justify-center rounded-2xl px-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed',
          compact ? 'py-5' : 'py-10 sm:py-14',
        )}
      >
        <span
          className={cx(
            'grid place-items-center rounded-2xl border border-mint-200 bg-mint-50 text-mint-700 transition-transform group-hover:-translate-y-0.5',
            compact ? 'h-10 w-10' : 'h-14 w-14',
          )}
        >
          <Upload className={compact ? 'h-4 w-4' : 'h-6 w-6'} aria-hidden="true" />
        </span>
        <span className={cx('font-medium text-ink', compact ? 'mt-3 text-sm' : 'mt-4 text-base')}>{title}</span>
        <span id={hintId} className="mt-1 max-w-md text-sm leading-relaxed text-ink-muted">
          {hint}
        </span>
        <span
          className={cx(
            'inline-flex items-center justify-center rounded-full bg-mint-700 font-semibold text-white shadow-sm transition-colors group-hover:bg-mint-700',
            compact ? 'mt-3 px-4 py-2 text-xs' : 'mt-5 px-6 py-3 text-sm',
          )}
        >
          Add files
        </span>
        <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
          <Lock className="h-3 w-3 text-mint-600" aria-hidden="true" />
          Never uploaded · free and unlimited
        </span>
      </button>
    </div>
  );
}
