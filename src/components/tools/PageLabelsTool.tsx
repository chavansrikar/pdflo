'use client';

import { useMemo, useState } from 'react';
import { ListOrdered } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { addPageLabels, type PageLabelRange } from '@/lib/pdf/labels';

export function PageLabelsTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('page-labels');
  const [frontPages, setFrontPages] = useState('0');
  const [startAt, setStartAt] = useState('1');
  const [prefix, setPrefix] = useState('');

  const preview = useMemo(() => {
    const front = Math.max(0, Math.min(50, Number.parseInt(frontPages, 10) || 0));
    const start = Math.max(1, Number.parseInt(startAt, 10) || 1);
    if (!single.file) return { front, start, ranges: [] as PageLabelRange[], error: null };
    if (front >= single.file.pages) {
      return { front, start, ranges: [] as PageLabelRange[], error: 'Front pages must be fewer than the document.' };
    }
    const ranges: PageLabelRange[] = [];
    if (front > 0) ranges.push({ start: 1, style: 'roman-lower', first: 1 });
    ranges.push({
      start: front + 1,
      style: 'decimal',
      first: start,
      ...(prefix.trim() ? { prefix: prefix.trim() } : {}),
    });
    return { front, start, ranges, error: null };
  }, [frontPages, startAt, prefix, single.file]);

  const errorMessage = error ?? single.fileError ?? preview.error;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function apply() {
    if (!single.file || !preview.ranges.length) return;
    const file = single.file;
    single.setFileError(null);

    await run('page-labels', async () => {
      const bytes = await addPageLabels(file, preview.ranges);
      return {
        name: `${safeBaseName(file.name)}-labelled.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} pages · ${preview.front ? `i–${preview.front} then ` : ''}${preview.start} onward · ${formatBytes(bytes.byteLength)}`,
        note: 'Page labels change what PDF viewers show in the page navigator. The page content is unchanged.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!single.file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Show roman numerals for front matter, then start your main numbering wherever you want."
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

          <fieldset className="space-y-3" disabled={busy}>
            <legend className="text-sm font-medium text-ink">How should pages be labelled?</legend>
            <Field
              label="Front-matter pages"
              htmlFor="label-front"
              hint="These show as i, ii, iii. Use 0 if you do not need them."
              className="max-w-xs"
            >
              <Input
                id="label-front"
                type="number"
                min={0}
                max={Math.max(0, single.file.pages - 1)}
                value={frontPages}
                onChange={(event) => setFrontPages(event.target.value)}
              />
            </Field>
            <Field
              label="Main section starts at"
              htmlFor="label-start"
              hint="The number shown on the first page after the front matter."
              className="max-w-xs"
            >
              <Input
                id="label-start"
                type="number"
                min={1}
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
              />
            </Field>
            <Field
              label="Prefix"
              htmlFor="label-prefix"
              hint="Optional, for example A- or Fig."
              className="max-w-xs"
            >
              <Input
                id="label-prefix"
                value={prefix}
                onChange={(event) => setPrefix(event.target.value)}
                placeholder="None"
              />
            </Field>
            {!preview.error ? (
              <Alert tone="info">
                {preview.front > 0 ? `Pages 1–${preview.front}: i, ii, iii… ` : ''}
                Then page {preview.front + 1}: {preview.start}
                {preview.ranges[preview.ranges.length - 1]?.prefix ?? ''}
              </Alert>
            ) : null}
          </fieldset>
        </div>
      )}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="page-labels" /> : null}

      <RunBar
        label="Add page labels"
        onRun={apply}
        disabled={!single.file || !preview.ranges.length}
        busy={busy}
        icon={<ListOrdered className="h-4 w-4" aria-hidden="true" />}
        note="Only the viewer's page numbers change. Content and layout stay the same."
      />
    </Card>
  );
}
