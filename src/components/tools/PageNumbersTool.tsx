'use client';

import { useState } from 'react';
import { Hash } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Input, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import {
  addPageNumbers,
  type NumberFormat,
  type NumberPosition,
} from '@/lib/pdf/page-numbers';

const POSITIONS: Array<{ value: NumberPosition; label: string }> = [
  { value: 'bottom-center', label: 'Bottom center' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-center', label: 'Top center' },
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
];

const FORMATS: Array<{ value: NumberFormat; label: string }> = [
  { value: 'n', label: '1' },
  { value: 'n-of-total', label: '1 of 12' },
  { value: 'page-n', label: 'Page 1' },
  { value: 'page-n-of-total', label: 'Page 1 of 12' },
  { value: 'bates', label: 'Bates stamp (e.g. SMITH000123)' },
];

export function PageNumbersTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('page-numbers');

  const [position, setPosition] = useState<NumberPosition>('bottom-center');
  const [format, setFormat] = useState<NumberFormat>('n-of-total');
  const [startAt, setStartAt] = useState('1');
  const [fontSize, setFontSize] = useState(10);
  const [margin, setMargin] = useState(24);
  const [color, setColor] = useState('#3F463F');
  const [skipFirst, setSkipFirst] = useState(false);
  const [batesPrefix, setBatesPrefix] = useState('BATES-');
  const [batesPad, setBatesPad] = useState('6');

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function addNumbers() {
    if (!single.file) return;
    const file = single.file;
    single.setFileError(null);

    await run('page-numbers', async () => {
      const bytes = await addPageNumbers(file, {
        position,
        format,
        startAt: Math.max(1, Number(startAt) || 1),
        fontSize,
        margin,
        color,
        skipFirst,
        batesPrefix: format === 'bates' ? batesPrefix : undefined,
        batesPad: format === 'bates' ? Number(batesPad) || 6 : undefined,
      });
      return {
        name: `${safeBaseName(file.name)}-numbered.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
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
          hint="PDFNest adds numbers on top of the page. Existing text is left untouched."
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

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Position" htmlFor="number-position">
              <Select
                id="number-position"
                value={position}
                onChange={(event) => setPosition(event.target.value as NumberPosition)}
                disabled={busy}
              >
                {POSITIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Format" htmlFor="number-format">
              <Select
                id="number-format"
                value={format}
                onChange={(event) => setFormat(event.target.value as NumberFormat)}
                disabled={busy}
              >
                {FORMATS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>

            {format === 'bates' && (
              <>
                <Field label="Bates prefix" hint="Case name, firm initials, or a production label." htmlFor="bates-prefix">
                  <Input
                    id="bates-prefix"
                    value={batesPrefix}
                    onChange={(event) => setBatesPrefix(event.target.value)}
                    disabled={busy}
                    maxLength={24}
                    placeholder="BATES-"
                  />
                </Field>
                <Field label="Counter padding" hint="Zeros before the sequence number." htmlFor="bates-pad">
                  <Select
                    id="bates-pad"
                    value={batesPad}
                    onChange={(event) => setBatesPad(event.target.value)}
                    disabled={busy}
                  >
                    <option value="4">4 digits · 0001</option>
                    <option value="6">6 digits · 000001</option>
                    <option value="8">8 digits · 00000001</option>
                    <option value="10">10 digits</option>
                  </Select>
                </Field>
              </>
            )}

            <Field label="Start at" hint="Useful when this PDF is one chapter of a larger document." htmlFor="number-start">
              <Input
                id="number-start"
                type="number"
                min={1}
                max={9999}
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
                disabled={busy}
                inputMode="numeric"
              />
            </Field>

            <Field label="Colour" htmlFor="number-color" hint="Dark grey is the default; pick a brand colour if you like.">
              <div className="flex h-11 items-center gap-3">
                <input
                  id="number-color"
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  disabled={busy}
                  className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-white p-1"
                />
                <span className="font-mono text-xs uppercase text-ink-muted">{color}</span>
              </div>
            </Field>

            <Field label="Text size" htmlFor="number-size" hint={`${fontSize} pt`}>
              <input
                id="number-size"
                type="range"
                min={8}
                max={24}
                step={1}
                value={fontSize}
                onChange={(event) => setFontSize(Number(event.target.value))}
                disabled={busy}
                className="w-full accent-mint-600"
              />
            </Field>

            <Field label="Distance from edge" htmlFor="number-margin" hint={`${margin} pt from the paper edge`}>
              <input
                id="number-margin"
                type="range"
                min={8}
                max={72}
                step={2}
                value={margin}
                onChange={(event) => setMargin(Number(event.target.value))}
                disabled={busy}
                className="w-full accent-mint-600"
              />
            </Field>

            <div className="sm:col-span-2">
              <Checkbox
                label="Skip the first page"
                description="Keep the cover clean. Numbering continues on the pages after it."
                checked={skipFirst}
                onChange={(event) => setSkipFirst(event.target.checked)}
                disabled={busy}
              />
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="page-numbers" /> : null}

      <RunBar
        label="Add page numbers"
        onRun={addNumbers}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<Hash className="h-4 w-4" aria-hidden="true" />}
        note="Added as a new layer. Your original text stays selectable and searchable."
      />
    </Card>
  );
}
