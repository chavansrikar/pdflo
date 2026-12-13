'use client';

import { Contrast } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Progress } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { grayscalePdf } from '@/lib/pdf/render';

export function GrayscaleTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('grayscale');
  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function convert() {
    if (!single.file) return;
    const file = single.file;
    single.setFileError(null);

    await run('grayscale', async () => {
      const bytes = await grayscalePdf(file, (done, total) =>
        setProgress({ done, total, label: `Converting page ${done} of ${total}…` }),
      );
      return {
        name: `${safeBaseName(file.name)}-grayscale.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: 'Pages were rebuilt as grayscale JPEGs, so text is no longer selectable. Keep the original for archives.',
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
          hint="Turn a colour scan or photo-heavy document into a clean grayscale PDF. Pages are processed one at a time."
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
            Each page is rendered, converted to grayscale, and rebuilt. This makes scans cheaper to
            print and easier to read, but it removes selectable text.
          </p>
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">Reading PDF…</p>
      ) : null}

      {progress ? (
        <div className="mt-4">
          <Progress value={progress.total ? (progress.done / progress.total) * 100 : 0} label={progress.label} />
        </div>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="grayscale" /> : null}

      <RunBar
        label="Convert to grayscale"
        onRun={convert}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<Contrast className="h-4 w-4" aria-hidden="true" />}
        note="Processed locally, page by page. Your original is never changed."
      />
    </Card>
  );
}
