'use client';

import { useRef, useState, type DragEvent } from 'react';
import type { PDFName } from 'pdf-lib';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  FileSearch,
  FileText,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { formatBytes } from '@/lib/format';

type CheckResult = {
  name: string;
  size: number;
  pages: number;
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  keywords?: string;
  created?: string;
  modified?: string;
  annotations: number;
  formFields: number;
  hasScripts: boolean;
  hasAttachments: boolean;
  encrypted: boolean;
};

function formatDate(date: Date | undefined): string | undefined {
  if (!date || Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function truncate(value: string | undefined, max = 120): string | undefined {
  if (!value) return undefined;
  const clean = value.replace(/\s+/g, ' ').trim();
  if (!clean) return undefined;
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function QuickCheck() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [dragging, setDragging] = useState(false);

  async function inspect(file: File) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);

    try {
      const { PDFDocument, PDFName } = await import('pdf-lib');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { updateMetadata: false });
      const pages = doc.getPages();
      let annotations = 0;
      for (const page of pages) {
        annotations += page.node.Annots()?.size() ?? 0;
      }

      let formFields = 0;
      let hasScripts = false;
      let hasAttachments = false;
      try {
        const acroForm = doc.catalog.get(PDFName.of('AcroForm'));
        if (acroForm) formFields = doc.getForm().getFields().length;
      } catch {
        // A malformed form dictionary should not block the rest of the check.
      }
      try {
        hasScripts = Boolean(
          doc.catalog.get(PDFName.of('OpenAction')) || doc.catalog.get(PDFName.of('AA')),
        );
        const names = doc.catalog.get(PDFName.of('Names'));
        hasAttachments = Boolean(
          names && typeof names === 'object' && 'get' in names
            ? (names as { get: (key: PDFName) => unknown }).get(PDFName.of('EmbeddedFiles'))
            : false,
        );
      } catch {
        // Same for optional catalog entries.
      }

      setResult({
        name: file.name,
        size: file.size,
        pages: pages.length,
        title: truncate(doc.getTitle()),
        author: truncate(doc.getAuthor()),
        subject: truncate(doc.getSubject()),
        creator: truncate(doc.getCreator()),
        producer: truncate(doc.getProducer()),
        keywords: truncate(doc.getKeywords(), 160),
        created: formatDate(doc.getCreationDate()),
        modified: formatDate(doc.getModificationDate()),
        annotations,
        formFields,
        hasScripts,
        hasAttachments,
        encrypted: false,
      });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '';
      if (/encrypt/i.test(message)) {
        setError('This PDF is password-protected, so its contents cannot be inspected until it is unlocked.');
      } else {
        setError('That file could not be read as a PDF. Try another file or re-export it from the original app.');
      }
    } finally {
      setBusy(false);
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void inspect(file);
  }

  function reset() {
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  const flags = result
    ? [
        result.author ? 'Author name present' : null,
        result.producer || result.creator ? 'Creating app recorded' : null,
        result.annotations > 0 ? `${result.annotations} annotation${result.annotations === 1 ? '' : 's'}` : null,
        result.formFields > 0 ? `${result.formFields} form field${result.formFields === 1 ? '' : 's'}` : null,
        result.hasScripts ? 'Automatic actions or scripts' : null,
        result.hasAttachments ? 'Embedded attachments' : null,
      ].filter((item): item is string => Boolean(item))
    : [];

  return (
    <div className="rounded-3xl border border-line bg-white p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-cream">
            <FileSearch className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-medium text-ink">PDF Quick Check</p>
            <p className="text-[11px] text-ink-muted">Metadata inspector · runs in this tab</p>
          </div>
        </div>
        <span className="hidden items-center gap-1 rounded-full border border-mint-200 bg-mint-50 px-2 py-1 text-[10px] font-medium text-mint-800 sm:inline-flex">
          <Lock className="h-3 w-3" aria-hidden="true" />
          0 B uploaded
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        aria-label="Choose a PDF to inspect"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void inspect(file);
        }}
      />

      {!result && !busy ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 ${
            dragging ? 'border-mint-500 bg-mint-50' : 'border-line bg-paper/70 hover:border-mint-300'
          }`}
        >
          <FileText className="h-7 w-7 text-ink-muted" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-ink">Drop a PDF here, or tap to choose</p>
          <p className="mt-1 text-xs text-ink-muted">
            You will see author, app, dates, annotations, and more.
          </p>
        </div>
      ) : null}

      {busy ? (
        <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-line bg-paper/70 px-4 py-10 text-sm text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Reading the file locally…
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {error}
            <button type="button" onClick={reset} className="ml-1 font-medium underline underline-offset-2">
              Try another file
            </button>
          </span>
        </div>
      ) : null}

      {result ? (
        <div className="mt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{result.name}</p>
              <p className="text-[11px] text-ink-muted">
                {formatBytes(result.size)} · {result.pages} page{result.pages === 1 ? '' : 's'}
              </p>
            </div>
            <button
              type="button"
              onClick={reset}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-ink-muted hover:bg-ink/5 hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Another
            </button>
          </div>

          <dl className="mt-3 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
            {[
              ['Title', result.title],
              ['Author', result.author],
              ['Created by', result.creator],
              ['PDF producer', result.producer],
              ['Subject', result.subject],
              ['Keywords', result.keywords],
              ['Created', result.created],
              ['Modified', result.modified],
            ]
              .filter(([, value]) => Boolean(value))
              .map(([label, value]) => (
                <div key={label as string} className="min-w-0">
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-ink-muted">{label}</dt>
                  <dd className="truncate text-ink-soft" title={value as string}>
                    {value}
                  </dd>
                </div>
              ))}
          </dl>

          <div className="mt-3 rounded-xl border border-line bg-paper/70 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
              <ShieldCheck className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
              {flags.length ? 'Worth checking before you share' : 'No common hidden extras found'}
            </p>
            {flags.length ? (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {flags.map((flag) => (
                  <li
                    key={flag}
                    className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] text-amber-900"
                  >
                    {flag}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                Metadata can still exist in less common fields. Use Clean PDF to strip the standard set
                before sending.
              </p>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Link
              href="/tools/clean-pdf"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-3 py-2.5 text-xs font-medium text-cream transition-colors hover:bg-ink-soft"
            >
              Clean this metadata
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/tools"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2.5 text-xs font-medium text-ink-soft transition-colors hover:border-ink/25 hover:text-ink"
            >
              Browse tools
            </Link>
          </div>
          <p className="mt-2 text-center text-[10px] text-ink-muted">
            Nothing was uploaded. This inspection used your device only.
          </p>
        </div>
      ) : null}
    </div>
  );
}
