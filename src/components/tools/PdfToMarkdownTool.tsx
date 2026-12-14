'use client';

import { useState } from 'react';
import { Copy, FileText } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { pdfToMarkdown } from '@/lib/convert/pdf-to-markdown';
import { formatBytes, safeBaseName } from '@/lib/format';

export function PdfToMarkdownTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('pdf-to-markdown');
  const [pageSeparator, setPageSeparator] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    setPreview(null);
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
    setPreview(null);
  }

  async function convert() {
    if (!single.file) return;
    const file = single.file;
    const separators = pageSeparator;
    single.setFileError(null);

    await run('pdf-to-markdown', async () => {
      const { markdown, meta } = await pdfToMarkdown(file, { pageSeparator: separators });
      setPreview(markdown.slice(0, 1600));
      return {
        name: `${safeBaseName(file.name)}.md`,
        blob: new Blob([markdown], { type: 'text/markdown;charset=utf-8' }),
        meta: `${meta.pageCount} ${meta.pageCount === 1 ? 'page' : 'pages'} · ${meta.lineCount} ${meta.lineCount === 1 ? 'line' : 'lines'} · ${formatBytes(new Blob([markdown]).size)}`,
        note: 'Headings, lists, and simple tables are inferred from text size and spacing. Review the Markdown before publishing.',
      };
    });
  }

  async function copyPreview() {
    if (!preview) return;
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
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
          hint="Convert the selectable text layer to Markdown. Scans need Make PDF searchable (OCR) first."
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

          <Checkbox
            label="Add page separator comments"
            description="Insert <!-- page N --> between pages so you can see where each PDF page starts in the Markdown."
            checked={pageSeparator}
            onChange={(event) => setPageSeparator(event.target.checked)}
            disabled={busy}
          />

          <Alert tone="info">
            Structure is detected heuristically from text size, spacing, and column alignment — headings,
            lists, and simple tables are inferred, not read from PDF tags. Scanned PDFs without a text layer
            will not produce Markdown; run Make PDF searchable (OCR) first.
          </Alert>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="pdf-to-markdown" /> : null}

      {preview && result ? (
        <div className="mt-4 rounded-xl border border-line bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <p className="text-xs font-medium text-ink">Quick preview</p>
            <button
              type="button"
              onClick={copyPreview}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-mint-700 transition-colors hover:bg-mint-50"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words px-4 py-3 text-[11px] leading-relaxed text-ink-muted">
            {preview}
            {preview.length >= 1600 ? '\n…' : ''}
          </pre>
        </div>
      ) : null}

      <RunBar
        label="Convert to Markdown"
        onRun={convert}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<FileText className="h-4 w-4" aria-hidden="true" />}
        note="Runs with pdf.js in this tab. Structure is inferred heuristically. No OCR, no upload, no server copy."
      />
    </Card>
  );
}
