'use client';

import { useState, type ReactNode } from 'react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Card, Progress } from '@/components/ui';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useMultiPdf, useSinglePdf, type PdfItem } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { datedName, formatBytes } from '@/lib/format';
import {
  MAX_BATCH_FILES,
  MAX_BATCH_TOTAL_BYTES,
  runBatch,
  toolResultToNamedBytes,
} from '@/lib/pdf/batch';
import { makeZip } from '@/lib/pdf/download';
import { PdfError } from '@/lib/pdf/errors';
import type { ToolResult } from '@/types/pdf';

export function SimplePdfTool({
  tool,
  dropTitle,
  dropHint,
  runLabel,
  runNote,
  disabled = false,
  allowEncrypted = false,
  batch = false,
  children,
  action,
  onReset,
}: {
  tool: string;
  dropTitle?: string;
  dropHint?: string;
  runLabel: string | ((file: PdfItem) => string);
  runNote?: ReactNode | ((file: PdfItem) => ReactNode);
  disabled?: boolean;
  allowEncrypted?: boolean;
  /**
   * Batch mode: accept up to {@link MAX_BATCH_FILES} PDFs, run the same
   * `action` over each one sequentially, and download a single ZIP. Options
   * in `children` are shared by every file, so only enable this for tools
   * whose settings do not differ per file.
   */
  batch?: boolean;
  children?: ReactNode | ((file: PdfItem) => ReactNode);
  action: (
    file: PdfItem,
    progress: (done: number, total: number, label?: string) => void,
  ) => Promise<ToolResult>;
  onReset?: () => void;
}) {
  const pdf = useSinglePdf({ allowEncrypted });
  const multi = useMultiPdf();
  const runner = useTaskRunner(tool);
  const file = pdf.file;
  const batchItems = multi.items;
  const [batchNotice, setBatchNotice] = useState<string | null>(null);

  const effectiveDropTitle =
    dropTitle ?? (batch ? 'Drop PDFs here' : 'Drop one PDF here');
  const effectiveDropHint =
    dropHint ??
    (batch
      ? 'Processed one at a time in this tab and downloaded as one ZIP. Nothing is uploaded.'
      : 'The file is read from your device and processed in this tab. Nothing is uploaded.');

  async function run() {
    if (batch) {
      await runAsBatch();
      return;
    }
    if (!file) return;
    await runner.run(tool, () =>
      action(file, (done, total, label) => runner.setProgress({ done, total, label })),
    );
  }

  async function runAsBatch() {
    if (!batchItems.length) return;
    const items = batchItems;
    await runner.run(tool, async () => {
      const result = await runBatch(
        items,
        async (item, _index, reportProgress) => {
          const toolResult = await action(item, reportProgress);
          return toolResultToNamedBytes(toolResult);
        },
        {
          onProgress: (event) => {
            if (event.itemProgress) {
              const { done, total, label } = event.itemProgress;
              const fraction = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
              runner.setProgress({
                done: event.index + fraction,
                total: event.totalItems,
                label:
                  label ??
                  `File ${event.index + 1} of ${event.totalItems}: ${event.currentName ?? ''}`,
              });
            } else if (event.currentName) {
              runner.setProgress({
                done: event.completed,
                total: event.totalItems,
                label: `File ${event.index + 1} of ${event.totalItems}: ${event.currentName}`,
              });
            } else {
              runner.setProgress({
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

      runner.setProgress({ done: 0, total: 100, label: 'Creating ZIP…' });
      const zip = await makeZip(result.outputs, (percent) => {
        const rounded = Math.round(percent);
        runner.setProgress({ done: rounded, total: 100, label: `Creating ZIP… ${rounded}%` });
      });

      const failedNames = result.failures.map((failure) => failure.name).join(', ');
      return {
        name: datedName(`${tool}-batch`, 'zip'),
        blob: zip,
        meta: `${result.succeeded} of ${items.length} ${
          items.length === 1 ? 'file' : 'files'
        } processed${result.failures.length ? ` · failed: ${failedNames}` : ''} · ${formatBytes(
          zip.size,
        )} ZIP`,
        note: result.failures.length
          ? `Files that could not be processed: ${result.failures
              .map((failure) => `${failure.name} (${failure.message})`)
              .join(' · ')}`
          : `All ${items.length} files were processed one at a time in this tab.`,
      };
    });
  }

  function addBatchFiles(files: File[]) {
    runner.reset();
    setBatchNotice(null);
    const room = MAX_BATCH_FILES - batchItems.length;
    if (room <= 0) {
      setBatchNotice(
        `Batch is limited to ${MAX_BATCH_FILES} files. Remove a file to add another.`,
      );
      return;
    }
    const accepted: File[] = [];
    let totalBytes = batchItems.reduce((sum, item) => sum + item.size, 0);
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
    runner.reset();
    setBatchNotice(null);
    multi.remove(id);
  }

  function reset() {
    runner.reset();
    pdf.clear();
    multi.clear();
    setBatchNotice(null);
    onReset?.();
  }

  const activeFile = batch ? (batchItems[0] ?? null) : file;
  const error = runner.error ?? (batch ? multi.fileError : pdf.fileError);
  const loadingFile = batch ? multi.loadingFile : pdf.loadingFile;
  const label =
    typeof runLabel === 'function'
      ? activeFile
        ? runLabel(activeFile)
        : 'Choose a PDF'
      : runLabel;
  const note =
    typeof runNote === 'function' ? (activeFile ? runNote(activeFile) : undefined) : runNote;

  return (
    <Card className="p-4 sm:p-6">
      {batch ? (
        batchItems.length ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-ink">
              {batchItems.length} {batchItems.length === 1 ? 'file' : 'files'},{' '}
              {formatBytes(batchItems.reduce((sum, item) => sum + item.size, 0))} total
            </p>
            <div className="space-y-2">
              {batchItems.map((item) => (
                <FileSummary
                  key={item.id}
                  name={item.name}
                  size={item.size}
                  meta={item.pages > 0 ? `${item.pages} ${item.pages === 1 ? 'page' : 'pages'}` : 'Encrypted PDF'}
                  onRemove={() => removeBatchFile(item.id)}
                  disabled={runner.busy}
                />
              ))}
            </div>
            {batchItems.length < MAX_BATCH_FILES ? (
              <Dropzone
                onFiles={addBatchFiles}
                accept="application/pdf,.pdf"
                multiple
                compact
                title="Add more PDFs"
                hint={`Up to ${MAX_BATCH_FILES} files at a time.`}
                disabled={runner.busy || multi.loadingFile}
              />
            ) : null}
          </div>
        ) : (
          <Dropzone
            onFiles={addBatchFiles}
            accept="application/pdf,.pdf"
            multiple
            title={effectiveDropTitle}
            hint={effectiveDropHint}
            disabled={runner.busy}
          />
        )
      ) : !file ? (
        <Dropzone
          onFiles={(files) => {
            runner.reset();
            void pdf.addFiles(files);
          }}
          accept="application/pdf,.pdf"
          multiple={false}
          title={effectiveDropTitle}
          hint={effectiveDropHint}
          disabled={runner.busy}
        />
      ) : (
        <FileSummary
          name={file.name}
          size={file.size}
          meta={file.pages > 0 ? `${file.pages} ${file.pages === 1 ? 'page' : 'pages'}` : 'Encrypted PDF'}
          onRemove={reset}
          disabled={runner.busy}
        />
      )}

      {batch ? (
        <p className="mt-3 text-xs text-ink-muted">
          Batch: up to {MAX_BATCH_FILES} files · {formatBytes(MAX_BATCH_TOTAL_BYTES)} total ·
          processed one at a time, downloaded as one ZIP.
        </p>
      ) : null}

      {batch && batchNotice ? (
        <Alert tone="warning" className="mt-4">
          {batchNotice}
        </Alert>
      ) : null}

      {activeFile && children ? (
        <div className="mt-5">{typeof children === 'function' ? children(activeFile) : children}</div>
      ) : null}

      {loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading the PDF…
        </p>
      ) : null}

      {runner.progress ? (
        <div className="mt-4">
          <Progress
            value={runner.progress.total > 0 ? (runner.progress.done / runner.progress.total) * 100 : 0}
            label={
              runner.progress.label ??
              `Working… ${runner.progress.done} of ${runner.progress.total}`
            }
          />
        </div>
      ) : null}

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {runner.result ? (
        <ResultPanel result={runner.result} onReset={reset} tool={tool} />
      ) : null}

      <RunBar
        label={label}
        onRun={run}
        disabled={batch ? !batchItems.length || disabled || loadingFile : !file || disabled}
        busy={runner.busy}
        note={note}
      />
    </Card>
  );
}
