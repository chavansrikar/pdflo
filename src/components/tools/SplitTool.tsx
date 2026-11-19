'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, Scissors } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { datedName, formatBytes, safeBaseName } from '@/lib/format';
import { makeZip } from '@/lib/pdf/download';
import { buildSplitGroups, describeSplitGroups, type SplitMode } from '@/lib/pdf/ranges';
import { splitPdf } from '@/lib/pdf/split';

export function SplitTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('split');
  const [mode, setMode] = useState<SplitMode>('each');
  const [everyN, setEveryN] = useState('2');
  const [ranges, setRanges] = useState('1-');

  const preview = useMemo(() => {
    if (!single.file) return null;
    try {
      const groups = buildSplitGroups(mode, single.file.pages, {
        everyN: Number(everyN),
        customRanges: ranges,
      });
      return { groups, summary: describeSplitGroups(groups), error: null as string | null };
    } catch (caught) {
      return {
        groups: [],
        summary: '',
        error: caught instanceof Error ? caught.message : 'Check the split settings.',
      };
    }
  }, [mode, single.file, everyN, ranges]);

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function split() {
    if (!single.file || !preview || preview.error) return;
    single.setFileError(null);
    const file = single.file;
    const groups = preview.groups;

    await run('split', async () => {
      const outputs = await splitPdf(file, groups);
      const zip = await makeZip(outputs);
      return {
        name: `${safeBaseName(file.name)}-split.zip`,
        blob: zip,
        meta: `${outputs.length} ${outputs.length === 1 ? 'PDF' : 'PDFs'} · ${formatBytes(zip.size)}`,
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6">
      {!single.file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="The document you want to split. Nothing is uploaded — it stays in this tab."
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
                meta: `${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'}`,
              },
            ]}
            onRemove={startOver}
            showOrder={false}
            disabled={busy}
          />

          <fieldset className="space-y-3" disabled={busy}>
            <legend className="text-sm font-medium text-ink">How should Sheaf split it?</legend>
            <SegmentedControl label="Split mode">
              <RadioPill name="split-mode" value="each" checked={mode === 'each'} onChange={(value) => setMode(value as SplitMode)}>
                Every page
              </RadioPill>
              <RadioPill name="split-mode" value="every" checked={mode === 'every'} onChange={(value) => setMode(value as SplitMode)}>
                Every N pages
              </RadioPill>
              <RadioPill
                name="split-mode"
                value="ranges"
                checked={mode === 'ranges'}
                onChange={(value) => setMode(value as SplitMode)}
              >
                Custom ranges
              </RadioPill>
            </SegmentedControl>

            {mode === 'every' ? (
              <Field
                label="Pages per file"
                hint={`This PDF has ${single.file.pages} pages.`}
                htmlFor="split-every"
                className="max-w-xs"
              >
                <Input
                  id="split-every"
                  type="number"
                  min={1}
                  max={single.file.pages}
                  value={everyN}
                  onChange={(event) => setEveryN(event.target.value)}
                  inputMode="numeric"
                />
              </Field>
            ) : null}

            {mode === 'ranges' ? (
              <Field
                label="Page ranges"
                hint="Separate each output file with a comma. 1-3, 5, 8-12 creates three PDFs. Open ranges such as 12- or -5 are fine."
                htmlFor="split-ranges"
                className="max-w-md"
              >
                <Input
                  id="split-ranges"
                  value={ranges}
                  onChange={(event) => setRanges(event.target.value)}
                  placeholder="1-3, 5, 8-12"
                  spellCheck={false}
                  autoCapitalize="off"
                />
              </Field>
            ) : null}

            {preview?.error ? (
              <Alert tone="warning">{preview.error}</Alert>
            ) : preview ? (
              <p className="flex items-center gap-1.5 text-xs text-mint-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {preview.summary}
              </p>
            ) : null}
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="split" /> : null}

      <RunBar
        label={preview && !preview.error ? `Split into ${preview.groups.length} ${preview.groups.length === 1 ? 'file' : 'files'}` : 'Split PDF'}
        onRun={split}
        disabled={!single.file || !preview || Boolean(preview.error) || single.loadingFile}
        busy={busy}
        icon={<Scissors className="h-4 w-4" aria-hidden="true" />}
        note="Pages are copied, not re-rendered. Quality is unchanged."
      />

      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        Results arrive as a ZIP with one PDF per output. Your original file is never modified.
      </p>
    </Card>
  );
}
