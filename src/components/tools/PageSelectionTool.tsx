'use client';

import { useMemo, useState } from 'react';
import { FileStack, Trash2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input } from '@/components/ui';
import { PageThumbnailPicker } from '@/components/tools/PageThumbnailPicker';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { formatPageIndices, parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { deletePdfPages, extractPdfPages } from '@/lib/pdf/transform';

function PageSelectionTool({ mode }: { mode: 'extract' | 'delete' }) {
  const single = useSinglePdf();
  const tool = mode === 'extract' ? 'extract-pages' : 'delete-pages';
  const { busy, error, result, run, reset } = useTaskRunner(tool);
  const [pageInput, setPageInput] = useState(mode === 'extract' ? '1-3, 5' : '1');

  const selection = useMemo(() => {
    if (!single.file) return null;
    const trimmed = pageInput.trim();
    if (!trimmed) {
      return {
        pages: [] as number[],
        kept: mode === 'extract' ? 0 : single.file.pages,
        error: null as string | null,
      };
    }
    try {
      const pages = rangesToPageIndices(parsePageRanges(trimmed, single.file.pages));
      return {
        pages,
        kept: mode === 'extract' ? pages.length : single.file.pages - pages.length,
        error: null as string | null,
      };
    } catch (caught) {
      return {
        pages: [] as number[],
        kept: 0,
        error: caught instanceof Error ? caught.message : 'Check the page numbers.',
      };
    }
  }, [single.file, pageInput, mode]);

  const errorMessage = error ?? single.fileError;
  const actionLabel = mode === 'extract' ? 'Extract pages' : 'Delete pages';

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  function togglePage(index: number) {
    const current = selection?.pages ?? [];
    const next = current.includes(index)
      ? current.filter((page) => page !== index)
      : [...current, index];
    setPageInput(formatPageIndices(next));
  }

  function selectAllPages() {
    if (!single.file) return;
    setPageInput(
      formatPageIndices(Array.from({ length: single.file.pages }, (_, index) => index)),
    );
  }

  function clearPages() {
    setPageInput('');
  }

  async function apply() {
    if (!single.file || !selection || selection.error || !selection.pages.length) return;
    const file = single.file;
    const pages = selection.pages;
    const kept = selection.kept;
    single.setFileError(null);

    await run(mode, async () => {
      const bytes =
        mode === 'extract' ? await extractPdfPages(file, pages) : await deletePdfPages(file, pages);
      return {
        name: `${safeBaseName(file.name)}-${mode === 'extract' ? 'pages' : 'cleaned'}.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${kept} ${kept === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
      };
    });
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
          hint={
            mode === 'extract'
              ? 'Keep only the pages you need. The original stays untouched.'
              : 'Remove pages from a copy. Nothing is uploaded.'
          }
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
            label={mode === 'extract' ? 'Pages to keep' : 'Pages to remove'}
            htmlFor={`${mode}-pages`}
            hint={
              mode === 'extract'
                ? 'Use ranges like 1-3, 7, 10- — or click thumbnails below. The output follows this order.'
                : 'Use ranges like 2, 5-7 — or click thumbnails below. Everything else is kept in the original order.'
            }
          >
            <Input
              id={`${mode}-pages`}
              value={pageInput}
              onChange={(event) => setPageInput(event.target.value)}
              placeholder={mode === 'extract' ? '1-3, 5' : '2, 5-7'}
              spellCheck={false}
              autoCapitalize="off"
              disabled={busy}
            />
          </Field>

          {selection?.error ? (
            <Alert tone="warning">{selection.error}</Alert>
          ) : selection ? (
            <p className="text-xs text-ink-muted">
              {selection.pages.length === 0
                ? mode === 'extract'
                  ? 'No pages selected yet. Click a page below or type a range.'
                  : 'No pages selected. Every page will be kept.'
                : mode === 'extract'
                  ? `${selection.pages.length} ${selection.pages.length === 1 ? 'page' : 'pages'} selected. The new PDF will have ${selection.pages.length} ${selection.pages.length === 1 ? 'page' : 'pages'}.`
                  : `${selection.pages.length} ${selection.pages.length === 1 ? 'page' : 'pages'} will be removed. ${selection.kept} ${selection.kept === 1 ? 'page' : 'pages'} will remain.`}
            </p>
          ) : null}

          {single.file ? (
            <PageThumbnailPicker
              input={single.file}
              totalPages={single.file.pages}
              selected={selection?.pages ?? []}
              onToggle={togglePage}
              onSelectAll={selectAllPages}
              onClear={clearPages}
              disabled={busy}
            />
          ) : null}

          {mode === 'delete' && selection && selection.kept === 0 && !selection.error ? (
            <Alert tone="warning">A PDF needs at least one page. Leave a page out of the removal list.</Alert>
          ) : null}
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

      {result ? <ResultPanel result={result} onReset={startOver} tool={tool} /> : null}

      <RunBar
        label={actionLabel}
        onRun={apply}
        disabled={
          !single.file ||
          !selection ||
          Boolean(selection.error) ||
          selection.pages.length === 0 ||
          (mode === 'delete' && selection.kept === 0) ||
          single.loadingFile
        }
        busy={busy}
        icon={
          mode === 'extract' ? (
            <FileStack className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          )
        }
        note="Pages are copied, not re-rendered. The original PDF is never modified."
      />
    </Card>
  );
}

export function ExtractPagesTool() {
  return <PageSelectionTool mode="extract" />;
}

export function DeletePagesTool() {
  return <PageSelectionTool mode="delete" />;
}
