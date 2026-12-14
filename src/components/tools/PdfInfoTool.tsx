'use client';

import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, type BadgeTone } from '@/components/ui';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { formatBytes } from '@/lib/format';
import { getPdfInfo, pdfInfoToJson, type PdfInfo, type PdfInfoCheckStatus } from '@/lib/pdf/info';
import { downloadBytes } from '@/lib/pdf/download';

const CHECK_BADGES: Record<PdfInfoCheckStatus, { tone: BadgeTone; text: string }> = {
  pass: { tone: 'mint', text: 'Pass' },
  warn: { tone: 'amber', text: 'Warn' },
  fail: { tone: 'rose', text: 'Fail' },
  unknown: { tone: 'neutral', text: 'Unknown' },
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-2 sm:grid-cols-[160px_1fr]">
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{value || '—'}</dd>
    </div>
  );
}

export function PdfInfoTool() {
  const single = useSinglePdf({ tolerant: true });
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const file = single.file;

  useEffect(() => {
    let cancelled = false;
    if (!file) {
      setInfo(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    getPdfInfo({ name: file.name, data: file.data })
      .then((result) => {
        if (!cancelled) setInfo(result);
      })
      .catch((caught) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'This PDF could not be read.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  async function copyJson() {
    if (!info) return;
    try {
      await navigator.clipboard.writeText(pdfInfoToJson(info));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copying was blocked by the browser. Select the details above instead.');
    }
  }

  const pageSizeSummary = info
    ? [...new Set(info.pageSizes.map((s) => `${s.width} × ${s.height} pt${s.rotation ? ` · ${s.rotation}°` : ''}`))].join(' · ')
    : '';

  return (
    <Card className="p-4 sm:p-6">
      {!file ? (
        <Dropzone
          onFiles={(files) => void single.addFiles(files)}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Read its version, pages, fonts, metadata, and embedded files — all locally, nothing uploaded."
        />
      ) : (
        <div className="space-y-5">
          <FileList
            items={[
              {
                id: file.id,
                name: file.name,
                size: file.size,
                data: file.data,
                meta: file.pages > 0 ? `${file.pages} ${file.pages === 1 ? 'page' : 'pages'}` : 'Reading details…',
              },
            ]}
            onRemove={() => single.clear()}
            showOrder={false}
            onReplace={(_id, next) => single.replace(next)}
          />

          {loading && (
            <p className="text-sm text-ink-muted" role="status">
              Reading document details…
            </p>
          )}

          {error && (
            <Alert tone="error">
              {error}
            </Alert>
          )}

          {info && (
            <div data-result-panel>
              <h1 className="mt-2 text-xl font-semibold tracking-tight text-ink">PDF details</h1>
              {info.encrypted && (
                <Alert tone="warning">
                  This PDF is password-protected. Page details below come from the unencrypted structure the reader exposes without the password;
                  fonts and attachments cannot be listed until it is unlocked.
                </Alert>
              )}
              {info.checks?.length ? (
                <section aria-label="Document checks" className="mt-4">
                  <h2 className="text-base font-semibold tracking-tight text-ink">Document checks</h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Exploratory local checks — a guide, not a PDF/A or PDF/UA validation. Text and image
                    findings are content-stream proxies (see each detail).
                  </p>
                  <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
                    {info.checks.map((check) => {
                      const badge = CHECK_BADGES[check.status] ?? CHECK_BADGES.unknown;
                      return (
                        <li key={check.id} className="flex items-start justify-between gap-3 px-4 py-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ink">{check.label}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{check.detail}</p>
                          </div>
                          <Badge tone={badge.tone} className="mt-0.5 shrink-0">
                            {badge.text}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}
              <dl className="mt-4 divide-y divide-line rounded-xl border border-line px-4">
                <Row label="File" value={`${info.fileName} · ${formatBytes(info.fileSize)}`} />
                <Row label="PDF version" value={info.pdfVersion} />
                <Row label="Pages" value={String(info.pageCount)} />
                <Row label="Page sizes" value={pageSizeSummary} />
                <Row label="Title" value={info.title} />
                <Row label="Author" value={info.author} />
                <Row label="Subject" value={info.subject} />
                <Row label="Keywords" value={info.keywords} />
                <Row label="Creator" value={info.creator} />
                <Row label="Producer" value={info.producer} />
                <Row label="Created" value={info.creationDate ?? ''} />
                <Row label="Modified" value={info.modificationDate ?? ''} />
                <Row label="Encrypted" value={info.encrypted ? 'Yes — password required to open' : 'No'} />
                <Row label="Fonts" value={info.fonts.join(', ')} />
                <Row
                  label="Forms"
                  value={info.hasForms ? 'Fillable form fields present' : 'No form fields'}
                />
                <Row label="Bookmarks" value={info.hasOutlines ? 'Outline present' : 'No outline'} />
                <Row
                  label="Attachments"
                  value={
                    info.attachments.length
                      ? info.attachments.map((a) => `${a.name} (${formatBytes(a.size)})`).join(', ')
                      : 'None'
                  }
                />
              </dl>
              <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="min-h-[44px]"
                  onClick={() =>
                    downloadBytes(
                      new TextEncoder().encode(pdfInfoToJson(info)),
                      `${info.fileName.replace(/\.pdf$/i, '')}-info.json`,
                      'application/json',
                    )
                  }
                >
                  Download result
                </Button>
                <Button type="button" size="sm" variant="outline" className="min-h-[44px]" onClick={copyJson}>
                  {copied ? 'Copied ✓' : 'Copy details as JSON'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading PDF…
        </p>
      ) : null}
    </Card>
  );
}
