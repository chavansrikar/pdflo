'use client';

import { useState } from 'react';
import { PanelTop } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import {
  Alert,
  Card,
  Checkbox,
  Field,
  Input,
  Select,
} from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { addHeaderFooter, type HeaderFooterSlot } from '@/lib/pdf/transform';

type SlotPosition = HeaderFooterSlot['position'];

function PositionSelect({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: SlotPosition;
  onChange: (value: SlotPosition) => void;
  disabled: boolean;
}) {
  return (
    <Select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value as SlotPosition)}
      disabled={disabled}
    >
      <option value="left">Left</option>
      <option value="center">Center</option>
      <option value="right">Right</option>
    </Select>
  );
}

export function HeaderFooterTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('header-footer');

  const [headerEnabled, setHeaderEnabled] = useState(false);
  const [headerText, setHeaderText] = useState('{title}');
  const [headerPosition, setHeaderPosition] = useState<SlotPosition>('right');

  const [footerEnabled, setFooterEnabled] = useState(true);
  const [footerText, setFooterText] = useState('Page {page} of {pages}');
  const [footerPosition, setFooterPosition] = useState<SlotPosition>('center');

  const [fontSize, setFontSize] = useState(9);
  const [margin, setMargin] = useState(24);
  const [color, setColor] = useState('#3F463F');
  const [skipFirst, setSkipFirst] = useState(false);
  const [startAt, setStartAt] = useState('1');

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function apply() {
    if (!single.file) return;
    const file = single.file;
    single.setFileError(null);

    await run('header-footer', async () => {
      const bytes = await addHeaderFooter(file, {
        header: { enabled: headerEnabled, text: headerText, position: headerPosition },
        footer: { enabled: footerEnabled, text: footerText, position: footerPosition },
        fontSize,
        margin,
        color,
        skipFirst,
        startAt: Number(startAt) || 1,
      });
      return {
        name: `${safeBaseName(file.name)}-header-footer.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
      };
    });
  }

  const ready = (headerEnabled && headerText.trim()) || (footerEnabled && footerText.trim());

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
          hint="Add a document title, date, page numbers, or a footer to every page."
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

          <div className="grid gap-4 rounded-xl border border-line bg-cream/60 p-4">
            <Checkbox
              label="Add a header"
              description="Text sits within the top margin."
              checked={headerEnabled}
              onChange={(event) => setHeaderEnabled(event.target.checked)}
              disabled={busy}
            />
            {headerEnabled ? (
              <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
                <Field label="Header text" htmlFor="header-text">
                  <Input
                    id="header-text"
                    value={headerText}
                    onChange={(event) => setHeaderText(event.target.value)}
                    placeholder="{title}"
                    maxLength={160}
                    disabled={busy}
                  />
                </Field>
                <Field label="Position" htmlFor="header-position">
                  <PositionSelect
                    id="header-position"
                    value={headerPosition}
                    onChange={setHeaderPosition}
                    disabled={busy}
                  />
                </Field>
              </div>
            ) : null}
          </div>

          <div className="grid gap-4 rounded-xl border border-line bg-cream/60 p-4">
            <Checkbox
              label="Add a footer"
              description="Useful for page numbers or a confidentiality note."
              checked={footerEnabled}
              onChange={(event) => setFooterEnabled(event.target.checked)}
              disabled={busy}
            />
            {footerEnabled ? (
              <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
                <Field label="Footer text" htmlFor="footer-text">
                  <Input
                    id="footer-text"
                    value={footerText}
                    onChange={(event) => setFooterText(event.target.value)}
                    placeholder="Page {page} of {pages}"
                    maxLength={160}
                    disabled={busy}
                  />
                </Field>
                <Field label="Position" htmlFor="footer-position">
                  <PositionSelect
                    id="footer-position"
                    value={footerPosition}
                    onChange={setFooterPosition}
                    disabled={busy}
                  />
                </Field>
              </div>
            ) : null}
          </div>

          <p className="text-xs leading-relaxed text-ink-muted">
            Tokens: <code className="rounded bg-cream px-1">{'{page}'}</code>{' '}
            <code className="rounded bg-cream px-1">{'{pages}'}</code>{' '}
            <code className="rounded bg-cream px-1">{'{title}'}</code>{' '}
            <code className="rounded bg-cream px-1">{'{date}'}</code>.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starting page number" htmlFor="hf-start" hint="Useful when this file is one chapter.">
              <Input
                id="hf-start"
                type="number"
                min={1}
                max={9999}
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
                inputMode="numeric"
                disabled={busy}
              />
            </Field>
            <Field label="Colour" htmlFor="hf-color">
              <div className="flex h-11 items-center gap-3">
                <input
                  id="hf-color"
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  disabled={busy}
                  className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-white p-1"
                />
                <span className="font-mono text-xs uppercase text-ink-muted">{color}</span>
              </div>
            </Field>
            <Field label="Text size" htmlFor="hf-size" hint={`${fontSize} pt`}>
              <input
                id="hf-size"
                type="range"
                min={6}
                max={24}
                step={1}
                value={fontSize}
                onChange={(event) => setFontSize(Number(event.target.value))}
                disabled={busy}
                className="w-full accent-mint-600"
              />
            </Field>
            <Field label="Distance from edge" htmlFor="hf-margin" hint={`${margin} pt`}>
              <input
                id="hf-margin"
                type="range"
                min={8}
                max={100}
                step={2}
                value={margin}
                onChange={(event) => setMargin(Number(event.target.value))}
                disabled={busy}
                className="w-full accent-mint-600"
              />
            </Field>
          </div>

          <Checkbox
            label="Skip the first page"
            description="Keep the cover clean while numbering the rest."
            checked={skipFirst}
            onChange={(event) => setSkipFirst(event.target.checked)}
            disabled={busy}
          />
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="header-footer" /> : null}

      <RunBar
        label="Add header / footer"
        onRun={apply}
        disabled={!single.file || !ready || single.loadingFile}
        busy={busy}
        icon={<PanelTop className="h-4 w-4" aria-hidden="true" />}
        note="Text is drawn in the margin as a new layer. Original content stays intact."
      />
    </Card>
  );
}
