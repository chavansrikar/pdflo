'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, Scissors } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { buildSplitGroups, describeSplitGroups, type SplitMode } from '@/lib/pdf/ranges';
import { MAX_SPLIT_BY_SIZE_PAGES, splitPdfBySize } from '@/lib/pdf/split-by-size';
import { splitPdfHalves, type HalvesOrientation } from '@/lib/pdf/split-halves';
import { splitPdf } from '@/lib/pdf/split';
import type { NamedBytes } from '@/types/pdf';

type PackageMode = 'individual' | 'zip';
/** Local union: 'size' is handled here and never passed to the ranges helpers. */
type SplitToolMode = SplitMode | 'size' | 'halves';

const SIZE_PRESETS_MB = [1, 5, 10, 25] as const;
/** Matches the 200-output cap enforced by splitPdf at run time (preview-time check). */
const MAX_SPLIT_OUTPUTS = 200;
const MB_IN_BYTES = 1024 * 1024;

export function SplitTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('split');
  const [mode, setMode] = useState<SplitToolMode>('each');
  const [everyN, setEveryN] = useState('2');
  const [ranges, setRanges] = useState('1-');
  const [targetMb, setTargetMb] = useState('5');
  const [halvesOrientation, setHalvesOrientation] = useState<HalvesOrientation>('top-bottom');
  const [packageMode, setPackageMode] = useState<PackageMode>('zip');

  const preview = useMemo(() => {
    if (!single.file) return null;
    const targetBytes = Number(targetMb) * MB_IN_BYTES;

    if (mode === 'size') {
      if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
        return {
          groups: [],
          summary: '',
          error: 'Enter a target file size greater than 0 MB.',
          targetBytes,
        };
      }
      if (single.file.pages > MAX_SPLIT_BY_SIZE_PAGES) {
        return {
          groups: [],
          summary: '',
          error: `Split by size works with PDFs of ${MAX_SPLIT_BY_SIZE_PAGES} pages or fewer. This PDF has ${single.file.pages} pages.`,
          targetBytes,
        };
      }
      return {
        groups: [],
        summary: `Parts up to ${formatBytes(targetBytes)} each · ${single.file.pages} ${
          single.file.pages === 1 ? 'page' : 'pages'
        } total`,
        error: null as string | null,
        targetBytes,
      };
    }

    if (mode === 'halves') {
      if (single.file.pages > 1000) {
        return {
          groups: [],
          summary: '',
          error: `Halving works with PDFs of 1,000 pages or fewer. This PDF has ${single.file.pages} pages.`,
          targetBytes,
        };
      }
      return {
        groups: [],
        summary: `${single.file.pages * 2} pages after halving (2 halves per page)`,
        error: null as string | null,
        targetBytes,
      };
    }

    try {
      const groups = buildSplitGroups(mode as SplitMode, single.file.pages, {
        everyN: Number(everyN),
        customRanges: ranges,
      });
      // Surface the 200-output cap here (e.g. "Every page" on a 201-page PDF)
      // instead of failing only when the split runs.
      if (groups.length > MAX_SPLIT_OUTPUTS) {
        return {
          groups,
          summary: describeSplitGroups(groups),
          error: `Split into ${MAX_SPLIT_OUTPUTS} files or fewer at a time. This would create ${groups.length} PDFs — choose larger groups or custom ranges.`,
          targetBytes,
        };
      }
      return { groups, summary: describeSplitGroups(groups), error: null as string | null, targetBytes };
    } catch (caught) {
      return {
        groups: [],
        summary: '',
        error: caught instanceof Error ? caught.message : 'Check the split settings.',
        targetBytes,
      };
    }
  }, [mode, single.file, everyN, ranges, targetMb]);

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function split() {
    if (!single.file || !preview || preview.error) return;
    single.setFileError(null);
    const file = single.file;
    const groups = preview.groups;

    await run('split', async () => {
      let outputs: NamedBytes[];
      let oversizePages: number[] = [];
      if (mode === 'size') {
        const targetBytes = preview.targetBytes;
        if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
          throw new RangeError('Enter a target file size greater than 0 MB.');
        }
        const bySize = await splitPdfBySize(file, targetBytes);
        outputs = bySize.outputs;
        oversizePages = bySize.oversizePages;
      } else if (mode === 'halves') {
        const halved = await splitPdfHalves(file, halvesOrientation);
        outputs = [{ name: `${safeBaseName(file.name)}-halved.pdf`, data: halved.bytes }];
      } else {
        outputs = await splitPdf(file, groups);
      }
      const totalBytes = outputs.reduce((sum, output) => sum + output.data.byteLength, 0);
      const oversizeList =
        oversizePages.length <= 10
          ? oversizePages.join(', ')
          : `${oversizePages.slice(0, 10).join(', ')}, …`;
      const oversizeFragment = oversizePages.length
        ? ` · oversize page${oversizePages.length === 1 ? '' : 's'}: ${oversizeList}`
        : '';
      const baseNote =
        packageMode === 'zip'
          ? 'The ZIP is ready when you download. Individual PDFs are also listed below.'
          : 'Download each PDF separately, or grab them all in one ZIP.';
      return {
        name: `${safeBaseName(file.name)}-split.zip`,
        outputs: outputs.map((output) => ({
          name: output.name,
          data: output.data,
          mime: 'application/pdf',
        })),
        outputMode: packageMode,
        meta: `${outputs.length} ${outputs.length === 1 ? 'PDF' : 'PDFs'} · ${formatBytes(totalBytes)}${oversizeFragment}`,
        note: oversizePages.length
          ? `${baseNote} Page${oversizePages.length === 1 ? '' : 's'} ${oversizeList} exceed the target size on their own, so those parts are larger than ${formatBytes(preview.targetBytes)}.`
          : baseNote,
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
          hint="The document you want to split. Nothing is uploaded — it stays in this tab."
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

          <fieldset className="space-y-3" disabled={busy}>
            <legend className="text-sm font-medium text-ink">How should PDFNest split it?</legend>
            <SegmentedControl label="Split mode">
              <RadioPill name="split-mode" value="each" checked={mode === 'each'} onChange={(value) => setMode(value as SplitToolMode)}>
                Every page
              </RadioPill>
              <RadioPill name="split-mode" value="every" checked={mode === 'every'} onChange={(value) => setMode(value as SplitToolMode)}>
                Every N pages
              </RadioPill>
              <RadioPill
                name="split-mode"
                value="ranges"
                checked={mode === 'ranges'}
                onChange={(value) => setMode(value as SplitToolMode)}
              >
                Custom ranges
              </RadioPill>
              <RadioPill name="split-mode" value="size" checked={mode === 'size'} onChange={(value) => setMode(value as SplitToolMode)}>
                By file size
              </RadioPill>
              <RadioPill name="split-mode" value="halves" checked={mode === 'halves'} onChange={(value) => setMode(value as SplitToolMode)}>
                Halve pages
              </RadioPill>
            </SegmentedControl>

            {mode === 'every' ? (
              <Field
                label="Pages per file"
                hint={`This PDF has ${single.file.pages} pages.`}
                htmlFor="split-every"
                className="max-w-xs"
              >
                <Input
                  id="split-every"
                  type="number"
                  min={1}
                  max={single.file.pages}
                  value={everyN}
                  onChange={(event) => setEveryN(event.target.value)}
                  inputMode="numeric"
                />
              </Field>
            ) : null}

            {mode === 'ranges' ? (
              <Field
                label="Page ranges"
                hint="Separate each output file with a comma. 1-3, 5, 8-12 creates three PDFs. Open ranges such as 12- or -5 are fine."
                htmlFor="split-ranges"
                className="max-w-md"
              >
                <Input
                  id="split-ranges"
                  value={ranges}
                  onChange={(event) => setRanges(event.target.value)}
                  placeholder="1-3, 5, 8-12"
                  spellCheck={false}
                  autoCapitalize="off"
                />
              </Field>
            ) : null}

            {mode === 'size' ? (
              <Field
                label="Target size per file"
                hint={`Pages are copied into parts of at most this size. A single page larger than the target stays on its own as an oversize part. This PDF has ${single.file.pages} pages.`}
                htmlFor="split-size-mb"
                className="max-w-md"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="split-size-mb"
                    type="number"
                    min={0.1}
                    step="any"
                    value={targetMb}
                    onChange={(event) => setTargetMb(event.target.value)}
                    inputMode="decimal"
                    className="w-32"
                  />
                  <span className="text-sm text-ink-muted">MB per part</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SIZE_PRESETS_MB.map((presetMb) => {
                    const isActive = Number(targetMb) === presetMb;
                    return (
                      <button
                        key={presetMb}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setTargetMb(String(presetMb))}
                        className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 focus-visible:ring-offset-2 ${
                          isActive
                            ? 'border-mint-600 bg-mint-50 font-medium text-mint-800'
                            : 'border-line bg-white text-ink-muted hover:border-ink/25 hover:text-ink'
                        }`}
                      >
                        {presetMb} MB
                      </button>
                    );
                  })}
                </div>
              </Field>
            ) : null}

            {mode === 'halves' ? (
              <Field label="Halve direction" hint="Top/bottom suits landscape spreads (A3 scans); left/right suits portrait double pages.">
                <SegmentedControl label="Halve direction">
                  <RadioPill name="halves-orientation" value="top-bottom" checked={halvesOrientation === 'top-bottom'} onChange={(value) => setHalvesOrientation(value as HalvesOrientation)}>
                    Top / bottom
                  </RadioPill>
                  <RadioPill name="halves-orientation" value="left-right" checked={halvesOrientation === 'left-right'} onChange={(value) => setHalvesOrientation(value as HalvesOrientation)}>
                    Left / right
                  </RadioPill>
                </SegmentedControl>
              </Field>
            ) : null}

            {preview?.error ? (
              <Alert tone="warning">{preview.error}</Alert>
            ) : preview ? (
              <p className="flex items-center gap-1.5 text-xs text-mint-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {preview.summary}
              </p>
            ) : null}
          </fieldset>

          <Field label="How should results be packaged?">
            <SegmentedControl label="Packaging">
              <RadioPill
                name="split-package"
                value="zip"
                checked={packageMode === 'zip'}
                onChange={(value) => setPackageMode(value as PackageMode)}
              >
                One ZIP archive
              </RadioPill>
              <RadioPill
                name="split-package"
                value="individual"
                checked={packageMode === 'individual'}
                onChange={(value) => setPackageMode(value as PackageMode)}
              >
                Individual PDFs
              </RadioPill>
            </SegmentedControl>
            <p className="mt-2 text-xs text-ink-muted">
              Both options stay available after processing — this only chooses the primary button.
            </p>
          </Field>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="split" /> : null}

      <RunBar
        label={
          preview && !preview.error
            ? mode === 'size'
              ? 'Split by size'
              : mode === 'halves'
                ? 'Halve pages'
                : `Split into ${preview.groups.length} ${preview.groups.length === 1 ? 'file' : 'files'}`
            : 'Split PDF'
        }
        onRun={split}
        disabled={!single.file || !preview || Boolean(preview.error) || single.loadingFile}
        busy={busy}
        icon={<Scissors className="h-4 w-4" aria-hidden="true" />}
        note="Pages are copied, not re-rendered. Quality is unchanged."
      />

      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        Results arrive as a ZIP with one PDF per output. Your original file is never modified.
      </p>
    </Card>
  );
}
