'use client';

import type { PDFPageProxy } from 'pdfjs-dist';
import { ScanSearch } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Progress } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useOcr } from '@/hooks/use-ocr';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { addInvisibleTextLayer } from '@/lib/pdf/searchable';
import { yieldToBrowser } from '@/lib/pdf/progress';
import type { EditableLine } from '@/lib/pdf/edit';

async function renderPage(page: PDFPageProxy, scale: number) {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;
  return canvas;
}

export function SearchablePdfTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('searchable-pdf');
  const { recognize, status, error: ocrError } = useOcr();

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function makeSearchable() {
    if (!single.file) return;
    const file = single.file;
    single.setFileError(null);

    await run('searchable-pdf', async () => {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      const doc = await pdfjs.getDocument({ data: new Uint8Array(file.data), verbosity: 0 }).promise;
      const pageLines: Record<number, EditableLine[]> = {};

      try {
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
          const page = await doc.getPage(pageNumber);
          const base = page.getViewport({ scale: 1 });
          const canvas = await renderPage(page, 2);
          const lines = await recognize(canvas, {
            width: base.width,
            height: base.height,
            rotation: base.rotation % 360,
          });
          if (lines.length) pageLines[pageNumber] = lines;
          page.cleanup();
          setProgress({ done: pageNumber, total: doc.numPages, label: `Reading page ${pageNumber} of ${doc.numPages}…` });
          await yieldToBrowser();
        }
      } finally {
        await doc.loadingTask.destroy();
      }

      const bytes = await addInvisibleTextLayer(file.data, pageLines);
      return {
        name: `${safeBaseName(file.name)}-searchable.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${Object.keys(pageLines).length} ${doc.numPages === 1 ? 'page' : 'pages'} with text · ${formatBytes(bytes.byteLength)}`,
        note: 'An invisible text layer was added over the original pages. Latin text works best; the scan itself is unchanged.',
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
          title="Drop a scanned PDF here"
          hint="We recognise text on every page locally, then add an invisible text layer so the scan becomes searchable."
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
          <p className="rounded-lg border border-line bg-cream/70 px-3 py-2.5 text-xs leading-relaxed text-ink-muted">
            The original page image stays exactly as it is. Recognised words are added as invisible
            text on top, so you can search and copy them in most PDF readers.
          </p>
        </div>
      )}

      {progress ? (
        <div className="mt-4">
          <Progress value={progress.total ? (progress.done / progress.total) * 100 : 0} label={progress.label} />
          <p className="mt-1 text-[11px] text-ink-muted">{status}</p>
        </div>
      ) : null}
      {ocrError ? <p className="mt-2 text-xs text-rose-700">{ocrError}</p> : null}
      {error ? <p className="mt-2 text-xs text-rose-700">{error}</p> : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="searchable-pdf" /> : null}

      <RunBar
        label="Make searchable"
        onRun={makeSearchable}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<ScanSearch className="h-4 w-4" aria-hidden="true" />}
        note="OCR runs locally with the bundled English model. First use loads the model once."
      />
      {!single.file ? (
        <div className="mt-3">
          <Alert tone="info">Long scans take longer — the progress bar keeps moving page by page.</Alert>
        </div>
      ) : null}
    </Card>
  );
}
