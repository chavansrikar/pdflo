'use client';

import { useEffect, useState } from 'react';
import { Scaling } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, RadioPill, SegmentedControl, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { cx, formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { MAX_TOTAL_PAGES } from '@/lib/pdf/errors';
import { loadPdf } from '@/lib/pdf/io';
import {
  contentBox,
  PAGE_SIZE_PRESETS,
  resizePdf,
  resolvePageSize,
  type PageOrientation,
  type PageScaleMode,
  type PageSizePreset,
} from '@/lib/pdf/page-size';
import { placePageInBox } from '@/lib/pdf/placement';

const SIZE_LABELS: Record<PageSizePreset, string> = {
  a4: 'A4',
  letter: 'US Letter',
  legal: 'Legal',
  a3: 'A3',
  a5: 'A5',
  source: 'Match first page',
};

const MARGINS = [
  { value: 0, label: 'None' },
  { value: 12, label: 'Narrow — 12 pt' },
  { value: 24, label: 'Standard — 24 pt' },
  { value: 36, label: 'Wide — 36 pt' },
] as const;

type SourceSize = { width: number; height: number };

export function PageSizeTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('page-size');
  const [size, setSize] = useState<PageSizePreset>('a4');
  const [orientation, setOrientation] = useState<PageOrientation>('portrait');
  const [scale, setScale] = useState<PageScaleMode>('fit');
  const [margin, setMargin] = useState(12);
  const [sourceSize, setSourceSize] = useState<SourceSize | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!single.file) {
      setSourceSize(null);
      return;
    }
    void loadPdf(single.file.data)
      .then((document) => {
        if (cancelled) return;
        const crop = document.getPage(0).getCropBox();
        setSourceSize({ width: crop.width, height: crop.height });
      })
      .catch(() => {
        if (!cancelled) setSourceSize(null);
      });
    return () => {
      cancelled = true;
    };
  }, [single.file]);

  const target = resolvePageSize(
    { size, orientation },
    sourceSize?.width ?? 595.28,
    sourceSize?.height ?? 841.89,
  );
  const sourceWidth = sourceSize?.width ?? target.width;
  const sourceHeight = sourceSize?.height ?? target.height;
  const box = contentBox(target.width, target.height, margin);
  const placement = placePageInBox({
    box,
    sourceWidth,
    sourceHeight,
    mode: scale,
  });
  const pageStyle = {
    left: `${((placement.box.x - box.x) / box.width) * 100}%`,
    top: `${((box.y + box.height - placement.box.y - placement.box.height) / box.height) * 100}%`,
    width: `${(placement.box.width / box.width) * 100}%`,
    height: `${(placement.box.height / box.height) * 100}%`,
  };

  const oversized = Boolean(single.file && single.file.pages > MAX_TOTAL_PAGES);
  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
    setSourceSize(null);
  }

  async function changeSize() {
    if (!single.file || oversized) return;
    const file = single.file;
    const options = { size, orientation, margin, scale };
    single.setFileError(null);

    await run('page-size', async () => {
      const bytes = await resizePdf(file, options);
      const suffix =
        size === 'source' ? 'resized' : size === 'letter' ? 'letter' : size;
      return {
        name: `${safeBaseName(file.name)}-${suffix}.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${Math.round(
          target.width,
        )} × ${Math.round(target.height)} pt · ${formatBytes(bytes.byteLength)}`,
        note: 'Every page was rebuilt at the target size. Text stays selectable and source metadata is preserved. Stretch mode can distort content.',
      };
    });
  }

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
          hint="Give every page the same size for printing, forms, or a document portal."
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
                meta: `${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'}${
                  sourceSize ? ` · ${Math.round(sourceSize.width)} × ${Math.round(sourceSize.height)} pt` : ''
                }`,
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

          {oversized ? (
            <Alert tone="warning">
              This PDF has {single.file.pages} pages. Page Size supports up to {MAX_TOTAL_PAGES} pages at a
              time — split it first, then resize the parts.
            </Alert>
          ) : (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="New page size" htmlFor="page-size-target">
                    <Select
                      id="page-size-target"
                      value={size}
                      onChange={(event) => setSize(event.target.value as PageSizePreset)}
                      disabled={busy}
                    >
                      {PAGE_SIZE_PRESETS.map((preset) => (
                        <option key={preset} value={preset}>
                          {SIZE_LABELS[preset]}
                        </option>
                      ))}
                      <option value="source">{SIZE_LABELS.source}</option>
                    </Select>
                  </Field>

                  <Field label="Orientation">
                    <SegmentedControl label="Orientation">
                      <RadioPill
                        name="page-size-orientation"
                        value="portrait"
                        checked={orientation === 'portrait'}
                        onChange={(value) => setOrientation(value as PageOrientation)}
                      >
                        Portrait
                      </RadioPill>
                      <RadioPill
                        name="page-size-orientation"
                        value="landscape"
                        checked={orientation === 'landscape'}
                        onChange={(value) => setOrientation(value as PageOrientation)}
                      >
                        Landscape
                      </RadioPill>
                      <RadioPill
                        name="page-size-orientation"
                        value="match"
                        checked={orientation === 'match'}
                        onChange={(value) => setOrientation(value as PageOrientation)}
                      >
                        Match
                      </RadioPill>
                    </SegmentedControl>
                  </Field>
                </div>

                <Field
                  label="Scaling"
                  hint={
                    scale === 'fit'
                      ? 'Keeps the page’s proportions and centers it in the margins.'
                      : 'Fills the target page. Content with a different aspect ratio will stretch.'
                  }
                >
                  <SegmentedControl label="Scaling mode">
                    <RadioPill
                      name="page-size-scale"
                      value="fit"
                      checked={scale === 'fit'}
                      onChange={(value) => setScale(value as PageScaleMode)}
                    >
                      Fit
                    </RadioPill>
                    <RadioPill
                      name="page-size-scale"
                      value="stretch"
                      checked={scale === 'stretch'}
                      onChange={(value) => setScale(value as PageScaleMode)}
                    >
                      Stretch
                    </RadioPill>
                  </SegmentedControl>
                </Field>

                <Field
                  label="Margin"
                  htmlFor="page-size-margin"
                  hint="A little margin leaves room for printer non-printable edges."
                >
                  <Select
                    id="page-size-margin"
                    value={String(margin)}
                    onChange={(event) => setMargin(Number(event.target.value))}
                    disabled={busy}
                  >
                    {MARGINS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <aside className="rounded-2xl border border-line bg-paper/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-ink">Page preview</p>
                  <span className="text-[10px] tabular-nums text-ink-muted">
                    {Math.round(target.width)} × {Math.round(target.height)} pt
                  </span>
                </div>

                <div className="mt-3 flex justify-center">
                  <div
                    className="relative w-40 overflow-hidden rounded-md border border-line bg-white shadow-sm"
                    style={{ aspectRatio: `${target.width} / ${target.height}` }}
                    role="img"
                    aria-label={`${SIZE_LABELS[size]} page preview with ${scale} scaling`}
                  >
                    <div
                      className={cx(
                        'absolute border border-dashed',
                        scale === 'fit' ? 'border-mint-300' : 'border-amber-300',
                      )}
                      style={{
                        left: `${(box.x / target.width) * 100}%`,
                        top: `${((target.height - box.y - box.height) / target.height) * 100}%`,
                        width: `${(box.width / target.width) * 100}%`,
                        height: `${(box.height / target.height) * 100}%`,
                      }}
                    >
                      <div
                        className="absolute rounded-sm border border-mint-400 bg-mint-100/80"
                        style={pageStyle}
                      />
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
                  {single.file.pages} {single.file.pages === 1 ? 'page' : 'pages'} →{' '}
                  {SIZE_LABELS[size]} {orientation === 'match' ? '(matched)' : orientation}.
                </p>
                {sourceSize ? (
                  <p className="mt-1 text-[11px] text-ink-muted">
                    First page: {Math.round(sourceSize.width)} × {Math.round(sourceSize.height)} pt.
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-ink-muted">Reading the first page size…</p>
                )}
              </aside>
            </div>
          )}

          {!oversized ? (
            <Alert tone="info">
              Every page gets the same target size. Use Organize or Rotate first if pages are out of order
              or sideways. Stretch can distort; Fit is the safe default.
            </Alert>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="page-size" /> : null}

      <RunBar
        label={single.file ? `Resize ${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'}` : 'Resize PDF'}
        onRun={changeSize}
        disabled={!single.file || oversized || single.loadingFile}
        busy={busy}
        icon={<Scaling className="h-4 w-4" aria-hidden="true" />}
        note="Rebuilds the PDF locally. Text stays selectable and metadata is preserved."
      />
    </Card>
  );
}
