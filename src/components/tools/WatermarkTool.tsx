'use client';

import { useState } from 'react';
import { Stamp } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, RadioPill, SegmentedControl, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { addWatermark, type WatermarkLayout } from '@/lib/pdf/watermark';

const COLORS = [
  { value: '#6B7280', label: 'Grey' },
  { value: '#B91C1C', label: 'Red' },
  { value: '#1D4ED8', label: 'Blue' },
  { value: '#111827', label: 'Black' },
  { value: '#0F6E4C', label: 'Mint' },
];

export function WatermarkTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('watermark');

  const [text, setText] = useState('');
  const [layout, setLayout] = useState<WatermarkLayout>('diagonal');
  const [fontSize, setFontSize] = useState(64);
  const [opacity, setOpacity] = useState(12);
  const [color, setColor] = useState('#6B7280');
  const [pages, setPages] = useState<'all' | 'first'>('all');

  const errorMessage = error ?? single.fileError;
  const previewText = text.trim() || 'CONFIDENTIAL';

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function watermark() {
    if (!single.file || !text.trim()) return;
    const file = single.file;
    single.setFileError(null);

    await run('watermark', async () => {
      const bytes = await addWatermark(file, {
        text,
        layout,
        fontSize,
        opacity: opacity / 100,
        color,
        pages,
      });
      return {
        name: `${safeBaseName(file.name)}-watermarked.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${pages === 'first' ? 'First page' : `${file.pages} pages`} · ${formatBytes(bytes.byteLength)}`,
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
          hint="Add DRAFT, CONFIDENTIAL, or your own text. Nothing leaves this tab."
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

          <div className="grid gap-5 sm:grid-cols-[1.2fr_1fr]">
            <div className="space-y-4">
              <Field label="Watermark text" htmlFor="watermark-text" hint="Keep it short. Up to 120 characters.">
                <Input
                  id="watermark-text"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="CONFIDENTIAL"
                  maxLength={120}
                  disabled={busy}
                />
              </Field>

              <Field label="Layout">
                <SegmentedControl label="Watermark layout">
                  <RadioPill
                    name="watermark-layout"
                    value="diagonal"
                    checked={layout === 'diagonal'}
                    onChange={(value) => setLayout(value as WatermarkLayout)}
                  >
                    Diagonal
                  </RadioPill>
                  <RadioPill
                    name="watermark-layout"
                    value="tile"
                    checked={layout === 'tile'}
                    onChange={(value) => setLayout(value as WatermarkLayout)}
                  >
                    Repeating
                  </RadioPill>
                </SegmentedControl>
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Text size" htmlFor="watermark-size" hint={`${fontSize} pt`}>
                  <input
                    id="watermark-size"
                    type="range"
                    min={24}
                    max={140}
                    step={2}
                    value={fontSize}
                    onChange={(event) => setFontSize(Number(event.target.value))}
                    disabled={busy}
                    className="w-full accent-mint-600"
                  />
                </Field>
                <Field label="Opacity" htmlFor="watermark-opacity" hint={`${opacity}%`}>
                  <input
                    id="watermark-opacity"
                    type="range"
                    min={5}
                    max={100}
                    step={1}
                    value={opacity}
                    onChange={(event) => setOpacity(Number(event.target.value))}
                    disabled={busy}
                    className="w-full accent-mint-600"
                  />
                </Field>
              </div>

              <Field label="Colour">
                <div className="flex flex-wrap items-center gap-2">
                  {COLORS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-label={option.label}
                      aria-pressed={color === option.value}
                      title={option.label}
                      onClick={() => setColor(option.value)}
                      disabled={busy}
                      className={`h-8 w-8 rounded-full ring-2 ring-offset-2 ring-offset-white transition ${
                        color === option.value ? 'ring-ink' : 'ring-transparent hover:ring-line'
                      }`}
                      style={{ backgroundColor: option.value }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom watermark colour"
                    value={color}
                    onChange={(event) => setColor(event.target.value)}
                    disabled={busy}
                    className="ml-1 h-9 w-12 cursor-pointer rounded-lg border border-line bg-white p-1"
                  />
                </div>
              </Field>

              <Field label="Pages" htmlFor="watermark-pages">
                <Select
                  id="watermark-pages"
                  value={pages}
                  onChange={(event) => setPages(event.target.value as 'all' | 'first')}
                  disabled={busy}
                >
                  <option value="all">Every page</option>
                  <option value="first">First page only</option>
                </Select>
              </Field>
            </div>

            <div>
              <p className="text-sm font-medium text-ink">Approximate preview</p>
              <div className="relative mt-2 flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-4 shadow-inner">
                <div className="absolute inset-x-5 top-6 space-y-2 opacity-30" aria-hidden="true">
                  {Array.from({ length: 12 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-1 rounded-full bg-ink/15"
                      style={{ width: `${70 + ((index * 13) % 30)}%` }}
                    />
                  ))}
                </div>
                <span
                  className="relative max-w-full break-words text-center font-display leading-tight"
                  style={{
                    color,
                    opacity: Math.max(0.18, opacity / 100),
                    fontSize: `${Math.min(34, Math.max(14, fontSize * 0.42))}px`,
                    transform: 'rotate(-22deg)',
                  }}
                >
                  {previewText}
                </span>
                <span className="absolute bottom-2 right-2 text-[9px] text-ink-muted">Not exact</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
                The real watermark is drawn with the selected size and opacity on every page. This preview
                is only a quick visual check.
              </p>
            </div>
          </div>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="watermark" /> : null}

      <RunBar
        label="Watermark PDF"
        onRun={watermark}
        disabled={!single.file || !text.trim() || single.loadingFile}
        busy={busy}
        icon={<Stamp className="h-4 w-4" aria-hidden="true" />}
        note="A visible mark, not DRM. It deters casual sharing but cannot prevent editing."
      />
    </Card>
  );
}
