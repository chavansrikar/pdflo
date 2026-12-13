'use client';

import { useEffect, useState } from 'react';
import { Paperclip, Trash2, X } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, RadioPill, SegmentedControl } from '@/components/ui';
import { Progress } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { bytesToBlob } from '@/lib/pdf/download';
import { formatBytes, safeBaseName } from '@/lib/format';
import {
  embedAttachments,
  extractAttachments,
  listAttachments,
  removeAttachments,
  type AttachmentInfo,
} from '@/lib/pdf/attachments';

type Mode = 'extract' | 'embed' | 'remove';

export function AttachmentsTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, run, reset } = useTaskRunner('pdf-attachments');
  const [mode, setMode] = useState<Mode>('extract');
  const [attachments, setAttachments] = useState<AttachmentInfo[]>([]);
  const [listing, setListing] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [embedFiles, setEmbedFiles] = useState<File[]>([]);

  const file = single.file;

  useEffect(() => {
    let cancelled = false;
    if (!file) {
      setAttachments([]);
      setSelected(new Set());
      return;
    }
    setListing(true);
    setListError(null);
    listAttachments({ name: file.name, data: file.data })
      .then((items) => {
        if (!cancelled) setAttachments(items);
      })
      .catch(() => {
        if (!cancelled) setListError('This PDF could not be read. It may be damaged or password-protected — remove the password with Unlock PDF first.');
      })
      .finally(() => {
        if (!cancelled) setListing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const errorMessage = error ?? single.fileError ?? listError;
  const runDisabled =
    !file ||
    single.loadingFile ||
    busy ||
    (mode === 'extract' && attachments.length === 0) ||
    (mode === 'embed' && embedFiles.length === 0) ||
    (mode === 'remove' && selected.size === 0);

  const runLabel =
    mode === 'extract'
      ? `Extract ${attachments.length || ''} file${attachments.length === 1 ? '' : 's'}`.trim()
      : mode === 'embed'
        ? `Embed ${embedFiles.length || ''} file${embedFiles.length === 1 ? '' : 's'}`.trim()
        : `Remove ${selected.size || ''} file${selected.size === 1 ? '' : 's'}`.trim();

  function addPdf(files: File[]) {
    reset();
    setEmbedFiles([]);
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
    setEmbedFiles([]);
    setSelected(new Set());
  }

  function toggleSelected(name: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(name);
      else next.delete(name);
      return next;
    });
  }

  async function start() {
    if (!file || runDisabled) return;
    const input = { name: file.name, data: file.data };
    const chosenMode = mode;
    const chosenEmbed = embedFiles;
    const chosenSelected = [...selected];
    single.setFileError(null);

    await run('pdf-attachments', async () => {
      if (chosenMode === 'extract') {
        const outputs = await extractAttachments(input);
        const total = outputs.reduce((sum, item) => sum + item.data.byteLength, 0);
        return {
          name: `${safeBaseName(file.name)}-attachments.zip`,
          outputs,
          outputMode: outputs.length > 1 ? ('zip' as const) : ('individual' as const),
          meta: `${outputs.length} embedded file${outputs.length === 1 ? '' : 's'} · ${formatBytes(total)}`,
          note: 'Files are extracted with their original bytes. They never left your device.',
        };
      }
      if (chosenMode === 'embed') {
        const files = await Promise.all(
          chosenEmbed.map(async (item) => ({
            name: item.name,
            data: new Uint8Array(await item.arrayBuffer()),
            mimeType: item.type || undefined,
          })),
        );
        const bytes = await embedAttachments(input, files);
        return {
          name: `${safeBaseName(file.name)}-with-attachments.pdf`,
          blob: bytesToBlob(bytes),
          meta: `${files.length} file${files.length === 1 ? '' : 's'} embedded · ${formatBytes(bytes.byteLength)}`,
        };
      }
      const bytes = await removeAttachments(input, chosenSelected);
      return {
        name: `${safeBaseName(file.name)}-attachments-removed.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${chosenSelected.length} embedded file${chosenSelected.length === 1 ? '' : 's'} removed · ${formatBytes(bytes.byteLength)}`,
        note: 'Removed files are pruned from the output, so their bytes are not recoverable from the download.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!file ? (
        <Dropzone
          onFiles={addPdf}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="List, extract, embed, or remove the files embedded inside a PDF. Everything stays in this tab."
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
                meta: file.pages > 0 ? `${file.pages} ${file.pages === 1 ? 'page' : 'pages'}` : 'Encrypted PDF',
              },
            ]}
            onRemove={startOver}
            showOrder={false}
            disabled={busy}
            onReplace={(_id, next) => {
              reset();
              setEmbedFiles([]);
              single.replace(next);
            }}
          />

          <Field label="What do you want to do?">
            <SegmentedControl label="Attachments action">
              <RadioPill name="attachments-mode" value="extract" checked={mode === 'extract'} onChange={() => setMode('extract')}>
                Extract
              </RadioPill>
              <RadioPill name="attachments-mode" value="embed" checked={mode === 'embed'} onChange={() => setMode('embed')}>
                Embed files
              </RadioPill>
              <RadioPill name="attachments-mode" value="remove" checked={mode === 'remove'} onChange={() => setMode('remove')}>
                Remove
              </RadioPill>
            </SegmentedControl>
          </Field>

          {listing ? (
            <p className="text-sm text-ink-muted" role="status">
              Reading embedded files…
            </p>
          ) : attachments.length ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold" aria-live="polite">
                {attachments.length} embedded file{attachments.length === 1 ? '' : 's'}
              </p>
              <ul className="divide-y divide-line rounded-xl border border-line">
                {attachments.map((item) => (
                  <li key={item.name} className="flex min-h-[44px] items-center gap-3 px-3 py-2">
                    {mode === 'remove' ? (
                      <Checkbox
                        className="min-w-0 flex-1"
                        label={item.name}
                        checked={selected.has(item.name)}
                        onChange={(event) => toggleSelected(item.name, event.target.checked)}
                      />
                    ) : (
                      <>
                        <Paperclip size={16} aria-hidden="true" className="shrink-0 text-ink-muted" />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.name}</span>
                      </>
                    )}
                    <span className="shrink-0 text-xs text-ink-muted">{formatBytes(item.size)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Alert tone="info">No files are embedded in this PDF yet. Switch to “Embed files” to add some.</Alert>
          )}

          {mode === 'embed' && (
            <div className="space-y-3">
              <Dropzone
                onFiles={(next) => setEmbedFiles((prev) => [...prev, ...next])}
                accept="*/*"
                multiple
                title="Add files to embed"
                hint="Any file type, up to 25 MB each. Names are made unique automatically."
                disabled={busy}
              />
              {embedFiles.length > 0 && (
                <ul className="space-y-2" aria-label="Files to embed">
                  {embedFiles.map((item, index) => (
                    <li key={`${item.name}-${index}`} className="flex min-h-[44px] items-center gap-3 rounded-lg border border-line px-3 py-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.name}</span>
                      <span className="shrink-0 text-xs text-ink-muted">{formatBytes(item.size)}</span>
                      <button
                        type="button"
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-ink-muted"
                        aria-label={`Remove ${item.name} from the embed list`}
                        disabled={busy}
                        onClick={() => setEmbedFiles((prev) => prev.filter((_, i) => i !== index))}
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {mode === 'remove' && attachments.length > 0 && (
            <p className="flex items-center gap-2 text-sm text-ink-muted">
              <Trash2 size={15} aria-hidden="true" />
              Removed files are pruned from the new PDF — their bytes will not remain hidden inside it.
            </p>
          )}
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="pdf-attachments" /> : null}

      <RunBar
        label={runLabel || 'Choose an action'}
        onRun={start}
        disabled={runDisabled}
        busy={busy}
        icon={<Paperclip className="h-4 w-4" aria-hidden="true" />}
        note="Embedded files are read and written locally in your browser. Nothing is uploaded."
      />
    </Card>
  );
}
