'use client';

import { useMemo, useState } from 'react';
import { Copy, FileSpreadsheet } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input } from '@/components/ui';
import { Progress } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { toCsv } from '@/lib/csv';
import { extractPdfText } from '@/lib/pdf/text';
import { parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { extractPdfTable } from '@/lib/pdf/csv-table';

export function PdfToCsvTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('pdf-to-csv');
  const [pageInput, setPageInput] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selection = useMemo(() => {
    if (!single.file) return { pages: [] as number[], error: null as string | null };
    const trimmed = pageInput.trim();
    if (!trimmed || trimmed.toLowerCase() === 'all') {
      return { pages: [] as number[], error: null as string | null };
    }
    try {
      return {
        pages: rangesToPageIndices(parsePageRanges(trimmed, single.file.pages)).map((page) => page + 1),
        error: null as string | null,
      };
    } catch (caught) {
      return {
        pages: [] as number[],
        error: caught instanceof Error ? caught.message : 'Check the page numbers.',
      };
    }
  }, [single.file, pageInput]);

  const errorMessage = error ?? single.fileError ?? selection.error;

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
    if (!single.file || selection.error) return;
    const file = single.file;
    const pages = selection.pages;
    single.setFileError(null);

    await run('pdf-to-csv', async () => {
      // extractPdfText confirms there is a real text layer and gives us a
      // single-column fallback when the positioned table is not readable.
      const extracted = await extractPdfText({ name: file.name, data: file.data }, { pages });
      const rows = await extractPdfTable(
        { name: file.name, data: file.data },
        { pages, fallbackPages: extracted.pages },
        (done, total) => setProgress({ done, total, label: `Reading page ${done} of ${total}…` }),
      );
      const csv = toCsv(rows);
      setPreview(csv.slice(0, 1600));
      return {
        name: `${safeBaseName(file.name)}.csv`,
        blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        meta: `${rows.length} ${rows.length === 1 ? 'row' : 'rows'} · ${formatBytes(new Blob([csv]).size)}`,
        note: 'Text-first, not Excel: values come from the PDF text layer, clustered into rows and columns. Complex layouts, merged cells, and graphics-only tables will not match the original.',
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
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!single.file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Turn a text-based table into an RFC 4180 CSV file, locally in your browser."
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

          <Field
            label="Pages"
            htmlFor="pdf-csv-pages"
            hint="Leave blank for every page. Ranges like 1-3, 7 are fine."
          >
            <Input
              id="pdf-csv-pages"
              value={pageInput}
              onChange={(event) => setPageInput(event.target.value)}
              placeholder="All pages"
              spellCheck={false}
              autoCapitalize="off"
              disabled={busy}
            />
          </Field>

          <Alert tone="info">
            This is a text-first converter, not an Excel import. It needs a searchable text layer;
            for scans, run <strong>Make PDF searchable</strong> first. Columns, merged cells, and
            formatting are not preserved.
          </Alert>
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading PDF…
        </p>
      ) : null}

      {progress ? (
        <div className="mt-4">
          <Progress value={progress.total ? (progress.done / progress.total) * 100 : 0} label={progress.label} />
        </div>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="pdf-to-csv" /> : null}

      {preview && result ? (
        <div className="mt-4 rounded-xl border border-line bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <p className="text-xs font-medium text-ink">Quick preview</p>
            <button
              type="button"
              onClick={() => void copyPreview()}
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
        label="Convert to CSV"
        onRun={convert}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<FileSpreadsheet className="h-4 w-4" aria-hidden="true" />}
        note="CSV is written locally with RFC 4180 quoting. No upload, no account."
      />
    </Card>
  );
}
