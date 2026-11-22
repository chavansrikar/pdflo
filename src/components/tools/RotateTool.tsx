'use client';

import { useMemo, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { PageThumbnailPicker } from '@/components/tools/PageThumbnailPicker';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { formatPageIndices, parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { rotatePdf } from '@/lib/pdf/transform';

type Rotation = 90 | 180 | 270;
type Target = 'all' | 'selected';

export function RotateTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('rotate');
  const [rotation, setRotation] = useState<Rotation>(90);
  const [target, setTarget] = useState<Target>('all');
  const [pageInput, setPageInput] = useState('1-');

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

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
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
      {!single.file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Rotate a sideways scan or fix a page that saved the wrong way up."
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

          {target === 'selected' ? (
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

          {selection?.error ? <Alert tone="warning">{selection.error}</Alert> : null}
          {target === 'selected' && selection && !selection.error ? (
            <p className="text-xs text-ink-muted">
              {selection.count} {selection.count === 1 ? 'page' : 'pages'} will rotate {rotation}°{' '}
              {directionLabel}.
            </p>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="rotate" /> : null}

      <RunBar
        label={`Rotate ${rotation}°`}
        onRun={rotate}
        disabled={!single.file || !selection || Boolean(selection.error) || selection.count === 0 || single.loadingFile}
        busy={busy}
        icon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
        note="Rotation is baked into a new copy. Your original file is untouched."
      />
    </Card>
  );
}
