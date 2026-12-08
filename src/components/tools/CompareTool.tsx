'use client';

import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { ArrowRightLeft, FilePlus2, FileX2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Badge, Button, Card, Field, Select } from '@/components/ui';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { comparePdfs, type CompareResult } from '@/lib/pdf/compare';

type DiffPreview = { page: number; url: string; difference: number; changed: boolean };

function fileLabel(index: number): string {
  return index === 0 ? 'Original PDF' : 'New PDF';
}

function differenceLabel(value: number): string {
  if (value >= 0.999) return 'Added or missing';
  return `${(value * 100).toFixed(value < 0.01 ? 2 : 1)}% changed`;
}

export function CompareTool() {
  const original = useSinglePdf();
  const updated = useSinglePdf();
  const runner = useTaskRunner('compare');

  const [report, setReport] = useState<CompareResult | null>(null);
  const [previews, setPreviews] = useState<DiffPreview[]>([]);
  const [dpi, setDpi] = useState(120);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      for (const url of urls.current) URL.revokeObjectURL(url);
      urls.current = [];
    };
  }, []);

  function clearPreviews() {
    for (const url of urls.current) URL.revokeObjectURL(url);
    urls.current = [];
    setPreviews([]);
    setReport(null);
  }

  function resetAll() {
    runner.reset();
    original.clear();
    updated.clear();
    clearPreviews();
  }

  function chooseFiles(index: number, files: File[]) {
    runner.reset();
    clearPreviews();
    void (index === 0 ? original : updated).addFiles(files);
  }

  async function run() {
    if (!original.file || !updated.file) return;
    clearPreviews();

    await runner.run('compare', async () => {
      const result = await comparePdfs(
        { name: original.file!.name, data: original.file!.data },
        { name: updated.file!.name, data: updated.file!.data },
        { dpi },
      );

      const nextPreviews: DiffPreview[] = [];
      for (const diff of result.diffs) {
        if (!diff.diffPng) continue;
        const blob = new Blob([new Uint8Array(diff.diffPng)], { type: 'image/png' });
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        nextPreviews.push({
          page: diff.page,
          url,
          difference: diff.difference,
          changed: diff.changed,
        });
      }
      setPreviews(nextPreviews);
      setReport(result);

      const zip = new JSZip();
      const detail = [
        result.summary,
        '',
        `Original: ${original.file!.name} (${result.pagesA} pages)`,
        `New: ${updated.file!.name} (${result.pagesB} pages)`,
        `Changed pages: ${result.changedPages.length ? result.changedPages.join(', ') : 'none'}`,
        '',
        'Red marks pixels that differ. Grey marks matching pixels.',
      ].join('\n');
      zip.file('summary.txt', detail);

      for (const diff of result.diffs) {
        if (!diff.diffPng) continue;
        zip.file(`page-${String(diff.page).padStart(3, '0')}-diff.png`, diff.diffPng);
      }

      const blob = await zip.generateAsync({ type: 'blob' });
      return {
        name: `${safeBaseName(original.file!.name)}-comparison.zip`,
        blob,
        meta: result.changedPages.length
          ? `${result.changedPages.length} changed ${result.changedPages.length === 1 ? 'page' : 'pages'}`
          : 'No changed pages',
        note: result.summary,
      };
    });
  }

  const both = Boolean(original.file && updated.file);
  const fileError = original.fileError ?? updated.fileError;

  return (
    <Card className="p-4 sm:p-6">
      <div className="grid gap-4 md:grid-cols-2">
        {[original, updated].map((selection, index) => (
          <div key={index}>
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-ink">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-[11px] font-semibold text-cream">
                {index === 0 ? 'A' : 'B'}
              </span>
              {fileLabel(index)}
            </p>
            {selection.file ? (
              <FileSummary
                name={selection.file.name}
                size={selection.file.size}
                meta={`${selection.file.pages} ${selection.file.pages === 1 ? 'page' : 'pages'}`}
                onRemove={() => {
                  selection.clear();
                  runner.reset();
                  clearPreviews();
                }}
                disabled={runner.busy}
              />
            ) : (
              <Dropzone
                onFiles={(files) => chooseFiles(index, files)}
                accept="application/pdf,.pdf"
                multiple={false}
                title={index === 0 ? 'Drop the original' : 'Drop the new version'}
                hint="Both files are compared locally in this tab."
                disabled={runner.busy}
              />
            )}
          </div>
        ))}
      </div>

      {fileError ? (
        <Alert tone="error" className="mt-4">
          {fileError}
        </Alert>
      ) : null}

      {both ? (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Field label="Comparison detail" hint="Higher settings catch small changes but take longer on long documents." className="w-full sm:max-w-[220px]">
              <Select value={dpi} onChange={(event) => setDpi(Number(event.target.value))} disabled={runner.busy}>
                <option value={96}>Fast (96 DPI)</option>
                <option value={120}>Balanced (120 DPI)</option>
                <option value={160}>Detailed (160 DPI)</option>
                <option value={200}>Maximum (200 DPI)</option>
              </Select>
            </Field>
            <Badge tone="neutral">
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Pixel-by-pixel
            </Badge>
          </div>

          {runner.error ? <Alert tone="error">{runner.error}</Alert> : null}

          {report ? (
            <div className="rounded-2xl border border-line bg-cream p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">{report.summary}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Original {report.pagesA} {report.pagesA === 1 ? 'page' : 'pages'} · New{' '}
                    {report.pagesB} {report.pagesB === 1 ? 'page' : 'pages'}
                  </p>
                </div>
                <Badge tone={report.changedPages.length ? 'amber' : 'mint'}>
                  {report.changedPages.length
                    ? `${report.changedPages.length} changed`
                    : 'Identical shared pages'}
                </Badge>
              </div>

              {report.changedPages.length > 0 ? (
                <p className="mt-3 text-sm text-ink-muted">
                  Changed pages: {report.changedPages.join(', ')}
                </p>
              ) : null}

              {previews.length > 0 ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {previews.map((preview) => (
                    <figure key={preview.page} className="overflow-hidden rounded-xl border border-line bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preview.url}
                        alt={`Difference preview for page ${preview.page}`}
                        className="h-auto w-full bg-white"
                      />
                      <figcaption className="flex items-center justify-between gap-2 border-t border-line px-3 py-2 text-xs text-ink-muted">
                        <span>Page {preview.page}</span>
                        <span>{differenceLabel(preview.difference)}</span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : null}

              {report.pagesB > report.pagesA ? (
                <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  {report.pagesB - report.pagesA} extra {report.pagesB - report.pagesA === 1 ? 'page' : 'pages'} in the new file.
                </p>
              ) : null}
              {report.pagesA > report.pagesB ? (
                <p className="mt-3 flex items-center gap-2 text-xs text-ink-muted">
                  <FileX2 className="h-4 w-4" aria-hidden="true" />
                  {report.pagesA - report.pagesB} {report.pagesA - report.pagesB === 1 ? 'page' : 'pages'} missing from the new file.
                </p>
              ) : null}
            </div>
          ) : null}

          {runner.result ? <ResultPanel result={runner.result} onReset={resetAll} tool="compare" title="Comparison ready." /> : null}

          <RunBar
            label="Compare PDFs"
            onRun={run}
            disabled={!both}
            busy={runner.busy}
            note="Differences are rendered locally. Download a ZIP with one diff image per changed page."
          />
        </div>
      ) : null}
    </Card>
  );
}
