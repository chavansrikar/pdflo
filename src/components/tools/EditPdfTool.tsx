'use client';

import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Card } from '@/components/ui';
import { FileSummary } from './FileSummary';
import { PdfEditor } from './PdfEditor';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { formatBytes } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import type { ToolResult } from '@/types/pdf';

type EditingFile = {
  data: Uint8Array;
  name: string;
};

type SavedFile = {
  bytes: Uint8Array;
  name: string;
};

/**
 * Standalone entry point for the hidden PdfEditor modal. The editor itself is
 * unchanged: it inspects pages, edits the text layer line by line (with an
 * OCR tab for scans), and receives the already-loaded PDF bytes.
 *
 * Download behaviour (documented because the API forces it): PdfEditor's
 * "Save edited copy" already downloads the edited PDF itself *and* then calls
 * `onSaved(bytes, name)`. To avoid downloading the same file twice,
 * `handleSaved` only captures those bytes here; the download buttons in the
 * result panel below then save the captured bytes on demand (via
 * `bytesToBlob`/`downloadBlob` in `src/lib/pdf/download.ts`). If the editor's
 * automatic download was blocked, the result panel is a working fallback.
 */
export function EditPdfTool() {
  const single = useSinglePdf();
  const [editing, setEditing] = useState<EditingFile | null>(null);
  const [saved, setSaved] = useState<SavedFile | null>(null);
  const file = single.file;

  function addFiles(files: File[]) {
    setSaved(null);
    void single.addFiles(files);
  }

  function startOver() {
    setEditing(null);
    setSaved(null);
    single.clear();
  }

  function openEditor() {
    if (!file) return;
    // Snapshot the bytes/name at open time (the MergeTool pattern) so the
    // editor keeps editing the file it was opened with, even if state behind
    // the modal changes when a save is captured.
    setEditing({ data: file.data, name: file.name });
  }

  function handleSaved(bytes: Uint8Array, name: string) {
    setSaved({ bytes, name });
  }

  const result: ToolResult | null = saved
    ? {
        name: saved.name,
        blob: bytesToBlob(saved.bytes),
        meta: formatBytes(saved.bytes.byteLength),
        note: 'Edited copy saved locally. Your original PDF is unchanged — changed lines were covered and retyped on the page.',
      }
    : null;

  return (
    <Card className="p-4 sm:p-6" data-has-result={result && !editing ? 'true' : undefined}>
      {!file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Open it in the built-in editor to inspect pages, fix text line by line, or OCR a scanned page. Nothing is uploaded."
        />
      ) : (
        <div className="space-y-5">
          <FileSummary
            name={file.name}
            size={file.size}
            meta={`${file.pages} ${file.pages === 1 ? 'page' : 'pages'}`}
            onRemove={startOver}
          />

          <Alert tone="info">
            <strong className="font-medium text-ink">How editing works:</strong> double-click a line on the
            page (or use the Edit text tab) to change it. Changed lines are covered and retyped in
            Helvetica at the original position, so keep the line a similar length. Unrotated pages work
            best — edits on rotated pages are skipped — and Latin text is the reliable case. Scanned
            pages have no text layer: use the editor&rsquo;s OCR tab first.
          </Alert>
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading the PDF…
        </p>
      ) : null}

      {single.fileError ? (
        <Alert tone="error" className="mt-4">
          {single.fileError}
        </Alert>
      ) : null}

      {result && !editing ? (
        <ResultPanel result={result} onReset={startOver} tool="edit-pdf" />
      ) : null}

      <RunBar
        label={saved ? 'Open editor again' : 'Open editor'}
        onRun={openEditor}
        disabled={!file || single.loadingFile}
        icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
        note={
          file
            ? 'Inspect, edit text, or OCR pages in the editor, then use “Save edited copy” inside it. Your original file is not changed.'
            : 'Add a PDF to open it in the editor.'
        }
      />

      {editing ? (
        <PdfEditor
          data={editing.data}
          name={editing.name}
          initialTab="edit"
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      ) : null}
    </Card>
  );
}
