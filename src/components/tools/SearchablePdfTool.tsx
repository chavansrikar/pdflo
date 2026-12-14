'use client';

import { useState } from 'react';
import type { PDFPageProxy } from 'pdfjs-dist';
import { ScanSearch } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Progress, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useOcr } from '@/hooks/use-ocr';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import '@/lib/pdf/promise-try-polyfill';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { PdfError } from '@/lib/pdf/errors';
import { addInvisibleTextLayer } from '@/lib/pdf/searchable';
import { yieldToBrowser } from '@/lib/pdf/progress';
import type { EditableLine } from '@/lib/pdf/edit';

/** Latin-script OCR languages offered in the picker (phase 1). */
const LANGUAGE_OPTIONS = [
  { value: 'eng', label: 'English', langs: ['eng'] },
  { value: 'deu', label: 'Deutsch', langs: ['deu'] },
  { value: 'fra', label: 'Français', langs: ['fra'] },
  { value: 'spa', label: 'Español', langs: ['spa'] },
  { value: 'por', label: 'Português', langs: ['por'] },
  { value: 'eng+deu', label: 'English + Deutsch', langs: ['eng', 'deu'] },
] as const;

/** Mirror render.ts: cap the OCR canvas at 24 megapixels (and 4200px/side). */
async function renderPage(page: PDFPageProxy, desiredScale: number) {
  const base = page.getViewport({ scale: 1 });
  const maxScale = Math.min(
    4200 / Math.max(base.width, base.height),
    Math.sqrt(24_000_000 / (base.width * base.height)),
  );
  const scale = Math.min(desiredScale, Math.max(0.1, maxScale));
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
  const [language, setLanguage] = useState<string>('eng');
  const [failedPages, setFailedPages] = useState<number[]>([]);
  const [failureDetail, setFailureDetail] = useState<string | null>(null);
  const langs = LANGUAGE_OPTIONS.find((option) => option.value === language)?.langs ?? ['eng'];
  const { recognize, status, error: ocrError } = useOcr(langs);

  function clearFailure() {
    setFailedPages([]);
    setFailureDetail(null);
  }

  function addFiles(files: File[]) {
    reset();
    clearFailure();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    clearFailure();
    single.clear();
  }

  async function makeSearchable() {
    if (!single.file) return;
    const file = single.file;
    single.setFileError(null);
    clearFailure();

    await run('searchable-pdf', async () => {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      const doc = await pdfjs.getDocument({ data: new Uint8Array(file.data), verbosity: 0 }).promise;
      const totalPages = doc.numPages;
      const pageLines: Record<number, EditableLine[]> = {};
      let failure: { page: number; message: string } | null = null;

      try {
        for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
          const page = await doc.getPage(pageNumber);
          try {
            const base = page.getViewport({ scale: 1 });
            const canvas = await renderPage(page, 2);
            const recognized = await recognize(canvas, {
              width: base.width,
              height: base.height,
              rotation: base.rotation % 360,
            });
            if (!recognized.ok) {
              failure = { page: pageNumber, message: recognized.error };
            } else if (recognized.lines.length) {
              pageLines[pageNumber] = recognized.lines;
            }
          } catch (caught) {
            failure = {
              page: pageNumber,
              message:
                caught instanceof Error ? caught.message : 'This page could not be rendered for OCR.',
            };
          } finally {
            page.cleanup();
          }
          setProgress({ done: pageNumber, total: totalPages, label: `Reading page ${pageNumber} of ${totalPages}…` });
          // Abort on the first failure rather than silently producing a
          // partial searchable PDF with missing pages.
          if (failure) break;
          await yieldToBrowser();
        }
      } finally {
        await doc.loadingTask.destroy();
      }

      if (failure) {
        setFailedPages([failure.page]);
        setFailureDetail(failure.message);
        throw new PdfError(
          `OCR failed on page ${failure.page}: ${failure.message} No searchable PDF was created.`,
        );
      }

      const bytes = await addInvisibleTextLayer(file.data, pageLines);
      const pagesWithText = Object.keys(pageLines).length;
      return {
        name: `${safeBaseName(file.name)}-searchable.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${pagesWithText} of ${totalPages} ${totalPages === 1 ? 'page' : 'pages'} with text · ${formatBytes(bytes.byteLength)}`,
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
              clearFailure();
              single.replace(next);
            }}
          />
          <Field
            label="Document language"
            htmlFor="searchable-pdf-language"
            hint="Pick the language of the scan. English + Deutsch recognises both, but is slower."
          >
            <Select
              id="searchable-pdf-language"
              value={language}
              disabled={busy}
              onChange={(event) => {
                setLanguage(event.target.value);
                clearFailure();
              }}
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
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
      {failedPages.length ? (
        <div className="mt-4">
          <Alert tone="error">
            OCR failed on page {failedPages.join(', ')}
            {failureDetail ? `: ${failureDetail}` : '.'} No searchable PDF was created — fix the
            problem (or try another language or a smaller file) and run it again.
          </Alert>
        </div>
      ) : null}
      {ocrError && !failedPages.length ? <p className="mt-2 text-xs text-rose-700">{ocrError}</p> : null}
      {error && !failedPages.length ? <p className="mt-2 text-xs text-rose-700">{error}</p> : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="searchable-pdf" /> : null}

      <RunBar
        label="Make searchable"
        onRun={makeSearchable}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<ScanSearch className="h-4 w-4" aria-hidden="true" />}
        note="OCR runs locally with the bundled model for the selected language. First use loads the model once."
      />
      {!single.file ? (
        <div className="mt-3">
          <Alert tone="info">Long scans take longer — the progress bar keeps moving page by page.</Alert>
        </div>
      ) : null}
    </Card>
  );
}
