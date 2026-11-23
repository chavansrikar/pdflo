'use client';

import { useState } from 'react';
import { Layers3 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Card } from '@/components/ui';
import { FileCard, FileCardGrid } from '@/components/tools/PdfFileCard';
import { PdfEditor, type PdfEditorTab } from '@/components/tools/PdfEditor';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useMultiPdf, type PdfItem } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { datedName, formatBytes } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { interleavePdfs } from '@/lib/pdf/advanced';

export function InterleaveTool() {
  const multi = useMultiPdf();
  const { busy, error, result, run, reset } = useTaskRunner('interleave');
  const [editing, setEditing] = useState<{ item: PdfItem; tab: PdfEditorTab } | null>(null);
  const totalPages = multi.items.reduce((sum, item) => sum + item.pages, 0);
  const errorMessage = error ?? multi.fileError;

  function addFiles(files: File[]) {
    reset();
    void multi.addFiles(files.slice(0, 2 - multi.items.length));
  }

  function startOver() {
    reset();
    multi.clear();
    setEditing(null);
  }

  async function interleave() {
    if (multi.items.length !== 2) return;
    const [first, second] = multi.items;
    if (!first || !second) return;
    multi.setFileError(null);

    await run('interleave', async () => {
      const bytes = await interleavePdfs(first, second);
      return {
        name: datedName('interleaved', 'pdf'),
        blob: bytesToBlob(bytes),
        meta: `${totalPages} pages alternating · ${formatBytes(bytes.byteLength)}`,
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!multi.items.length ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple
          title="Drop two PDFs here"
          hint="Page 1 of the first PDF, page 1 of the second, page 2 of the first, and so on."
          disabled={busy}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-ink">
                {multi.items.length} of 2 PDFs · {totalPages} pages
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {multi.items.length < 2 ? 'Add one more PDF to interleave.' : 'Alternating order is set.'}
              </p>
            </div>
          </div>

          <FileCardGrid>
            {multi.items.map((item, index) => (
              <FileCard
                key={item.id}
                item={{
                  id: item.id,
                  name: item.name,
                  size: item.size,
                  mime: 'application/pdf',
                  pages: item.pages,
                  data: item.data,
                }}
                index={index}
                total={multi.items.length}
                showIndex
                disabled={busy}
                onRemove={() => {
                  reset();
                  multi.remove(item.id);
                }}
                onOpen={() => setEditing({ item, tab: 'inspect' })}
                onEdit={() => setEditing({ item, tab: 'edit' })}
              />
            ))}
          </FileCardGrid>

          {multi.items.length < 2 ? (
            <Dropzone
              onFiles={addFiles}
              accept="application/pdf,.pdf"
              multiple
              compact
              title="Add the second PDF"
              hint="We alternate pages from the two files in the order shown."
              disabled={busy || multi.loadingFile}
            />
          ) : null}
        </div>
      )}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">{errorMessage}</Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="interleave" /> : null}

      <RunBar
        label="Interleave PDFs"
        onRun={interleave}
        disabled={multi.items.length !== 2 || multi.loadingFile}
        busy={busy}
        icon={<Layers3 className="h-4 w-4" aria-hidden="true" />}
        note="Pages are copied in an alternating order. Nothing is re-rendered."
      />

      {editing ? (
        <PdfEditor
          data={editing.item.data}
          name={editing.item.name}
          initialTab={editing.tab}
          onClose={() => setEditing(null)}
          onSaved={(bytes, name) => {
            reset();
            multi.replace(editing.item.id, { data: bytes, name, size: bytes.byteLength });
          }}
        />
      ) : null}
    </Card>
  );
}
