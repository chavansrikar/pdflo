'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Pencil,
  X,
} from 'lucide-react';
import { Button, IconButton } from '@/components/ui';
import { PdfThumbnail } from '@/components/tools/PdfThumbnail';
import { cx, formatBytes } from '@/lib/format';

export type ViewerFile = {
  id: string;
  name: string;
  size: number;
  mime: string;
  blob: Blob;
  data?: Uint8Array;
  preview?: string;
};

function isImage(mime: string, name: string): boolean {
  return /^image\//.test(mime) || /\.(png|jpe?g|webp|gif|avif)$/i.test(name);
}

function isPdf(mime: string, name: string): boolean {
  return mime === 'application/pdf' || /\.pdf$/i.test(name);
}

function isText(mime: string, name: string): boolean {
  return /^text\//.test(mime) || /\.(txt|csv|json|md|html|xml|log)$/i.test(name);
}

/**
 * Lightweight gallery for produced files. It is a view-only companion to the
 * PDF editor: images, text, and PDFs can all be inspected after a task runs,
 * without leaving the tool or uploading anything.
 */
export function ResultViewer({
  files,
  initialIndex = 0,
  onClose,
  onDownload,
  onEditPdf,
}: {
  files: ViewerFile[];
  initialIndex?: number;
  onClose: () => void;
  onDownload: (file: ViewerFile) => void;
  onEditPdf?: (file: ViewerFile) => void;
}) {
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(initialIndex, 0), Math.max(0, files.length - 1)),
  );
  const [text, setText] = useState<string | null>(null);
  const [textError, setTextError] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  // Captured on first render, before the close button's autoFocus moves focus
  // inside the dialog, so cleanup can return focus to the opener.
  const [previouslyFocused] = useState<HTMLElement | null>(() =>
    typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null,
  );
  const file = files[index];

  const objectUrl = useMemo(() => {
    if (!file || !isImage(file.mime, file.name) || file.preview) return null;
    return URL.createObjectURL(file.blob);
  }, [file]);

  useEffect(() => () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  useEffect(() => {
    setText(null);
    setTextError(false);
    setCopied(false);
    if (!file || !isText(file.mime, file.name)) return;
    let cancelled = false;
    void file.blob
      .text()
      .then((value) => {
        if (!cancelled) setText(value);
      })
      .catch(() => {
        if (!cancelled) setTextError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setIndex((current) => Math.max(0, current - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setIndex((current) => Math.min(files.length - 1, current + 1));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [files.length, onClose]);

  useEffect(() => {
    // Focus trap + restore, following Modal.tsx:35-67. Inline because this
    // dialog is a full custom portal layout, not a <Modal> wrapper; the close
    // button (autoFocus) is the initial focus, and Tab cycles within the panel.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (!active || !dialogRef.current?.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previous;
      previouslyFocused?.focus?.();
    };
  }, []);

  if (!file) return null;

  const image = isImage(file.mime, file.name);
  const pdf = isPdf(file.mime, file.name);
  const textual = isText(file.mime, file.name);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-center bg-ink/70 p-0 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-viewer-title"
        className="flex h-full w-full max-w-5xl flex-col overflow-hidden bg-white shadow-lift sm:h-full sm:rounded-2xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p id="result-viewer-title" className="truncate text-sm font-semibold text-ink">
              {file.name}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {files.length > 1 ? `${index + 1} of ${files.length} · ` : ''}
              {formatBytes(file.size)}
            </p>
          </div>
          <IconButton label="Close viewer" autoFocus onClick={onClose}>
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </header>

        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-cream/60 p-3 sm:p-6">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={file.preview ?? objectUrl ?? ''}
              alt={file.name}
              className="max-h-full max-w-full rounded-lg bg-white object-contain shadow-card"
            />
          ) : pdf ? (
            <div className="mx-auto w-full max-w-3xl">
              <div className="overflow-auto rounded-lg bg-white p-3 shadow-card">
                <PdfThumbnail
                  data={file.data ?? file.blob}
                  alt={`First page of ${file.name}`}
                  width={1000}
                  className="mx-auto block h-auto max-h-[65vh] min-h-[280px] w-full max-w-[760px] rounded-sm object-contain sm:min-h-[420px]"
                  fallbackClassName="mx-auto grid h-80 w-full max-w-[560px] place-items-center"
                />
              </div>
              <p className="mt-3 text-center text-[11px] text-ink-muted">
                First page shown. Use Open editor to inspect every page, edit text, or run OCR.
              </p>
            </div>
          ) : textual ? (
            <pre className="max-h-full w-full overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-white p-4 font-mono text-xs leading-relaxed text-ink">
              {text ?? (textError ? 'This file could not be read as text.' : 'Reading…')}
            </pre>
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="grid h-16 w-16 place-items-center rounded-2xl bg-mint-50 text-mint-700">
                <FileText className="h-7 w-7" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-ink">{file.name}</p>
              <p className="max-w-sm text-xs leading-relaxed text-ink-muted">
                This file type has no in-browser preview. Download it to open it on your device.
              </p>
            </div>
          )}

          {files.length > 1 ? (
            <>
              <div className="absolute left-2 top-1/2 -translate-y-1/2 sm:left-4">
                <IconButton
                  label="Previous file"
                  className="h-10 w-10 border border-line bg-white/95 shadow-sm sm:h-11 sm:w-11"
                  disabled={index === 0}
                  onClick={() => setIndex((current) => Math.max(0, current - 1))}
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </IconButton>
              </div>
              <div className="absolute right-2 top-1/2 -translate-y-1/2 sm:right-4">
                <IconButton
                  label="Next file"
                  className="h-10 w-10 border border-line bg-white/95 shadow-sm sm:h-11 sm:w-11"
                  disabled={index === files.length - 1}
                  onClick={() => setIndex((current) => Math.min(files.length - 1, current + 1))}
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </IconButton>
              </div>
            </>
          ) : null}
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 sm:px-5">
          <p className="text-[11px] text-ink-muted">
            Preview runs in this tab. {pdf ? 'Nothing is uploaded.' : 'Nothing was uploaded.'}
          </p>
          <div className="flex items-center gap-2">
            {textual && text ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(text).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                  });
                }}
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy text'}
              </Button>
            ) : null}
            {pdf && onEditPdf ? (
              <Button type="button" variant="outline" size="sm" onClick={() => onEditPdf(file)}>
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Open editor
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              onClick={() => onDownload(file)}
              className={cx('inline-flex items-center gap-2')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download this file
            </Button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
