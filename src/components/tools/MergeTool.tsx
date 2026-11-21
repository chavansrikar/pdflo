'use client';

import { Combine, Plus } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useMultiPdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { datedName, formatBytes } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { MAX_FILES } from '@/lib/pdf/errors';
import { mergePdfs } from '@/lib/pdf/merge';

export function MergeTool() {
  const multi = useMultiPdf();
  const { busy, error, result, run, reset } = useTaskRunner('merge');

  const totalPages = multi.items.reduce((sum, item) => sum + item.pages, 0);
  const totalSize = multi.items.reduce((sum, item) => sum + item.size, 0);
  const errorMessage = error ?? multi.fileError;

  function addFiles(files: File[]) {
    reset();
    const room = MAX_FILES - multi.items.length;
    if (room <= 0) {
      multi.setFileError(`You can merge up to ${MAX_FILES} PDFs at once.`);
      return;
    }
    void multi.addFiles(files.slice(0, room));
  }

  function removeFile(id: string) {
    reset();
    multi.remove(id);
  }

  function moveFile(index: number, direction: -1 | 1) {
    reset();
    multi.move(index, direction);
  }

  function startOver() {
    reset();
    multi.clear();
  }

  async function merge() {
    multi.setFileError(null);
    await run('merge', async () => {
      const bytes = await mergePdfs(multi.items.map(({ name, data }) => ({ name, data })));
      return {
        name: datedName('merged', 'pdf'),
        blob: bytesToBlob(bytes),
        meta: `${totalPages} pages · ${formatBytes(bytes.byteLength)}`,
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6">
      {!multi.items.length ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple
          title="Drop your PDFs here"
          hint="Two or more PDFs. Use the arrows after adding files to set the final order."
          disabled={busy}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-ink">
                {multi.items.length} {multi.items.length === 1 ? 'file' : 'files'}, in this order
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {totalPages} pages · {formatBytes(totalSize)} total
              </p>
            </div>
            {multi.items.length > 1 ? (
              <span className="rounded-full border border-line bg-cream px-2.5 py-1 text-[11px] text-ink-muted">
                Top file goes first
              </span>
            ) : null}
          </div>

          <FileList
            items={multi.items.map((item) => ({
              id: item.id,
              name: item.name,
              size: item.size,
              meta: `${item.pages} ${item.pages === 1 ? 'page' : 'pages'}`,
            }))}
            onRemove={removeFile}
            onMove={moveFile}
            disabled={busy}
          />

          {multi.items.length < MAX_FILES ? (
            <Dropzone
              onFiles={addFiles}
              accept="application/pdf,.pdf"
              multiple
              compact
              title="Add more PDFs"
              hint={`Merge up to ${MAX_FILES} files at once.`}
              disabled={busy || multi.loadingFile}
            />
          ) : null}
        </div>
      )}

      {multi.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading {multi.items.length ? 'more ' : ''}PDFs…
        </p>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="merge" /> : null}

      <RunBar
        label={multi.items.length > 1 ? `Merge ${multi.items.length} PDFs` : 'Merge PDFs'}
        onRun={merge}
        disabled={multi.items.length < 2 || multi.loadingFile}
        busy={busy}
        icon={<Combine className="h-4 w-4" aria-hidden="true" />}
        note={
          multi.items.length < 2 ? (
            'Add at least two PDFs to merge.'
          ) : (
            <>
              Pages are copied, not re-encoded. {formatBytes(totalSize)} stays on your device.
            </>
          )
        }
      />

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <Plus className="h-3 w-3" aria-hidden="true" />
        Need to remove pages first?{' '}
        <a href="/tools/organize-pdf" className="underline decoration-line underline-offset-4 hover:text-ink">
          Organize the PDF
        </a>{' '}
        before merging.
      </p>
    </Card>
  );
}
