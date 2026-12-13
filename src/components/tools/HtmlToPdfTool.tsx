'use client';

import { useEffect, useState } from 'react';
import { Code2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Card, Field, Input, Select } from '@/components/ui';
import { useFileItem } from '@/hooks/use-file-item';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { htmlToPdfDetailed, type HtmlPdfOptions } from '@/lib/convert/html-layout';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';

const TEXTAREA_CLASS =
  'min-h-[200px] w-full resize-y rounded-xl border border-line bg-white px-3.5 py-3 font-mono text-[13px] leading-relaxed text-ink shadow-inset placeholder:text-ink-muted/60 focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 disabled:cursor-not-allowed disabled:bg-cream disabled:text-ink-muted';

function outputBase(name: string): string {
  return safeBaseName(name.replace(/\.[^.]+$/, ''));
}

function parseMargin(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 48;
  return Math.min(144, Math.max(18, Math.round(parsed)));
}

export function HtmlToPdfTool() {
  const input = useFileItem(['.html', '.htm'], 2 * 1024 * 1024);
  const runner = useTaskRunner('html-to-pdf');
  const [html, setHtml] = useState('');
  const [pageSize, setPageSize] = useState<NonNullable<HtmlPdfOptions['pageSize']>>('a4');
  const [margin, setMargin] = useState('48');
  const [title, setTitle] = useState('');
  const [reading, setReading] = useState(false);

  const item = input.item;
  const setInputError = input.setError;

  useEffect(() => {
    if (!item) return;
    // Size-check from the File itself before reading it into memory.
    if (item.file.size > 2 * 1024 * 1024 || item.size > 2 * 1024 * 1024) {
      setInputError('This file is larger than 2 MB. Split it into smaller HTML documents and try again.');
      return;
    }
    let cancelled = false;
    setReading(true);
    item.file
      .text()
      .then((value) => {
        if (cancelled) return;
        setHtml(value);
        setTitle((current) => (current.trim() ? current : outputBase(item.name)));
      })
      .catch(() => {
        if (!cancelled) setInputError('That file could not be read as text. Save it as UTF-8 HTML and try again.');
      })
      .finally(() => {
        if (!cancelled) setReading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item, setInputError]);

  async function convert() {
    if (!html.trim()) return;
    const file = input.item;
    const safeMargin = parseMargin(margin);

    await runner.run('html-to-pdf', async () => {
      const { bytes, omittedRemoteImages, omittedImages } = await htmlToPdfDetailed(html, {
        pageSize,
        margin: safeMargin,
        title: title.trim() || (file ? outputBase(file.name) : 'HTML document'),
      });
      const name = file
        ? `${outputBase(file.name)}-converted.pdf`
        : title.trim()
          ? `${safeBaseName(title)}-document.pdf`
          : 'html-document.pdf';
      const omittedNote =
        omittedRemoteImages > 0
          ? ` ${omittedRemoteImages} remote ${omittedRemoteImages === 1 ? 'image was' : 'images were'} omitted (only embedded data: images are included).`
          : omittedImages > 0
            ? ` ${omittedImages} ${omittedImages === 1 ? 'image was' : 'images were'} omitted because ${omittedImages === 1 ? 'it' : 'they'} could not be embedded.`
            : '';
      return {
        name,
        blob: bytesToBlob(bytes),
        meta: `${formatBytes(bytes.byteLength)} PDF`,
        note: `Complex CSS, web fonts, animations, and scripts are ignored. Images from other sites are omitted; embedded data: images are kept.${omittedNote}`,
      };
    });
  }

  const error = runner.error ?? input.error;
  const busy = runner.busy || reading;

  return (
    <Card className="p-4 sm:p-6">
      <div className="space-y-5">
        <Field
          label="HTML"
          htmlFor="html-source"
          hint="Paste HTML or choose a .html file. Up to 2 MB per run. Scripts and styles are ignored."
        >
          <textarea
            id="html-source"
            value={html}
            onChange={(event) => {
              setHtml(event.target.value);
              runner.reset();
            }}
            placeholder={'<h1>Title</h1>\n<p>Some <strong>bold</strong> text.</p>'}
            className={TEXTAREA_CLASS}
            disabled={busy}
          />
        </Field>

        {item ? (
          <FileSummary
            name={item.name}
            size={item.size}
            meta={reading ? 'Reading...' : 'HTML file'}
            onRemove={() => input.clear()}
            disabled={busy}
          />
        ) : (
          <Dropzone
            compact
            accept=".html,.htm,text/html"
            multiple={false}
            title="Or choose an HTML file"
            hint=".html or .htm. The file is read in this tab."
            onFiles={(files) => {
              runner.reset();
              input.addFiles(files);
            }}
            disabled={busy}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Page size" htmlFor="html-page-size">
            <Select
              id="html-page-size"
              value={pageSize}
              onChange={(event) => {
                setPageSize(event.target.value as NonNullable<HtmlPdfOptions['pageSize']>);
                runner.reset();
              }}
              disabled={busy}
            >
              <option value="a4">A4</option>
              <option value="letter">US Letter</option>
            </Select>
          </Field>
          <Field
            label="Margin"
            htmlFor="html-margin"
            hint={`${parseMargin(margin)} pt of white space on every side`}
          >
            <Input
              id="html-margin"
              type="number"
              min={18}
              max={144}
              step={2}
              value={margin}
              onChange={(event) => {
                setMargin(event.target.value);
                runner.reset();
              }}
              disabled={busy}
            />
          </Field>
        </div>

        <Field
          label="PDF title"
          htmlFor="html-title"
          hint="Used in document properties and in the file name when you paste HTML."
        >
          <Input
            id="html-title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              runner.reset();
            }}
            placeholder="My document"
            maxLength={120}
            disabled={busy}
          />
        </Field>
      </div>

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {runner.result ? (
        <ResultPanel result={runner.result} onReset={() => runner.reset()} tool="html-to-pdf" />
      ) : null}

      <RunBar
        label="Create PDF"
        onRun={() => void convert()}
        disabled={!html.trim() || reading}
        busy={runner.busy}
        icon={<Code2 className="h-4 w-4" aria-hidden="true" />}
        note="This is a simple layout engine: structure is kept, exact browser rendering is not. Links are styled but not clickable."
      />
    </Card>
  );
}
