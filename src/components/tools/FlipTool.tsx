'use client';

import { useState } from 'react';
import { FlipHorizontal2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Progress, RadioPill, SegmentedControl } from '@/components/ui';
import { FileSummary } from '@/components/tools/FileSummary';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useMultiPdf, useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { datedName, formatBytes, safeBaseName } from '@/lib/format';
import { MAX_BATCH_FILES, MAX_BATCH_TOTAL_BYTES, runBatch } from '@/lib/pdf/batch';
import { bytesToBlob, makeZip } from '@/lib/pdf/download';
import { PdfError } from '@/lib/pdf/errors';
import { flipPdf, type FlipAxis } from '@/lib/pdf/flip';

const AXIS_LABELS: Record<FlipAxis, string> = {
  horizontal: 'Horizontal',
  vertical: 'Vertical',
  both: 'Both',
};

export function FlipTool() {
  const single = useSinglePdf();
  const multi = useMultiPdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('flip');
  const [axis, setAxis] = useState<FlipAxis>('horizontal');
  const [batchMode, setBatchMode] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);

  const hasInput = batchMode ? multi.items.length > 0 : Boolean(single.file);
  const activeLoading = batchMode ? multi.loadingFile : single.loadingFile;
  const errorMessage = error ?? (batchMode ? multi.fileError : single.fileError);

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function addBatchFiles(files: File[]) {
    reset();
    setBatchNotice(null);
    const room = MAX_BATCH_FILES - multi.items.length;
    if (room <= 0) {
      setBatchNotice(
        `Batch is limited to ${MAX_BATCH_FILES} files. Remove a file to add another.`,
      );
      return;
    }
    const accepted: File[] = [];
    let totalBytes = multi.items.reduce((sum, item) => sum + item.size, 0);
    let skipped = 0;
    for (const candidate of files) {
      if (accepted.length >= room || totalBytes + candidate.size > MAX_BATCH_TOTAL_BYTES) {
        skipped += 1;
        continue;
      }
      accepted.push(candidate);
      totalBytes += candidate.size;
    }
    if (skipped > 0) {
      setBatchNotice(
        `Batch holds up to ${MAX_BATCH_FILES} files and ${formatBytes(
          MAX_BATCH_TOTAL_BYTES,
        )} total. ${skipped} ${skipped === 1 ? 'file was' : 'files were'} not added.`,
      );
    }
    if (accepted.length) void multi.addFiles(accepted);
  }

  function removeBatchFile(id: string) {
    reset();
    setBatchNotice(null);
    multi.remove(id);
  }

  function toggleBatchMode(next: boolean) {
    setBatchMode(next);
    reset();
    setBatchNotice(null);
  }

  function startOver() {
    reset();
    single.clear();
    multi.clear();
    setBatchNotice(null);
  }

  async function flipBatch() {
    if (!multi.items.length) return;
    const items = multi.items;
    const chosenAxis = axis;
    multi.setFileError(null);

    await run('flip', async () => {
      const result = await runBatch(
        items,
        async (item) => {
          const bytes = await flipPdf(item, { axis: chosenAxis });
          return [{ name: `${safeBaseName(item.name)}-flipped.pdf`, data: bytes }];
        },
        {
          onProgress: (event) => {
            if (event.itemProgress) {
              const { done, total, label } = event.itemProgress;
              const fraction = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
              setProgress({
                done: event.index + fraction,
                total: event.totalItems,
                label:
                  label ??
                  `File ${event.index + 1} of ${event.totalItems}: ${event.currentName ?? ''}`,
              });
            } else if (event.currentName) {
              setProgress({
                done: event.completed,
                total: event.totalItems,
                label: `File ${event.index + 1} of ${event.totalItems}: ${event.currentName}`,
              });
            } else {
              setProgress({
                done: event.completed,
                total: event.totalItems,
                label: `Working… ${event.completed} of ${event.totalItems}`,
              });
            }
          },
        },
      );

      if (!result.outputs.length) {
        const detail = result.failures
          .map((failure) => `${failure.name}: ${failure.message}`)
          .join('; ');
        throw new PdfError(`No files could be processed. ${detail}`, 'invalid');
      }

      setProgress({ done: 0, total: 100, label: 'Creating ZIP…' });
      const zip = await makeZip(result.outputs, (percent) => {
        const rounded = Math.round(percent);
        setProgress({ done: rounded, total: 100, label: `Creating ZIP… ${rounded}%` });
      });

      const failedNames = result.failures.map((failure) => failure.name).join(', ');
      return {
        name: datedName('flip-batch', 'zip'),
        blob: zip,
        meta: `${result.succeeded} of ${items.length} ${
          items.length === 1 ? 'file' : 'files'
        } processed${result.failures.length ? ` · failed: ${failedNames}` : ''} · ${AXIS_LABELS[chosenAxis].toLowerCase()} flip · ${formatBytes(
          zip.size,
        )} ZIP`,
        note: result.failures.length
          ? `Files that could not be processed: ${result.failures
              .map((failure) => `${failure.name} (${failure.message})`)
              .join(' · ')}`
          : `All ${items.length} files were flipped ${AXIS_LABELS[chosenAxis].toLowerCase()} one at a time in this tab. Pages are re-laid-out as embedded content on new same-size pages and mirrored. Text remains in the files, but editing tools may treat flipped text specially.`,
      };
    });
  }

  async function flip() {
    if (batchMode) {
      await flipBatch();
      return;
    }
    if (!single.file) return;
    const file = single.file;
    const chosenAxis = axis;
    single.setFileError(null);

    await run('flip', async () => {
      const bytes = await flipPdf({ name: file.name, data: file.data }, { axis: chosenAxis });
      return {
        name: `${safeBaseName(file.name)}-flipped.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${AXIS_LABELS[chosenAxis].toLowerCase()} flip · ${formatBytes(bytes.byteLength)}`,
        note: 'Pages are re-laid-out as embedded content on new same-size pages and mirrored. Text remains in the file, but editing tools may treat flipped text specially.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      <div className="mb-5">
        <Checkbox
          label="Batch (multiple files)"
          description={`Flip several PDFs with the same direction, one at a time, and download one ZIP. Up to ${MAX_BATCH_FILES} files.`}
          checked={batchMode}
          disabled={busy}
          onChange={(event) => toggleBatchMode(event.target.checked)}
        />
      </div>

      {!hasInput ? (
        batchMode ? (
          <Dropzone
            onFiles={addBatchFiles}
            accept="application/pdf,.pdf"
            multiple
            title="Drop PDFs here"
            hint="Mirror every page left-right, top-bottom, or both. Everything happens in this tab and downloads as one ZIP."
            disabled={busy}
          />
        ) : (
          <Dropzone
            onFiles={addFiles}
            accept="application/pdf,.pdf"
            multiple={false}
            title="Drop one PDF here"
            hint="Mirror every page left-right, top-bottom, or both. Everything happens in this tab."
            disabled={busy}
          />
        )
      ) : (
        <div className="space-y-5">
          {batchMode ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink">
                {multi.items.length} {multi.items.length === 1 ? 'file' : 'files'},{' '}
                {formatBytes(multi.totalBytes)} total
              </p>
              <div className="space-y-2">
                {multi.items.map((item) => (
                  <FileSummary
                    key={item.id}
                    name={item.name}
                    size={item.size}
                    meta={`${item.pages} ${item.pages === 1 ? 'page' : 'pages'}`}
                    onRemove={() => removeBatchFile(item.id)}
                    disabled={busy}
                  />
                ))}
              </div>
              {multi.items.length < MAX_BATCH_FILES ? (
                <Dropzone
                  onFiles={addBatchFiles}
                  accept="application/pdf,.pdf"
                  multiple
                  compact
                  title="Add more PDFs"
                  hint={`Up to ${MAX_BATCH_FILES} files at a time.`}
                  disabled={busy || multi.loadingFile}
                />
              ) : null}
              {batchNotice ? <Alert tone="warning">{batchNotice}</Alert> : null}
            </div>
          ) : single.file ? (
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
          ) : null}

          <Field label="Flip direction">
            <SegmentedControl label="Flip direction" className="[&>label]:min-h-[44px]">
              <RadioPill
                name="flip-axis"
                value="horizontal"
                checked={axis === 'horizontal'}
                onChange={() => setAxis('horizontal')}
              >
                Horizontal
              </RadioPill>
              <RadioPill
                name="flip-axis"
                value="vertical"
                checked={axis === 'vertical'}
                onChange={() => setAxis('vertical')}
              >
                Vertical
              </RadioPill>
              <RadioPill name="flip-axis" value="both" checked={axis === 'both'} onChange={() => setAxis('both')}>
                Both
              </RadioPill>
            </SegmentedControl>
          </Field>

          <Alert tone="info">
            Flipping mirrors each page — it does not rotate it. Pages are re-laid-out on new
            same-size pages, so the text remains in the file but editing tools may treat flipped
            text specially.
          </Alert>
        </div>
      )}

      {activeLoading ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading PDF…
        </p>
      ) : null}

      {progress ? (
        <div className="mt-4">
          <Progress
            value={progress.total ? (progress.done / progress.total) * 100 : 0}
            label={progress.label}
          />
        </div>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="flip" /> : null}

      <RunBar
        label={
          batchMode
            ? `Flip ${multi.items.length} ${multi.items.length === 1 ? 'file' : 'files'} as ZIP`
            : 'Flip pages'
        }
        onRun={flip}
        disabled={
          batchMode ? !multi.items.length || multi.loadingFile : !single.file || single.loadingFile
        }
        busy={busy}
        icon={<FlipHorizontal2 className="h-4 w-4" aria-hidden="true" />}
        note={
          batchMode
            ? multi.items.length
              ? `${multi.items.length} ${multi.items.length === 1 ? 'file' : 'files'} · ${formatBytes(multi.totalBytes)} total · processed one at a time, downloaded as one ZIP.`
              : 'Add PDFs to flip them together as one ZIP.'
            : 'Pages are mirrored into a new copy in your browser. Your original file is untouched.'
        }
      />
    </Card>
  );
}
