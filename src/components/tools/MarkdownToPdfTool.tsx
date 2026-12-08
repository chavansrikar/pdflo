'use client';

import { useEffect, useState } from 'react';
import { FileCode2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Card, Field } from '@/components/ui';
import { useFileItem } from '@/hooks/use-file-item';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { markdownToPdf } from '@/lib/convert/markdown-to-pdf';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';

const TEXTAREA_CLASS =
  'min-h-[200px] w-full resize-y rounded-xl border border-line bg-white px-3.5 py-3 font-mono text-[13px] leading-relaxed text-ink shadow-inset placeholder:text-ink-muted/60 focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 disabled:cursor-not-allowed disabled:bg-cream disabled:text-ink-muted';

function outputBase(name: string): string {
  return safeBaseName(name.replace(/\.[^.]+$/, ''));
}

export function MarkdownToPdfTool() {
  const input = useFileItem(['.md', '.markdown', '.txt'], 2 * 1024 * 1024);
  const runner = useTaskRunner('markdown-to-pdf');
  const [markdown, setMarkdown] = useState('');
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
        if (!cancelled) setMarkdown(value);
      })
      .catch(() => {
        if (!cancelled) setInputError('That file could not be read as text. Save it as UTF-8 Markdown and try again.');
      })
      .finally(() => {
        if (!cancelled) setReading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item, setInputError]);

  async function convert() {
    if (!markdown.trim()) return;
    const file = input.item;
    await runner.run('markdown-to-pdf', async () => {
      const bytes = await markdownToPdf(markdown);
      return {
        name: file ? `${outputBase(file.name)}-converted.pdf` : 'markdown-document.pdf',
        blob: bytesToBlob(bytes),
        meta: `${formatBytes(bytes.byteLength)} PDF`,
        note: 'Headings, lists, tables, quotes, and code blocks are kept. Links are styled but not clickable, and web images are omitted.',
      };
    });
  }

  const error = runner.error ?? input.error;
  const busy = runner.busy || reading;

  return (
    <Card className="p-4 sm:p-6">
      <div className="space-y-5">
        <Field
          label="Markdown"
          htmlFor="markdown-source"
          hint="Paste Markdown or choose a .md file. Up to 2 MB per run."
        >
          <textarea
            id="markdown-source"
            value={markdown}
            onChange={(event) => {
              setMarkdown(event.target.value);
              runner.reset();
            }}
            placeholder={'# Title\n\nSome **bold** text and a list:\n\n- First item\n- Second item'}
            className={TEXTAREA_CLASS}
            disabled={busy}
          />
        </Field>

        {item ? (
          <FileSummary
            name={item.name}
            size={item.size}
            meta={reading ? 'Reading...' : 'Markdown file'}
            onRemove={() => input.clear()}
            disabled={busy}
          />
        ) : (
          <Dropzone
            compact
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            multiple={false}
            title="Or choose a Markdown file"
            hint=".md, .markdown, or .txt. The file is read in this tab."
            onFiles={(files) => {
              runner.reset();
              input.addFiles(files);
            }}
            disabled={busy}
          />
        )}
      </div>

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {runner.result ? (
        <ResultPanel result={runner.result} onReset={() => runner.reset()} tool="markdown-to-pdf" />
      ) : null}

      <RunBar
        label="Create PDF"
        onRun={() => void convert()}
        disabled={!markdown.trim() || reading}
        busy={runner.busy}
        icon={<FileCode2 className="h-4 w-4" aria-hidden="true" />}
        note="GitHub-flavored Markdown is supported. Raw HTML uses the same simple layout engine; scripts and styles are ignored."
      />
    </Card>
  );
}
