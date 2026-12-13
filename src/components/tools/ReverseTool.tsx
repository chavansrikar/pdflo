'use client';

import { ArrowDownUp } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { reversePdfPages } from '@/lib/pdf/advanced';

export function ReverseTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('reverse-pages');
  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function reverse() {
    if (!single.file) return;
    const file = single.file;
    single.setFileError(null);

    await run('reverse', async () => {
      const bytes = await reversePdfPages(file);
      return {
        name: `${safeBaseName(file.name)}-reversed.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} pages reversed · ${formatBytes(bytes.byteLength)}`,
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
          hint="Flip the order of every page — the last page becomes the first. No pages are re-rendered."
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
          <p className="rounded-lg border border-line bg-cream/70 px-3 py-2.5 text-xs leading-relaxed text-ink-muted">
            Oldest page becomes the last page. Bookmarks and interactive forms may not survive a
            page-order rebuild; visible content is preserved exactly.
          </p>
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">Reading PDF…</p>
      ) : null}
      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="reverse-pages" /> : null}

      <RunBar
        label="Reverse pages"
        onRun={reverse}
        disabled={!single.file || single.loadingFile || (single.file?.pages ?? 0) < 2}
        busy={busy}
        icon={<ArrowDownUp className="h-4 w-4" aria-hidden="true" />}
        note={single.file && single.file.pages < 2 ? 'Add a PDF with at least two pages.' : 'Pages are copied, not re-encoded.'}
      />
    </Card>
  );
}
