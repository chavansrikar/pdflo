'use client';

import { useEffect, useState } from 'react';
import { Type } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Card, Field, Select } from '@/components/ui';
import { useFileItem } from '@/hooks/use-file-item';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { textToPdf } from '@/lib/convert/text-to-pdf';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';

const TEXTAREA_CLASS =
  'min-h-[200px] w-full resize-y rounded-xl border border-line bg-white px-3.5 py-3 font-mono text-[13px] leading-relaxed text-ink shadow-inset placeholder:text-ink-muted/60 focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 disabled:cursor-not-allowed disabled:bg-cream disabled:text-ink-muted';

function outputBase(name: string): string {
  return safeBaseName(name.replace(/\.[^.]+$/, ''));
}

export function TextToPdfTool() {
  const input = useFileItem(['.txt'], 2 * 1024 * 1024);
  const runner = useTaskRunner('text-to-pdf');
  const [text, setText] = useState('');
  const [fontSize, setFontSize] = useState(11);
  const [reading, setReading] = useState(false);

  const item = input.item;
  const setInputError = input.setError;

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    setReading(true);
    item.file
      .text()
      .then((value) => {
        if (!cancelled) setText(value);
      })
      .catch(() => {
        if (!cancelled) setInputError('That file could not be read as text. Save it as UTF-8 .txt and try again.');
      })
      .finally(() => {
        if (!cancelled) setReading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item, setInputError]);

  async function convert() {
    if (!text.trim()) return;
    const file = input.item;
    await runner.run('text-to-pdf', async () => {
      const bytes = await textToPdf(text, { fontSize });
      return {
        name: file ? `${outputBase(file.name)}-converted.pdf` : 'text-document.pdf',
        blob: bytesToBlob(bytes),
        meta: `${formatBytes(bytes.byteLength)} PDF`,
        note: 'Blank lines are kept and long lines wrap. Plain text has no styling to preserve.',
      };
    });
  }

  const error = runner.error ?? input.error;
  const busy = runner.busy || reading;

  return (
    <Card className="p-4 sm:p-6">
      <div className="space-y-5">
        <Field
          label="Text"
          htmlFor="text-source"
          hint="Paste plain text or choose a .txt file. Up to 1 MB per run."
        >
          <textarea
            id="text-source"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              runner.reset();
            }}
            placeholder={'Paste text here.\n\nBlank lines are kept.'}
            className={TEXTAREA_CLASS}
            disabled={busy}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="min-w-0">
            {item ? (
              <FileSummary
                name={item.name}
                size={item.size}
                meta={reading ? 'Reading...' : 'Text file'}
                onRemove={() => input.clear()}
                disabled={busy}
              />
            ) : (
              <Dropzone
                compact
                accept=".txt,text/plain"
                multiple={false}
                title="Or choose a .txt file"
                hint="The file is read in this tab. Nothing is uploaded."
                onFiles={(files) => {
                  runner.reset();
                  input.addFiles(files);
                }}
                disabled={busy}
              />
            )}
          </div>
          <Field label="Text size" htmlFor="text-font-size" hint={`${fontSize} pt`}>
            <Select
              id="text-font-size"
              value={fontSize}
              onChange={(event) => {
                setFontSize(Number(event.target.value));
                runner.reset();
              }}
              disabled={busy}
            >
              <option value={10}>10 pt</option>
              <option value={11}>11 pt</option>
              <option value={12}>12 pt</option>
              <option value={14}>14 pt</option>
            </Select>
          </Field>
        </div>
      </div>

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {runner.result ? (
        <ResultPanel result={runner.result} onReset={() => runner.reset()} tool="text-to-pdf" />
      ) : null}

      <RunBar
        label="Create PDF"
        onRun={() => void convert()}
        disabled={!text.trim() || reading}
        busy={runner.busy}
        icon={<Type className="h-4 w-4" aria-hidden="true" />}
        note="Text stays in this tab. Long lines wrap at word boundaries; very long words are split."
      />
    </Card>
  );
}
