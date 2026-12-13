'use client';

import { useMemo, useState } from 'react';
import { FileImage } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, Progress, RadioPill, SegmentedControl, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, padNumber, safeBaseName } from '@/lib/format';
import { parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { renderPdfToImages } from '@/lib/pdf/render';

type ImageFormat = 'png' | 'jpeg' | 'webp';
type PageChoice = 'all' | 'custom';
type PackageMode = 'individual' | 'zip';

/** Matches the renderer's own export cap; enforced here so Run disables inline. */
const MAX_EXPORT_PAGES = 300;

function pageCapError(count: number): string {
  return `This selection has ${count} pages, over the ${MAX_EXPORT_PAGES}-page limit for one image export. Choose ${MAX_EXPORT_PAGES} pages or fewer.`;
}

export function PdfToImagesTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('pdf-to-images');

  const [format, setFormat] = useState<ImageFormat>('png');
  const [dpi, setDpi] = useState('150');
  const [quality, setQuality] = useState(88);
  const [pageChoice, setPageChoice] = useState<PageChoice>('all');
  const [pageInput, setPageInput] = useState('1-');
  const [packageMode, setPackageMode] = useState<PackageMode>('individual');

  const selection = useMemo(() => {
    if (!single.file) return null;
    if (pageChoice === 'all') {
      const pages = Array.from({ length: single.file.pages }, (_, index) => index + 1);
      return {
        pages,
        error: pages.length > MAX_EXPORT_PAGES ? pageCapError(pages.length) : null,
      };
    }
    try {
      const pages = rangesToPageIndices(parsePageRanges(pageInput, single.file.pages)).map(
        (index) => index + 1,
      );
      return {
        pages,
        error: pages.length > MAX_EXPORT_PAGES ? pageCapError(pages.length) : null,
      };
    } catch (caught) {
      return {
        pages: [] as number[],
        error: caught instanceof Error ? caught.message : 'Check the page numbers.',
      };
    }
  }, [single.file, pageChoice, pageInput]);

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function exportImages() {
    if (!single.file || !selection || selection.error || !selection.pages.length) return;
    const file = single.file;
    const pages = selection.pages;
    const chosenFormat = format;
    const chosenDpi = Math.min(400, Math.max(72, Number(dpi) || 150));
    const chosenPackage = packageMode;
    const base = safeBaseName(file.name);
    const mime =
      chosenFormat === 'png' ? 'image/png' : chosenFormat === 'webp' ? 'image/webp' : 'image/jpeg';
    const label = chosenFormat === 'png' ? 'PNG' : chosenFormat === 'webp' ? 'WebP' : 'JPG';
    single.setFileError(null);

    await run('pdf-to-images', async () => {
      const outputs = await renderPdfToImages(
        file,
        {
          pages,
          dpi: chosenDpi,
          format: chosenFormat,
          quality: quality / 100,
        },
        (done, total) => setProgress({ done, total, label: `Rendering page ${done} of ${total}…` }),
      );

      const files = outputs.map((output) => ({
        name: output.name,
        data: output.data,
        mime,
      }));
      const totalBytes = files.reduce((sum, item) => sum + item.data.byteLength, 0);

      return {
        name: `${base}-${label.toLowerCase()}-pages.zip`,
        outputs: files,
        outputMode: chosenPackage,
        meta: `${files.length} ${label}${files.length === 1 ? '' : 's'} · ${formatBytes(totalBytes)}`,
        note:
          chosenPackage === 'zip'
            ? 'The ZIP is ready when you click download. Every image is also listed below.'
            : 'Download images one by one, or use the ZIP button if your browser prefers a single download.',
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
          hint="Pages are rendered on your device. No upload, no server, no file retention."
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

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Image format">
              <SegmentedControl label="Image format">
                <RadioPill name="image-format" value="png" checked={format === 'png'} onChange={(value) => setFormat(value as ImageFormat)}>
                  PNG
                </RadioPill>
                <RadioPill name="image-format" value="jpeg" checked={format === 'jpeg'} onChange={(value) => setFormat(value as ImageFormat)}>
                  JPG
                </RadioPill>
                <RadioPill name="image-format" value="webp" checked={format === 'webp'} onChange={(value) => setFormat(value as ImageFormat)}>
                  WebP
                </RadioPill>
              </SegmentedControl>
            </Field>

            <Field label="Resolution" htmlFor="image-dpi" hint="Higher DPI is sharper and larger.">
              <Select
                id="image-dpi"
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
          </div>

          {format !== 'png' ? (
            <Field label={`${format === 'webp' ? 'WebP' : 'JPG'} quality`} htmlFor="image-quality" hint={`${quality}% — lower is smaller`}>
              <input
                id="image-quality"
                type="range"
                min={50}
                max={98}
                step={1}
                value={quality}
                onChange={(event) => setQuality(Number(event.target.value))}
                disabled={busy}
                className="w-full accent-mint-600"
              />
            </Field>
          ) : null}

          <fieldset className="space-y-3" disabled={busy}>
            <legend className="text-sm font-medium text-ink">Which pages?</legend>
            <SegmentedControl label="Page selection">
              <RadioPill name="image-pages" value="all" checked={pageChoice === 'all'} onChange={(value) => setPageChoice(value as PageChoice)}>
                All {single.file.pages} pages
              </RadioPill>
              <RadioPill name="image-pages" value="custom" checked={pageChoice === 'custom'} onChange={(value) => setPageChoice(value as PageChoice)}>
                Choose pages
              </RadioPill>
            </SegmentedControl>

            {pageChoice === 'custom' ? (
              <Field
                label="Pages"
                htmlFor="image-page-input"
                hint="Use ranges like 1-3, 7, 10-. Duplicates are removed."
                className="max-w-md"
              >
                <Input
                  id="image-page-input"
                  value={pageInput}
                  onChange={(event) => setPageInput(event.target.value)}
                  placeholder="1-3, 7, 10-"
                  spellCheck={false}
                  autoCapitalize="off"
                />
              </Field>
            ) : null}

            {selection?.error ? (
              <Alert tone="warning">{selection.error}</Alert>
            ) : selection ? (
              <p className="text-xs text-ink-muted">
                {selection.pages.length} {selection.pages.length === 1 ? 'image' : 'images'} will be produced
                {selection.pages.length > 1 ? `, numbered ${padNumber(selection.pages[0]!, single.file.pages)}–${padNumber(selection.pages[selection.pages.length - 1]!, single.file.pages)}` : ''}
                .
              </p>
            ) : null}
          </fieldset>

          <Field label="How should results be packaged?">
            <SegmentedControl label="Packaging">
              <RadioPill
                name="image-package"
                value="individual"
                checked={packageMode === 'individual'}
                onChange={(value) => setPackageMode(value as PackageMode)}
              >
                Individual downloads
              </RadioPill>
              <RadioPill
                name="image-package"
                value="zip"
                checked={packageMode === 'zip'}
                onChange={(value) => setPackageMode(value as PackageMode)}
              >
                One ZIP archive
              </RadioPill>
            </SegmentedControl>
            <p className="mt-2 text-xs text-ink-muted">
              Both options stay available after processing — this only chooses the primary button.
            </p>
          </Field>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="pdf-to-images" /> : null}

      <RunBar
        label="Export images"
        onRun={() => void exportImages()}
        disabled={!single.file || !selection || Boolean(selection.error) || !selection.pages.length || single.loadingFile}
        busy={busy}
        icon={<FileImage className="h-4 w-4" aria-hidden="true" />}
        note="Pages render one at a time so the tab stays responsive. Keep it open until the ZIP is ready."
      />

      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        Text becomes pixels in an image export — that is what makes it useful for slides and previews, but
        not for searching. Keep the original PDF for archives.
      </p>
    </Card>
  );
}
