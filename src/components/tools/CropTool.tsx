'use client';

import { useState } from 'react';
import { Crop } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { cropPdf } from '@/lib/pdf/transform';

type Unit = 'mm' | 'in' | 'pt';

const UNIT_FACTOR: Record<Unit, number> = {
  mm: 72 / 25.4,
  in: 72,
  pt: 1,
};

const UNIT_LABEL: Record<Unit, string> = {
  mm: 'millimetres',
  in: 'inches',
  pt: 'points',
};

export function CropTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('crop');
  const [unit, setUnit] = useState<Unit>('mm');
  const [top, setTop] = useState('5');
  const [right, setRight] = useState('5');
  const [bottom, setBottom] = useState('5');
  const [left, setLeft] = useState('5');

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  function setAllSides() {
    const value = top;
    setRight(value);
    setBottom(value);
    setLeft(value);
  }

  function toPoints(value: string): number {
    return (Number(value) || 0) * UNIT_FACTOR[unit];
  }

  async function crop() {
    if (!single.file) return;
    const margins = {
      top: toPoints(top),
      right: toPoints(right),
      bottom: toPoints(bottom),
      left: toPoints(left),
    };
    if (margins.top + margins.right + margins.bottom + margins.left <= 0) {
      single.setFileError('Enter at least one margin to crop.');
      return;
    }
    const file = single.file;
    single.setFileError(null);

    await run('crop', async () => {
      const bytes = await cropPdf(file, margins);
      return {
        name: `${safeBaseName(file.name)}-cropped.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: 'The visible area was trimmed with a CropBox. Hidden content is still in the file, so use Clean PDF if you need to strip metadata or annotations.',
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
          hint="Trim scanner borders, presentation margins, or a big white edge."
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

          <Field label="Unit">
            <SegmentedControl label="Crop unit">
              <RadioPill name="crop-unit" value="mm" checked={unit === 'mm'} onChange={(value) => setUnit(value as Unit)}>
                mm
              </RadioPill>
              <RadioPill name="crop-unit" value="in" checked={unit === 'in'} onChange={(value) => setUnit(value as Unit)}>
                inches
              </RadioPill>
              <RadioPill name="crop-unit" value="pt" checked={unit === 'pt'} onChange={(value) => setUnit(value as Unit)}>
                points
              </RadioPill>
            </SegmentedControl>
          </Field>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Top', value: top, set: setTop },
              { label: 'Right', value: right, set: setRight },
              { label: 'Bottom', value: bottom, set: setBottom },
              { label: 'Left', value: left, set: setLeft },
            ].map((field) => (
              <Field key={field.label} label={field.label} htmlFor={`crop-${field.label.toLowerCase()}`} hint={UNIT_LABEL[unit]}>
                <Input
                  id={`crop-${field.label.toLowerCase()}`}
                  type="number"
                  min={0}
                  step={0.5}
                  inputMode="decimal"
                  value={field.value}
                  onChange={(event) => field.set(event.target.value)}
                  disabled={busy}
                />
              </Field>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={setAllSides}
              disabled={busy}
              className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-ink/25 hover:bg-cream"
            >
              Use the top value on all sides
            </button>
            {[3, 5, 10, 20].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setTop(String(preset));
                  setRight(String(preset));
                  setBottom(String(preset));
                  setLeft(String(preset));
                }}
                disabled={busy}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink-muted transition-colors hover:border-mint-300 hover:text-mint-700"
              >
                {preset} {unit}
              </button>
            ))}
          </div>

          <div className="relative mx-auto aspect-[3/4] w-full max-w-[220px] rounded-lg border border-line bg-white p-2" aria-hidden="true">
            <div className="h-full w-full rounded border-2 border-dashed border-rose-300/70" />
            <div className="absolute inset-6 rounded bg-mint-50/70" />
            <span className="absolute inset-0 grid place-items-center text-[10px] font-medium uppercase tracking-widest text-mint-700">
              kept
            </span>
          </div>

          <p className="text-[11px] leading-relaxed text-ink-muted">
            Margins apply to every page, before rotation. Large margins are clamped to keep a usable page.
          </p>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="crop" /> : null}

      <RunBar
        label="Crop PDF"
        onRun={crop}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<Crop className="h-4 w-4" aria-hidden="true" />}
        note="The page size becomes the trimmed area. Original content is not re-encoded."
      />
    </Card>
  );
}
