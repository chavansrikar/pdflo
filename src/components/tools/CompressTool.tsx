'use client';

import { useState } from 'react';
import { Info, Minimize2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Progress } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { cx, formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { compressPdf, type CompressionLevel } from '@/lib/pdf/render';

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

export function CompressTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('compress');
  const [levelId, setLevelId] = useState<Level['id']>('balanced');
  const level = LEVELS.find((item) => item.id === levelId) ?? LEVELS[1]!;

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
    if (!single.file) return;
    const file = single.file;
    const originalSize = file.size;
    single.setFileError(null);

    await run('compress', async () => {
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

          <Alert tone="info">
            <strong className="font-medium text-ink">Before you compress:</strong> this tool rebuilds each
            page as a JPEG, so text stops being selectable or searchable. That trade-off is what makes it work
            on scans. Keep the original for anything you may need to search later.
          </Alert>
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
        label={`Compress · ${level.name}`}
        onRun={() => void compress()}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<Minimize2 className="h-4 w-4" aria-hidden="true" />}
        note={
          single.file
            ? `${formatBytes(single.file.size)} in · ${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'} to rebuild. Large files can take a minute.`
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
