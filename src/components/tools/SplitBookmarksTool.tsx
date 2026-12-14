'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Loader2, Scissors } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { friendlyError } from '@/lib/pdf/errors';
import {
  NO_BOOKMARKS_MESSAGE,
  outlineToRanges,
  readBookmarks,
  splitByBookmarks,
  type Bookmark as BookmarkEntry,
} from '@/lib/pdf/bookmarks';

export function SplitBookmarksTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('split-by-bookmarks');
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const file = single.file;

  useEffect(() => {
    if (!file) {
      setBookmarks(null);
      setScanError(null);
      setScanning(false);
      return;
    }
    let cancelled = false;
    setScanning(true);
    setBookmarks(null);
    setScanError(null);

    void readBookmarks({ name: file.name, data: file.data })
      .then((found) => {
        if (!cancelled) setBookmarks(found);
      })
      .catch((caught) => {
        if (!cancelled) setScanError(friendlyError(caught));
      })
      .finally(() => {
        if (!cancelled) setScanning(false);
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  const ranges = useMemo(
    () => (bookmarks && file ? outlineToRanges(bookmarks, file.pages) : []),
    [bookmarks, file],
  );

  const errorMessage = error ?? single.fileError;
  const hasBookmarks = Boolean(bookmarks?.length);

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function split() {
    if (!file || !ranges.length) return;
    single.setFileError(null);
    const current = file;

    await run('split-by-bookmarks', async () => {
      const { files } = await splitByBookmarks(current);
      const totalBytes = files.reduce((sum, part) => sum + part.bytes.byteLength, 0);
      return {
        name: `${safeBaseName(current.name)}-by-bookmarks.zip`,
        outputs: files.map((part) => ({
          name: part.name,
          data: part.bytes,
          mime: 'application/pdf',
        })),
        outputMode: 'zip' as const,
        meta: `${files.length} ${files.length === 1 ? 'PDF' : 'PDFs'} · ${formatBytes(totalBytes)}`,
        note: 'The ZIP is ready when you download. Individual PDFs are also listed below.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="A PDF with bookmarks (an outline) to split into one file per bookmark. Nothing is uploaded — it stays in this tab."
          disabled={busy}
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
                meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'}`,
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
              Scanning bookmarks…
            </p>
          ) : null}

          {!scanning && scanError ? <Alert tone="error">{scanError}</Alert> : null}

          {!scanning && !scanError && bookmarks && !bookmarks.length ? (
            <Alert tone="error">{NO_BOOKMARKS_MESSAGE}</Alert>
          ) : null}

          {!scanning && !scanError && hasBookmarks ? (
            <div className="rounded-xl border border-line bg-white p-4">
              <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
                <Bookmark className="h-4 w-4 text-mint-700" aria-hidden="true" />
                {bookmarks!.length} {bookmarks!.length === 1 ? 'bookmark' : 'bookmarks'} found
                {ranges.length !== bookmarks!.length
                  ? ` · ${ranges.length} ${ranges.length === 1 ? 'PDF' : 'PDFs'} to create`
                  : ''}
              </p>
              <ol className="mt-3 max-h-64 space-y-1 overflow-y-auto pr-1">
                {bookmarks!.map((bookmark, index) => (
                  <li
                    key={`${bookmark.page}-${index}`}
                    className="flex items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 text-sm odd:bg-cream/60"
                  >
                    <span className="min-w-0 truncate text-ink-soft" title={bookmark.title}>
                      {bookmark.title}
                    </span>
                    <span className="shrink-0 text-xs text-ink-muted">Page {bookmark.page}</span>
                  </li>
                ))}
              </ol>
              {ranges.length ? (
                <p className="mt-3 text-xs text-ink-muted">
                  Creates {ranges.length} {ranges.length === 1 ? 'PDF' : 'PDFs'}: each part runs
                  from its bookmark to the page before the next one.
                </p>
              ) : null}
              {ranges[0] && ranges[0].from > 1 ? (
                <p className="mt-1 text-xs text-ink-muted">
                  Pages 1–{ranges[0].from - 1} come before the first bookmark, so they are not
                  included in any part.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading the PDF…
        </p>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="split-by-bookmarks" /> : null}

      <RunBar
        label={
          ranges.length
            ? `Split into ${ranges.length} ${ranges.length === 1 ? 'file' : 'files'}`
            : 'Split by bookmarks'
        }
        onRun={split}
        disabled={!file || scanning || !ranges.length}
        busy={busy}
        icon={<Scissors className="h-4 w-4" aria-hidden="true" />}
        note="Pages are copied, not re-rendered. Quality is unchanged."
      />

      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        Results arrive as a ZIP with one PDF per bookmark. Your original file is never modified.
      </p>
    </Card>
  );
}
