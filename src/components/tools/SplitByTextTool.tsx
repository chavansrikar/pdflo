'use client';

import { useState } from 'react';
import { Scissors } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { splitByText, type TextMatchMode } from '@/lib/pdf/split-text';

const MAX_LISTED_MATCHES = 10;

export function SplitByTextTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('split-by-text');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<TextMatchMode>('contains');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [startAtFirstMatch, setStartAtFirstMatch] = useState(false);

  const file = single.file;
  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  function changeQuery(value: string) {
    reset();
    setQuery(value);
  }

  async function split() {
    if (!file) return;
    single.setFileError(null);
    const current = file;
    const currentQuery = query;
    const currentMode = mode;
    const currentCaseSensitive = caseSensitive;
    const currentStartAtFirstMatch = startAtFirstMatch;

    await run('split-by-text', async () => {
      const { files, matchPages, ranges } = await splitByText(current, currentQuery, {
        mode: currentMode,
        caseSensitive: currentCaseSensitive,
        startAtFirstMatch: currentStartAtFirstMatch,
      });
      const totalBytes = files.reduce((sum, part) => sum + part.bytes.byteLength, 0);
      const listedMatches =
        matchPages.length <= MAX_LISTED_MATCHES
          ? matchPages.join(', ')
          : `${matchPages.slice(0, MAX_LISTED_MATCHES).join(', ')}, …`;
      const matchCount = `${matchPages.length} matching ${matchPages.length === 1 ? 'page' : 'pages'} found`;
      return {
        name: `${safeBaseName(current.name)}-by-text.zip`,
        outputs: files.map((part) => ({
          name: part.name,
          data: part.bytes,
          mime: 'application/pdf',
        })),
        outputMode: 'zip' as const,
        meta: `${files.length} ${files.length === 1 ? 'PDF' : 'PDFs'} · ${formatBytes(totalBytes)}`,
        note: `${matchCount} (page${matchPages.length === 1 ? '' : 's'} ${listedMatches}). Created ${files.length} ${
          files.length === 1 ? 'PDF' : 'PDFs'
        }: ${ranges.map((range) => (range.from === range.to ? `${range.from}` : `${range.from}–${range.to}`)).join(', ')}. The ZIP is ready when you download. Individual PDFs are also listed below.`,
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="A searchable PDF whose text marks where each new part should start. Nothing is uploaded — it stays in this tab."
          disabled={busy}
        />
      ) : (
        <div className="space-y-5">
          <FileList
            items={[
              {
                id: file.id,
                name: file.name,
                size: file.size,
                data: file.data,
                meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'}`,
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

          <fieldset className="space-y-4" disabled={busy}>
            <Field
              label="Start a new part before pages containing"
              hint="A new part starts before each page that matches. Scanned PDFs without a text layer cannot be searched — make the PDF searchable first."
              htmlFor="split-text-query"
              className="max-w-md"
            >
              <Input
                id="split-text-query"
                className="min-h-[44px]"
                value={query}
                onChange={(event) => changeQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void split();
                  }
                }}
                placeholder="Chapter 1"
                autoCapitalize="off"
                spellCheck={false}
                disabled={busy}
              />
            </Field>

            <Field label="Match whole lines, or text anywhere on the page?">
              <SegmentedControl label="Text match mode">
                <RadioPill
                  name="split-text-mode"
                  value="contains"
                  checked={mode === 'contains'}
                  onChange={(value) => {
                    reset();
                    setMode(value as TextMatchMode);
                  }}
                >
                  Contains text
                </RadioPill>
                <RadioPill
                  name="split-text-mode"
                  value="exact-line"
                  checked={mode === 'exact-line'}
                  onChange={(value) => {
                    reset();
                    setMode(value as TextMatchMode);
                  }}
                >
                  Exact line
                </RadioPill>
              </SegmentedControl>
            </Field>

            <div className="space-y-3">
              <Checkbox
                label="Match case"
                description="Leave off to ignore upper and lower case."
                checked={caseSensitive}
                onChange={(event) => {
                  reset();
                  setCaseSensitive(event.target.checked);
                }}
                disabled={busy}
              />
              <Checkbox
                label="Start the first part at the first match"
                description="Pages before the first match are left out. Leave off to keep them as part 1."
                checked={startAtFirstMatch}
                onChange={(event) => {
                  reset();
                  setStartAtFirstMatch(event.target.checked);
                }}
                disabled={busy}
              />
            </div>
          </fieldset>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="split-by-text" /> : null}

      <RunBar
        label="Split by text"
        onRun={split}
        disabled={!file || single.loadingFile}
        busy={busy}
        icon={<Scissors className="h-4 w-4" aria-hidden="true" />}
        note="Pages are copied, not re-rendered. Quality is unchanged."
      />

      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        Results arrive as a ZIP with one PDF per part. Your original file is never modified.
      </p>
    </Card>
  );
}
