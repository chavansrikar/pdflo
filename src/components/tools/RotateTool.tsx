'use client';

import { useMemo, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Input, Progress, RadioPill, SegmentedControl } from '@/components/ui';
import { FileSummary } from '@/components/tools/FileSummary';
import { PageThumbnailPicker } from '@/components/tools/PageThumbnailPicker';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useMultiPdf, useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { datedName, formatBytes, safeBaseName } from '@/lib/format';
import { MAX_BATCH_FILES, MAX_BATCH_TOTAL_BYTES, runBatch } from '@/lib/pdf/batch';
import { bytesToBlob, makeZip } from '@/lib/pdf/download';
import { PdfError } from '@/lib/pdf/errors';
import { formatPageIndices, parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { rotatePdf } from '@/lib/pdf/transform';

type Rotation = 90 | 180 | 270;
type Target = 'all' | 'selected';

export function RotateTool() {
  const single = useSinglePdf();
  const multi = useMultiPdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('rotate');
  const [rotation, setRotation] = useState<Rotation>(90);
  const [target, setTarget] = useState<Target>('all');
  const [pageInput, setPageInput] = useState('1-');
  const [batchMode, setBatchMode] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);

  const selection = useMemo(() => {
    if (!single.file) return null;
    if (target === 'all') {
      return { pages: 'all' as const, count: single.file.pages, error: null };
    }
    const trimmed = pageInput.trim();
    if (!trimmed) {
      return { pages: [] as number[], count: 0, error: null };
    }
    try {
      const pages = rangesToPageIndices(parsePageRanges(trimmed, single.file.pages));
      return { pages, count: pages.length, error: null };
    } catch (caught) {
      return {
        pages: [] as number[],
        count: 0,
        error: caught instanceof Error ? caught.message : 'Check the page numbers.',
      };
    }
  }, [single.file, target, pageInput]);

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

  async function rotateBatch() {
    if (!multi.items.length) return;
    const items = multi.items;
    const chosenRotation = rotation;
    multi.setFileError(null);

    await run('rotate', async () => {
      const result = await runBatch(
        items,
        async (item) => {
          const bytes = await rotatePdf(item, 'all', chosenRotation);
          return [{ name: `${safeBaseName(item.name)}-rotated.pdf`, data: bytes }];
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
      const batchDirectionLabel = chosenRotation === 270 ? 'counter-clockwise' : 'clockwise';
      return {
        name: datedName('rotate-batch', 'zip'),
        blob: zip,
        meta: `${result.succeeded} of ${items.length} ${
          items.length === 1 ? 'file' : 'files'
        } processed${result.failures.length ? ` · failed: ${failedNames}` : ''} · ${chosenRotation}° · ${formatBytes(
          zip.size,
        )} ZIP`,
        note: result.failures.length
          ? `Files that could not be processed: ${result.failures
              .map((failure) => `${failure.name} (${failure.message})`)
              .join(' · ')}`
          : `All ${items.length} files were rotated ${chosenRotation}° ${batchDirectionLabel} on every page, one at a time in this tab. Per-page selection is not available in batch mode — use single mode to rotate chosen pages.`,
      };
    });
  }

  function togglePage(index: number) {
    if (!selection || selection.pages === 'all') return;
    const current = selection.pages;
    const next = current.includes(index)
      ? current.filter((page) => page !== index)
      : [...current, index];
    setPageInput(formatPageIndices(next));
  }

  function selectAllPages() {
    if (!single.file) return;
    setPageInput(
      formatPageIndices(Array.from({ length: single.file.pages }, (_, index) => index)),
    );
  }

  function clearPages() {
    setPageInput('');
  }

  async function rotate() {
    if (batchMode) {
      await rotateBatch();
      return;
    }
    if (!single.file || !selection || selection.error || selection.count === 0) return;
    const file = single.file;
    const pages = selection.pages;
    single.setFileError(null);

    await run('rotate', async () => {
      const bytes = await rotatePdf(file, pages, rotation);
      return {
        name: `${safeBaseName(file.name)}-rotated.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${selection.count} ${selection.count === 1 ? 'page' : 'pages'} · ${rotation}° · ${formatBytes(bytes.byteLength)}`,
      };
    });
  }

  const directionLabel = rotation === 270 ? 'counter-clockwise' : 'clockwise';

  return (
    <Card
      className="p-4 sm:p-6"
      data-has-result={result ? 'true' : undefined}
    >
      <div className="mb-5">
        <Checkbox
          label="Batch (multiple files)"
          description={`Rotate several PDFs by the same angle, one at a time, and download one ZIP. Every page is rotated. Up to ${MAX_BATCH_FILES} files.`}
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
            hint="Rotate sideways scans or fix pages that saved the wrong way up. Every page is rotated and downloaded as one ZIP."
            disabled={busy}
          />
        ) : (
          <Dropzone
            onFiles={addFiles}
            accept="application/pdf,.pdf"
            multiple={false}
            title="Drop one PDF here"
            hint="Rotate a sideways scan or fix a page that saved the wrong way up."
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

          <Field label="Rotation">
            <SegmentedControl label="Rotation">
              <RadioPill
                name="rotation"
                value="90"
                checked={rotation === 90}
                onChange={() => setRotation(90)}
              >
                <RotateCw className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                90° right
              </RadioPill>
              <RadioPill
                name="rotation"
                value="180"
                checked={rotation === 180}
                onChange={() => setRotation(180)}
              >
                180°
              </RadioPill>
              <RadioPill
                name="rotation"
                value="270"
                checked={rotation === 270}
                onChange={() => setRotation(270)}
              >
                <RotateCcw className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                90° left
              </RadioPill>
            </SegmentedControl>
          </Field>

          {batchMode ? (
            <p className="text-xs text-ink-muted">
              Every page of every file will rotate {rotation}° {directionLabel}. Per-page selection
              is only available for a single file.
            </p>
          ) : null}

          {!batchMode && single.file ? (
          <Field label="Which pages?">
            <SegmentedControl label="Page selection">
              <RadioPill
                name="rotate-target"
                value="all"
                checked={target === 'all'}
                onChange={() => setTarget('all')}
              >
                All {single.file.pages} pages
              </RadioPill>
              <RadioPill
                name="rotate-target"
                value="selected"
                checked={target === 'selected'}
                onChange={() => setTarget('selected')}
              >
                Choose pages
              </RadioPill>
            </SegmentedControl>
          </Field>
          ) : null}

          {!batchMode && target === 'selected' ? (
            <>
              <Field
                label="Pages"
                htmlFor="rotate-pages"
                hint="Use ranges like 1-3, 7, 10- — or click thumbnails below. Duplicates are removed."
              >
                <Input
                  id="rotate-pages"
                  value={pageInput}
                  onChange={(event) => setPageInput(event.target.value)}
                  placeholder="1-3, 7"
                  spellCheck={false}
                  autoCapitalize="off"
                  disabled={busy}
                />
              </Field>

              {single.file ? (
                <PageThumbnailPicker
                  input={single.file}
                  totalPages={single.file.pages}
                  selected={selection && selection.pages !== 'all' ? selection.pages : []}
                  onToggle={togglePage}
                  onSelectAll={selectAllPages}
                  onClear={clearPages}
                  disabled={busy}
                />
              ) : null}
            </>
          ) : null}

          {!batchMode && selection?.error ? <Alert tone="warning">{selection.error}</Alert> : null}
          {!batchMode && target === 'selected' && selection && !selection.error ? (
            <p className="text-xs text-ink-muted">
              {selection.count} {selection.count === 1 ? 'page' : 'pages'} will rotate {rotation}°{' '}
              {directionLabel}.
            </p>
          ) : null}
        </div>
      )}

      {activeLoading ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading the PDF…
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="rotate" /> : null}

      <RunBar
        label={
          batchMode
            ? `Rotate ${rotation}° · ${multi.items.length} ${multi.items.length === 1 ? 'file' : 'files'} as ZIP`
            : `Rotate ${rotation}°`
        }
        onRun={rotate}
        disabled={
          batchMode
            ? !multi.items.length || multi.loadingFile
            : !single.file || !selection || Boolean(selection.error) || selection.count === 0 || single.loadingFile
        }
        busy={busy}
        icon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
        note={
          batchMode
            ? multi.items.length
              ? `${multi.items.length} ${multi.items.length === 1 ? 'file' : 'files'} · ${formatBytes(multi.totalBytes)} total · every page rotated ${rotation}°, downloaded as one ZIP.`
              : 'Add PDFs to rotate them together as one ZIP.'
            : 'Rotation is baked into a new copy. Your original file is untouched.'
        }
      />
    </Card>
  );
}
