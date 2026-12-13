'use client';

import { useEffect, useState } from 'react';
import { Eraser, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { findBlankPages, removeBlankPages } from '@/lib/pdf/advanced';

export function RemoveBlankPagesTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('remove-blank-pages');
  const [blanks, setBlanks] = useState<number[]>([]);
  const [failedPages, setFailedPages] = useState<number[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);

  useEffect(() => {
    if (!single.file) {
      setBlanks([]);
      setFailedPages([]);
      setScanError(null);
      setSelected([]);
      return;
    }
    let cancelled = false;
    setScanning(true);
    setScanProgress(0);
    setBlanks([]);
    setFailedPages([]);
    setScanError(null);
    setSelected([]);

    void findBlankPages(single.file.data, (done, total) => {
      if (!cancelled) setScanProgress(Math.round((done / total) * 100));
    })
      .then(({ blankPages, failedPages: pagesFailed }) => {
        if (cancelled) return;
        setBlanks(blankPages);
        setFailedPages(pagesFailed);
        setSelected(blankPages);
      })
      .catch(() => {
        if (cancelled) return;
        setBlanks([]);
        setFailedPages([]);
        setScanError(
          'This PDF could not be scanned for blank pages. It may be password-protected or damaged, so no pages were checked.',
        );
      })
      .finally(() => {
        if (!cancelled) setScanning(false);
      });

    return () => {
      cancelled = true;
    };
  }, [single.file]);

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  function toggle(page: number) {
    setSelected((current) =>
      current.includes(page) ? current.filter((item) => item !== page) : [...current, page].sort((a, b) => a - b),
    );
  }

  async function remove() {
    if (!single.file || !selected.length) return;
    const file = single.file;
    single.setFileError(null);

    await run('remove-blank-pages', async () => {
      const bytes = await removeBlankPages(file, selected);
      return {
        name: `${safeBaseName(file.name)}-no-blank-pages.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${selected.length} blank ${selected.length === 1 ? 'page' : 'pages'} removed · ${formatBytes(bytes.byteLength)}`,
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!single.file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="We scan each page locally for blank scans and empty exports, then let you choose which to remove."
          disabled={busy}
        />
      ) : (
        <div className="space-y-5">
          <FileList
            items={[
              {
                id: single.file.id,
                name: single.file.name,
                size: single.file.size,
                data: single.file.data,
                meta: `${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'}`,
              },
            ]}
            onRemove={startOver}
            showOrder={false}
            disabled={busy}
            onReplace={(_id, next) => {
              reset();
              single.replace(next);
            }}
          />

          {scanning ? (
            <p className="flex items-center gap-2 text-xs text-ink-muted" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Scanning pages locally… {scanProgress}%
            </p>
          ) : null}

          {!scanning && scanError ? <Alert tone="error">{scanError}</Alert> : null}

          {!scanning && !scanError && failedPages.length ? (
            <Alert tone="warning">
              {failedPages.length}{' '}
              {failedPages.length === 1 ? 'page' : 'pages'} could not be checked (
              {failedPages.map((page) => `page ${page + 1}`).join(', ')}). Those{' '}
              {failedPages.length === 1 ? 'page is' : 'pages are'} not included below, and the
              blanks found are only for the pages that scanned successfully. Check the failed{' '}
              {failedPages.length === 1 ? 'page' : 'pages'} manually before removing anything.
            </Alert>
          ) : null}

          {!scanning && blanks.length ? (
            <div className="rounded-xl border border-line bg-white p-4">
              <p className="text-sm font-medium text-ink">
                {blanks.length} blank {blanks.length === 1 ? 'page' : 'pages'} found
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Uncheck any page you want to keep. Rendering happens in this tab; nothing is uploaded.
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Pages are listed by number rather than shown as thumbnails — check the page numbers
                against your PDF before removing, in case the scan misjudged a very faint page.
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {blanks.map((page) => (
                  <label key={page} className="flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-cream/50 px-2.5 text-xs text-ink-soft">
                    <input
                      type="checkbox"
                      checked={selected.includes(page)}
                      onChange={() => toggle(page)}
                      aria-label={`Remove page ${page + 1}`}
                      className="h-4 w-4 accent-mint-600"
                    />
                    Page {page + 1}
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {!scanning && !scanError && !failedPages.length && !blanks.length ? (
            <Alert tone="info">
              No blank pages detected. Every page has visible ink or an image.
            </Alert>
          ) : null}

          <p className="rounded-lg border border-line bg-cream/70 px-3 py-2.5 text-xs leading-relaxed text-ink-muted">
            Each page is rendered at low resolution and checked for non-white pixels: a page counts
            as blank when no pixel is darker than 245 out of 255 in any channel. Very faint
            watermarks or off-white backgrounds may count as content.
          </p>
        </div>
      )}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="remove-blank-pages" /> : null}

      <RunBar
        label={`Remove ${selected.length || ''} blank ${selected.length === 1 ? 'page' : 'pages'}`.trim()}
        onRun={remove}
        disabled={!single.file || scanning || !selected.length}
        busy={busy}
        icon={<Eraser className="h-4 w-4" aria-hidden="true" />}
        note="Pages are removed by copying the others, so quality is unchanged."
      />
    </Card>
  );
}
