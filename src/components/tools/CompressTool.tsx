'use client';

import { useState } from 'react';
import { Info, Minimize2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Progress, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { cx, formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import {
  compressPdf,
  compressPdfToTargetSize,
  type CompressionLevel,
} from '@/lib/pdf/render';
import { compressPdfLossless } from '@/lib/pdf/compress-lossless';

type Level = {
  id: 'light' | 'balanced' | 'strong';
  name: string;
  description: string;
  config: CompressionLevel;
};

const LEVELS: Level[] = [
  {
    id: 'light',
    name: 'Light',
    description: '150 DPI · keeps fine detail',
    config: { dpi: 150, quality: 0.82 },
  },
  {
    id: 'balanced',
    name: 'Balanced',
    description: '110 DPI · best all-rounder',
    config: { dpi: 110, quality: 0.68 },
  },
  {
    id: 'strong',
    name: 'Strong',
    description: '80 DPI · smallest file',
    config: { dpi: 80, quality: 0.52 },
  },
];

const KB = 1024;
const MIN_TARGET_KB = 50;
const MAX_TARGET_KB = 20000;

const TARGET_CHIPS: Array<{ label: string; kb: number }> = [
  { label: '100KB', kb: 100 },
  { label: '200KB', kb: 200 },
  { label: '500KB', kb: 500 },
  { label: '1MB', kb: 1024 },
  { label: '2MB', kb: 2048 },
];

type CompressMode = 'preset' | 'target' | 'lossless';

export function CompressTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('compress');
  const [levelId, setLevelId] = useState<Level['id']>('balanced');
  const [mode, setMode] = useState<CompressMode>('preset');
  const [targetKb, setTargetKb] = useState('500');
  const level = LEVELS.find((item) => item.id === levelId) ?? LEVELS[1]!;

  const targetKbValue = Number(targetKb);
  const targetBytes = Math.round(targetKbValue * KB);
  const targetInvalid =
    mode === 'target' &&
    (!Number.isFinite(targetKbValue) ||
      targetKbValue < MIN_TARGET_KB ||
      targetKbValue > MAX_TARGET_KB);

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function compress() {
    if (!single.file || targetInvalid) return;
    const file = single.file;
    const originalSize = file.size;
    single.setFileError(null);

    await run('compress', async () => {
      if (mode === 'lossless') {
        setProgress({
          done: 0,
          total: 1,
          label: 'Compressing losslessly — keeping text, links and forms…',
        });
        const bytes = await compressPdfLossless(file);
        const saved = originalSize - bytes.byteLength;
        const percent = originalSize > 0 ? Math.round((saved / originalSize) * 100) : 0;
        const smaller = saved > 0;

        return {
          name: `${safeBaseName(file.name)}-compressed.pdf`,
          blob: bytesToBlob(bytes),
          meta:
            `${formatBytes(originalSize)} → ${formatBytes(bytes.byteLength)}` +
            ` · Lossless: text, links and forms preserved` +
            `${smaller ? ` · ${percent}% smaller` : ''}`,
          note: smaller
            ? `Saved ${formatBytes(saved)}. Lossless: text, links and forms preserved — pages were copied, not rasterized, so nothing lost quality.`
            : 'Already optimized — no lossless savings found. Lossless: text, links and forms preserved, and your original file is returned unchanged.',
        };
      }

      if (mode === 'target') {
        // The ladder is binary-searched (rungs probe out of order), so the
        // progress label stays generic; the final result names the rung used.
        const outcome = await compressPdfToTargetSize(file, targetBytes, (done, total) => {
          setProgress({
            done,
            total,
            label: `Trying quality levels · page ${done} of ${total}…`,
          });
        });
        const bytes = outcome.bytes;
        const saved = originalSize - bytes.byteLength;
        const percent = originalSize > 0 ? Math.round((saved / originalSize) * 100) : 0;
        const smaller = saved > 0;

        return {
          name: `${safeBaseName(file.name)}-compressed.pdf`,
          blob: bytesToBlob(bytes),
          meta:
            `${formatBytes(originalSize)} → ${formatBytes(bytes.byteLength)}` +
            ` · target ${formatBytes(targetBytes)}` +
            ` · ${outcome.targetMet ? 'target met' : 'smallest possible'}` +
            `${smaller ? ` · ${percent}% smaller` : ''}`,
          note: outcome.targetMet
            ? `Reached ${formatBytes(bytes.byteLength)} (target ${formatBytes(targetBytes)}) at ${outcome.dpi} DPI with JPEG quality ${Math.round(outcome.quality * 100)}%. Pages were rasterized, so text is no longer selectable.` +
              (smaller
                ? ''
                : ' The rebuilt PDF is not smaller than the original — keep your original instead.')
            : `This is the smallest possible — target not reachable without quality loss. The smallest result is ${formatBytes(bytes.byteLength)} against a target of ${formatBytes(targetBytes)} (at ${outcome.dpi} DPI, JPEG quality ${Math.round(outcome.quality * 100)}%). Pages were rasterized, so text is no longer selectable.` +
              (smaller
                ? ''
                : ' The rebuilt PDF is not smaller than the original — keep your original instead.'),
        };
      }

      const bytes = await compressPdf(file, level.config, (done, total) =>
        setProgress({ done, total, label: `Compressing page ${done} of ${total}…` }),
      );
      const saved = originalSize - bytes.byteLength;
      const percent = originalSize > 0 ? Math.round((saved / originalSize) * 100) : 0;
      const smaller = saved > 0;

      return {
        name: `${safeBaseName(file.name)}-compressed.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${formatBytes(originalSize)} → ${formatBytes(bytes.byteLength)}${smaller ? ` · ${percent}% smaller` : ''}`,
        note: smaller
          ? `Saved ${formatBytes(saved)} at the ${level.name.toLowerCase()} setting. Pages were rasterized, so text is no longer selectable.`
          : 'This file is already efficient. The rebuilt PDF is not smaller — keep your original instead.',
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
          hint="Best for scans and slide exports. Each page is rebuilt as a JPEG, so text stops being selectable. Large files are processed page by page."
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

          <fieldset disabled={busy}>
            <legend className="text-sm font-medium text-ink">Compression mode</legend>
            <div className="mt-3">
              <SegmentedControl label="Compression mode">
                <RadioPill
                  name="compression-mode"
                  value="preset"
                  checked={mode === 'preset'}
                  onChange={() => setMode('preset')}
                >
                  Preset levels
                </RadioPill>
                <RadioPill
                  name="compression-mode"
                  value="target"
                  checked={mode === 'target'}
                  onChange={() => setMode('target')}
                >
                  Target file size
                </RadioPill>
                <RadioPill
                  name="compression-mode"
                  value="lossless"
                  checked={mode === 'lossless'}
                  onChange={() => setMode('lossless')}
                >
                  Lossless — keep text &amp; quality
                </RadioPill>
              </SegmentedControl>
            </div>
          </fieldset>

          {mode === 'target' ? (
            <fieldset disabled={busy}>
              <legend className="text-sm font-medium text-ink">Target file size</legend>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label htmlFor="compress-target-kb" className="text-sm text-ink-soft">
                  Compress to
                </label>
                <input
                  id="compress-target-kb"
                  type="number"
                  inputMode="numeric"
                  min={MIN_TARGET_KB}
                  max={MAX_TARGET_KB}
                  step={10}
                  value={targetKb}
                  aria-invalid={targetInvalid || undefined}
                  aria-describedby="compress-target-hint"
                  onChange={(event) => setTargetKb(event.target.value)}
                  className="h-10 w-28 rounded-lg border border-line bg-white px-2.5 text-sm tabular-nums text-ink transition-colors focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 aria-invalid:border-rose-400 aria-invalid:ring-rose-500/20"
                />
                <span className="text-sm text-ink-muted">KB</span>
                <span className="flex flex-wrap gap-1.5" role="group" aria-label="Quick target sizes">
                  {TARGET_CHIPS.map((chip) => {
                    const active = targetKbValue === chip.kb;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTargetKb(String(chip.kb))}
                        className={cx(
                          'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500',
                          active
                            ? 'border-mint-600 bg-mint-50 text-mint-800'
                            : 'border-line bg-white text-ink-muted hover:border-ink/25 hover:text-ink',
                        )}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </span>
              </div>
              <p id="compress-target-hint" className="mt-2 text-xs leading-relaxed text-ink-muted">
                {targetInvalid ? (
                  <span className="text-rose-700">
                    Enter a target between {MIN_TARGET_KB} KB and {MAX_TARGET_KB.toLocaleString()} KB.
                  </span>
                ) : (
                  <>
                    PDFNest starts at the highest quality and steps down until the file fits{' '}
                    {formatBytes(targetBytes)} — larger files may take a few passes, since pages are
                    re-rendered each time. If no setting reaches the target, you get the smallest
                    possible result instead.
                  </>
                )}
              </p>
            </fieldset>
          ) : null}

          {mode === 'lossless' ? (
            <fieldset disabled={busy}>
              <legend className="text-sm font-medium text-ink">Lossless compression</legend>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                Pages are copied, never rasterized, so text, vector graphics, links and forms
                stay exactly as they are. Savings come only from repacking the file and dropping
                unused objects, so an already-optimized PDF may not shrink. DPI and quality
                settings do not apply in this mode and are disabled.
              </p>
            </fieldset>
          ) : null}

          {mode === 'preset' ? (
          <fieldset disabled={busy}>
            <legend className="text-sm font-medium text-ink">Compression level</legend>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Compression level">
              {LEVELS.map((option) => {
                const checked = levelId === option.id;
                return (
                  <label
                    key={option.id}
                    className={cx(
                      'cursor-pointer rounded-xl border p-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-mint-500 has-[:focus-visible]:ring-offset-2',
                      checked
                        ? 'border-mint-500 bg-mint-50'
                        : 'border-line bg-white hover:border-ink/20',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="compression-level"
                          value={option.id}
                          checked={checked}
                          onChange={() => setLevelId(option.id)}
                          className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-mint-600"
                        />
                        <span className={cx('text-sm font-medium', checked ? 'text-mint-800' : 'text-ink')}>
                          {option.name}
                        </span>
                      </span>
                      {option.id === 'balanced' ? (
                        <span className="rounded-full border border-mint-200 bg-white px-2 py-0.5 text-[10px] font-medium text-mint-700">
                          Recommended
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-xs text-ink-muted">{option.description}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          ) : null}

          {mode === 'lossless' ? (
            <Alert tone="info">
              <strong className="font-medium text-ink">Lossless mode:</strong> pages are copied
              without rasterizing, so text stays selectable and searchable, and links and forms
              are preserved. This mode cannot shrink scans much — use a preset level for those.
            </Alert>
          ) : (
            <Alert tone="info">
              <strong className="font-medium text-ink">Before you compress:</strong> this tool rebuilds each
              page as a JPEG, so text stops being selectable or searchable. That trade-off is what makes it work
              on scans. Keep the original for anything you may need to search later.
            </Alert>
          )}
        </div>
      )}

      {single.loadingFile ? (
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="compress" /> : null}

      <RunBar
        label={
          mode === 'lossless'
            ? 'Compress losslessly'
            : mode === 'target'
              ? targetInvalid
                ? 'Compress to target size'
                : `Compress to ${formatBytes(targetBytes)}`
              : `Compress · ${level.name}`
        }
        onRun={() => void compress()}
        disabled={!single.file || single.loadingFile || targetInvalid}
        busy={busy}
        icon={<Minimize2 className="h-4 w-4" aria-hidden="true" />}
        note={
          single.file
            ? mode === 'lossless'
              ? `${formatBytes(single.file.size)} in · ${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'} to copy losslessly. Text, links and forms are preserved.`
              : mode === 'target'
                ? `${formatBytes(single.file.size)} in · target ${targetInvalid ? '—' : formatBytes(targetBytes)} · ${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'} to rebuild. Reaching a small target on a large file can take a few passes.`
                : `${formatBytes(single.file.size)} in · ${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'} to rebuild. Large files can take a minute.`
            : 'Add a PDF to see how much smaller it can get.'
        }
      />

      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
        <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
        Already-optimized text PDFs may not shrink. In that case PDFNest tells you so and you can keep the
        original.
      </p>
    </Card>
  );
}
