'use client';

import { useMemo, useState } from 'react';
import { Copy, FileText } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { extractPdfText, textToMarkdown } from '@/lib/pdf/text';

type OutputFormat = 'txt' | 'markdown';
type PageChoice = 'all' | 'custom';

export function PdfToTextTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('pdf-to-text');
  const [format, setFormat] = useState<OutputFormat>('txt');
  const [pageChoice, setPageChoice] = useState<PageChoice>('all');
  const [pageInput, setPageInput] = useState('1-');
  const [pageMarkers, setPageMarkers] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selection = useMemo(() => {
    if (!single.file) return null;
    if (pageChoice === 'all') {
      return {
        pages: undefined as number[] | undefined,
        count: single.file.pages,
        error: null as string | null,
      };
    }
    try {
      const pages = rangesToPageIndices(parsePageRanges(pageInput, single.file.pages)).map(
        (index) => index + 1,
      );
      return { pages, count: pages.length, error: null };
    } catch (caught) {
      return {
        pages: [] as number[],
        count: 0,
        error: caught instanceof Error ? caught.message : 'Check the page numbers.',
      };
    }
  }, [single.file, pageChoice, pageInput]);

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

  async function extract() {
    if (!single.file || !selection || selection.error) return;
    const file = single.file;
    const chosenFormat = format;
    const markers = pageMarkers;
    single.setFileError(null);

    await run('pdf-to-text', async () => {
      const extracted = await extractPdfText(file, {
        pages: selection.pages,
        pageMarkers: markers,
      });
      const text =
        chosenFormat === 'markdown' ? textToMarkdown(extracted, file.name) : extracted.text;
      setPreview(text.slice(0, 1600));
      return {
        name: `${safeBaseName(file.name)}.${chosenFormat === 'markdown' ? 'md' : 'txt'}`,
        blob: new Blob([text], {
          type: chosenFormat === 'markdown' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
        }),
        meta: `${selection.count} ${selection.count === 1 ? 'page' : 'pages'} · ${formatBytes(new Blob([text]).size)}`,
        note: 'Text is copied from the PDF text layer. Columns and table layout may not be preserved.',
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
          hint="Pull out the selectable text layer, not a screenshot of the page."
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
            <Field label="Output format">
              <SegmentedControl label="Output format">
                <RadioPill
                  name="text-format"
                  value="txt"
                  checked={format === 'txt'}
                  onChange={(value) => setFormat(value as OutputFormat)}
                >
                  Plain text
                </RadioPill>
                <RadioPill
                  name="text-format"
                  value="markdown"
                  checked={format === 'markdown'}
                  onChange={(value) => setFormat(value as OutputFormat)}
                >
                  Markdown
                </RadioPill>
              </SegmentedControl>
            </Field>

            <Field label="Page selection">
              <SegmentedControl label="Page selection">
                <RadioPill
                  name="text-pages"
                  value="all"
                  checked={pageChoice === 'all'}
                  onChange={() => setPageChoice('all')}
                >
                  All pages
                </RadioPill>
                <RadioPill
                  name="text-pages"
                  value="custom"
                  checked={pageChoice === 'custom'}
                  onChange={() => setPageChoice('custom')}
                >
                  Choose pages
                </RadioPill>
              </SegmentedControl>
            </Field>
          </div>

          {pageChoice === 'custom' ? (
            <Field label="Pages" htmlFor="text-page-input" hint="Ranges like 1-3, 7, 10- are fine.">
              <Input
                id="text-page-input"
                value={pageInput}
                onChange={(event) => setPageInput(event.target.value)}
                placeholder="1-3, 7, 10-"
                spellCheck={false}
                autoCapitalize="off"
                disabled={busy}
              />
            </Field>
          ) : null}

          {selection?.error ? <Alert tone="warning">{selection.error}</Alert> : null}

          <Checkbox
            label="Add page markers"
            description="Insert “--- Page N ---” between pages in the plain-text output. Markdown already uses page headings."
            checked={pageMarkers}
            onChange={(event) => setPageMarkers(event.target.checked)}
            disabled={busy}
          />

          <Alert tone="info">
            Scanned PDFs without a text layer will not produce text. PDFNest does not upload the file to an
            OCR service; if this is a scan, use a local OCR app first.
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="pdf-to-text" /> : null}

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
        label="Extract text"
        onRun={extract}
        disabled={!single.file || !selection || Boolean(selection.error) || single.loadingFile}
        busy={busy}
        icon={<FileText className="h-4 w-4" aria-hidden="true" />}
        note="Runs with pdf.js in this tab. No OCR, no upload, no server copy."
      />
    </Card>
  );
}
