'use client';

import { useState } from 'react';
import { FileImage } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Progress, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { pdfToSvg } from '@/lib/convert/pdf-to-svg';
import { bytesToBlob } from '@/lib/pdf/download';

/** Matches the renderer's own export cap; enforced here so Run disables inline. */
const MAX_PAGES = 300;

const SVG_MIME = 'image/svg+xml';

export function PdfToSvgTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('pdf-to-svg');
  const [dpi, setDpi] = useState('150');

  const pageCapError =
    single.file && single.file.pages > MAX_PAGES
      ? `This PDF has ${single.file.pages} pages, over the ${MAX_PAGES}-page limit for one SVG export. Split the PDF first, then convert each part.`
      : null;

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function convert() {
    if (!single.file || pageCapError || single.loadingFile) return;
    const file = single.file;
    const chosenDpi = Math.min(400, Math.max(72, Number(dpi) || 150));
    const base = safeBaseName(file.name);
    single.setFileError(null);

    await run('pdf-to-svg', async () => {
      const converted = await pdfToSvg(
        file,
        { dpi: chosenDpi },
        (done, total) => setProgress({ done, total, label: `Rendering page ${done} of ${total}…` }),
      );
      const outputs = converted.files.map((output) => ({
        name: output.name,
        data: output.bytes,
        mime: SVG_MIME,
      }));
      const totalBytes = outputs.reduce((sum, item) => sum + item.data.byteLength, 0);

      // One page downloads as a single .svg; several pages are offered as a
      // ZIP (built by the result panel) with each SVG also listed.
      if (outputs.length === 1 && outputs[0]) {
        const only = outputs[0];
        return {
          name: only.name,
          blob: bytesToBlob(only.data, SVG_MIME),
          meta: `1 page · ${formatBytes(totalBytes)}`,
          note: 'The page is embedded as a PNG image inside the SVG — it looks like the PDF page, but the text is not editable vector text.',
        };
      }

      return {
        name: `${base}-svgs.zip`,
        outputs,
        outputMode: 'zip' as const,
        meta: `${converted.pageCount} ${converted.pageCount === 1 ? 'page' : 'pages'} · ${formatBytes(totalBytes)}`,
        note: 'Download all pages as one ZIP, or pick an individual SVG below. Each SVG embeds its page as a PNG image — not editable vector text.',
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
          hint="Each page is rendered on your device and embedded as an image inside an SVG. No upload, no server, no file retention."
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

          <Alert tone="info">
            Pages are embedded as images inside SVG — this is not editable vector text. For text use PDF to HTML.
          </Alert>

          {pageCapError ? (
            <Alert tone="warning">{pageCapError}</Alert>
          ) : (
            <>
              <Field
                label="Resolution"
                htmlFor="svg-dpi"
                hint="Higher DPI embeds a sharper, larger PNG inside each SVG."
                className="max-w-md"
              >
                <Select
                  id="svg-dpi"
                  value={dpi}
                  onChange={(event) => setDpi(event.target.value)}
                  disabled={busy}
                >
                  <option value="72">72 DPI — screen preview</option>
                  <option value="150">150 DPI — everyday use</option>
                  <option value="300">300 DPI — print quality</option>
                  <option value="400">400 DPI — maximum</option>
                </Select>
              </Field>

              <p className="text-xs text-ink-muted">
                {single.file.pages === 1
                  ? '1 SVG file will be produced, ready to download on its own.'
                  : `${single.file.pages} SVG files will be produced, downloaded together as a ZIP (each SVG is also listed individually).`}
              </p>
            </>
          )}
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading the PDF…
        </p>
      ) : null}

      {progress ? (
        <div className="mt-4">
          <Progress
            value={progress.total ? (progress.done / progress.total) * 100 : 0}
            label={progress.label}
          />
        </div>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="pdf-to-svg" /> : null}

      <RunBar
        label="Convert to SVG"
        onRun={() => void convert()}
        disabled={!single.file || Boolean(pageCapError) || single.loadingFile}
        busy={busy}
        icon={<FileImage className="h-4 w-4" aria-hidden="true" />}
        note="Pages render one at a time so the tab stays responsive. Keep it open until the download is ready."
      />

      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        The SVG wraps a PNG picture of each page, so text cannot be selected or edited in the result.
        For selectable text in a web page, use PDF to HTML instead. Keep the original PDF for archives.
      </p>
    </Card>
  );
}
