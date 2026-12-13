'use client';

import { FileDiff } from 'lucide-react';
import { useState } from 'react';
import { Dropzone } from '@/components/Dropzone';
import { FileList, type FileListReplacement } from '@/components/FileList';
import { Alert, Card, Checkbox } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf, type PdfItem } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { diffLines, formatDiffText } from '@/lib/diff';
import { formatBytes } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { extractPdfText } from '@/lib/pdf/text';

/** Line diff is O(n·m); refuse inputs whose line counts would blow that up. */
const MAX_COMPARE_LINES = 2000;

function countLines(text: string): number {
  if (!text) return 0;
  const lines = text.split('\n');
  // A trailing newline does not add a line of content.
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.length;
}

function PdfSlot({
  label,
  title,
  file,
  loading,
  busy,
  onFiles,
  onRemove,
  onReplace,
}: {
  label: string;
  title: string;
  file: PdfItem | null;
  loading: boolean;
  busy: boolean;
  onFiles: (files: File[]) => void;
  onRemove: () => void;
  onReplace: (next: FileListReplacement) => void;
}) {
  return (
    <div className="rounded-xl border border-line/80 bg-cream/40 p-3">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
        {label}
      </p>
      {file ? (
        <FileList
          items={[
            {
              id: file.id,
              name: file.name,
              size: file.size,
              data: file.data,
              pages: file.pages,
            },
          ]}
          onRemove={onRemove}
          showOrder={false}
          disabled={busy}
          onReplace={(_id, next) => onReplace(next)}
        />
      ) : (
        <Dropzone
          onFiles={onFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          compact
          title={title}
          hint="Text-based PDFs work best. Both files stay on your device."
          disabled={busy || loading}
        />
      )}
      {loading ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading PDF…
        </p>
      ) : null}
    </div>
  );
}

export function CompareTool() {
  const original = useSinglePdf();
  const revised = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('compare-pdfs');
  const [markers, setMarkers] = useState(true);

  const errorMessage = error ?? original.fileError ?? revised.fileError;
  const loading = original.loadingFile || revised.loadingFile;
  const ready = Boolean(original.file && revised.file) && !loading;

  function addOriginal(files: File[]) {
    reset();
    void original.addFiles(files);
  }

  function addRevised(files: File[]) {
    reset();
    void revised.addFiles(files);
  }

  function startOver() {
    reset();
    original.clear();
    revised.clear();
  }

  async function compare() {
    const left = original.file;
    const right = revised.file;
    if (!left || !right) return;

    original.setFileError(null);
    revised.setFileError(null);

    await run('compare-pdfs', async () => {
      const [before, after] = await Promise.all([
        extractPdfText({ name: left.name, data: left.data }, { pageMarkers: markers }),
        extractPdfText({ name: right.name, data: right.data }, { pageMarkers: markers }),
      ]);
      // Guard before the O(n·m) diff: check each file's line count first so
      // oversized inputs fail fast with a friendly message instead of
      // freezing the tab while the DP table is built.
      if (countLines(before.text) > MAX_COMPARE_LINES || countLines(after.text) > MAX_COMPARE_LINES) {
        throw new RangeError(
          `These documents are too large to compare line by line (over ${MAX_COMPARE_LINES.toLocaleString()} lines in one file). Try shorter PDFs.`,
        );
      }
      const lines = diffLines(before.text, after.text);
      const added = lines.filter((line) => line.type === 'added').length;
      const removed = lines.filter((line) => line.type === 'removed').length;
      const bytes = new TextEncoder().encode(formatDiffText(left.name, right.name, lines));

      return {
        name: 'comparison.txt',
        blob: bytesToBlob(bytes, 'text/plain;charset=utf-8'),
        meta: `${added} added · ${removed} removed · ${formatBytes(bytes.byteLength)}`,
        note:
          added + removed === 0
            ? 'The two text layers match. This is a text comparison, not a visual one.'
            : 'Line-by-line text diff with page markers. Layout, images, and visual changes are not compared.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      <div className="grid gap-3 sm:grid-cols-2">
        <PdfSlot
          label="Original"
          title="Drop the original PDF here"
          file={original.file}
          loading={original.loadingFile}
          busy={busy}
          onFiles={addOriginal}
          onRemove={() => {
            reset();
            original.clear();
          }}
          onReplace={(next) => {
            reset();
            original.replace({
              data: next.data,
              name: next.name,
              size: next.size,
              pages: next.pages ?? original.file?.pages,
            });
          }}
        />
        <PdfSlot
          label="Revised"
          title="Drop the revised PDF here"
          file={revised.file}
          loading={revised.loadingFile}
          busy={busy}
          onFiles={addRevised}
          onRemove={() => {
            reset();
            revised.clear();
          }}
          onReplace={(next) => {
            reset();
            revised.replace({
              data: next.data,
              name: next.name,
              size: next.size,
              pages: next.pages ?? revised.file?.pages,
            });
          }}
        />
      </div>

      <div className="mt-4">
        <Checkbox
          label="Show page markers"
          description="Keeps each page separate in the diff. Turn off if the markers get in the way."
          checked={markers}
          onChange={(event) => setMarkers(event.target.checked)}
        />
      </div>

      <Alert tone="info" className="mt-4">
        This compares the <strong>text layer</strong> of each PDF, line by line.
        {markers ? ' Page markers keep the pages separate.' : ''}
        Scanned PDFs need OCR first — try{' '}
        <a
          href="/tools/make-pdf-searchable"
          className="underline decoration-line underline-offset-4 hover:text-ink"
        >
          Make PDF searchable
        </a>
        . There is no visual or pixel diff: images, fonts, and layout changes are not detected.
      </Alert>

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? (
        <ResultPanel
          result={result}
          onReset={startOver}
          tool="compare-pdfs"
          title="Text comparison ready!"
        />
      ) : null}

      <RunBar
        label="Compare PDFs"
        onRun={() => void compare()}
        disabled={!ready}
        busy={busy}
        icon={<FileDiff className="h-4 w-4" aria-hidden="true" />}
        note="We compare the words, not the layout. Columns and tables can differ even when the text matches."
      />
    </Card>
  );
}
