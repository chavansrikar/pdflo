'use client';

import { ChevronLeft, ChevronRight, FileDiff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Dropzone } from '@/components/Dropzone';
import { FileList, type FileListReplacement } from '@/components/FileList';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Field,
  RadioPill,
  SegmentedControl,
} from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf, type PdfItem } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { diffLines, formatDiffText } from '@/lib/diff';
import { formatBytes } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { friendlyError } from '@/lib/pdf/errors';
import { openPdfDocument, renderPdfPage } from '@/lib/pdf/render';
import { extractPdfText } from '@/lib/pdf/text';
import { diffPixels, imagesDifferEnough } from '@/lib/pdf/visual-diff';

/** Line diff is O(n·m); refuse inputs whose line counts would blow that up. */
const MAX_COMPARE_LINES = 2000;

type CompareMode = 'text' | 'visual';

/** Modest render resolution for visual comparison — fast, still legible. */
const VISUAL_DPI = 100;

type RenderedPage = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  url: string;
};

type VisualResult = {
  page: number;
  originalUrl: string;
  revisedUrl: string;
  diffUrl: string;
  changedRatio: number;
  changed: number;
  compared: number;
  /** True when the two rendered pages had different sizes (extra area counts as changed). */
  sizeMismatch: boolean;
};

async function canvasToPngUrl(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('This page could not be rendered as an image.');
  return URL.createObjectURL(blob);
}

/**
 * Renders one page at {@link VISUAL_DPI} with the shared pdf.js helpers,
 * returning both the raw RGBA pixels (for diffing) and a preview URL.
 */
async function renderPageForVisualDiff(item: PdfItem, pageNumber: number): Promise<RenderedPage> {
  const document = await openPdfDocument(item.data);
  let pdfPage: Awaited<ReturnType<typeof document.getPage>> | null = null;
  try {
    pdfPage = await document.getPage(pageNumber);
    const { canvas } = await renderPdfPage(pdfPage, VISUAL_DPI / 72);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not read the rendered page.');
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const url = await canvasToPngUrl(canvas);
    const rendered: RenderedPage = {
      data: imageData.data,
      width: canvas.width,
      height: canvas.height,
      url,
    };
    canvas.width = 0;
    canvas.height = 0;
    return rendered;
  } finally {
    pdfPage?.cleanup();
    await document.loadingTask.destroy().catch(() => undefined);
  }
}

/** Copies a page buffer onto a white canvas of the common (max) size, top-left aligned. */
function normalizeToCommonSize(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  targetWidth: number,
  targetHeight: number,
): Uint8ClampedArray {
  if (width === targetWidth && height === targetHeight) return source;
  const out = new Uint8ClampedArray(targetWidth * targetHeight * 4).fill(255);
  const rowBytes = width * 4;
  for (let y = 0; y < height; y += 1) {
    out.set(source.subarray(y * rowBytes, (y + 1) * rowBytes), y * targetWidth * 4);
  }
  return out;
}

function formatChangedPercent(ratio: number): string {
  const percent = ratio * 100;
  if (percent > 0 && percent < 0.01) return '<0.01%';
  return `${percent.toFixed(2)}%`;
}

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
  const [mode, setMode] = useState<CompareMode>('text');
  const [visualPage, setVisualPage] = useState(1);
  const [visualResult, setVisualResult] = useState<VisualResult | null>(null);
  const [visualBusy, setVisualBusy] = useState(false);
  const [visualError, setVisualError] = useState<string | null>(null);
  const visualGeneration = useRef(0);
  const visualUrlsRef = useRef<string[]>([]);

  // Object URLs created for the visual previews must not outlive the tool.
  useEffect(
    () => () => {
      visualGeneration.current += 1;
      for (const url of visualUrlsRef.current) URL.revokeObjectURL(url);
      visualUrlsRef.current = [];
    },
    [],
  );

  const loading = original.loadingFile || revised.loadingFile;
  const ready = Boolean(original.file && revised.file) && !loading;
  const errorMessage =
    mode === 'visual'
      ? (visualError ?? original.fileError ?? revised.fileError)
      : (error ?? original.fileError ?? revised.fileError);

  const comparablePages =
    original.file && revised.file ? Math.min(original.file.pages, revised.file.pages) : 0;
  const pageCountMismatch = Boolean(
    original.file && revised.file && original.file.pages !== revised.file.pages,
  );
  const clampedVisualPage =
    comparablePages > 0 ? Math.min(Math.max(1, visualPage), comparablePages) : 1;

  function clearVisualResult() {
    for (const url of visualUrlsRef.current) URL.revokeObjectURL(url);
    visualUrlsRef.current = [];
    setVisualResult(null);
  }

  /** Drops any visual result and invalidates an in-flight visual render. */
  function invalidateVisual() {
    visualGeneration.current += 1;
    clearVisualResult();
    setVisualError(null);
    setVisualPage(1);
  }

  function addOriginal(files: File[]) {
    reset();
    invalidateVisual();
    void original.addFiles(files);
  }

  function addRevised(files: File[]) {
    reset();
    invalidateVisual();
    void revised.addFiles(files);
  }

  function startOver() {
    reset();
    invalidateVisual();
    original.clear();
    revised.clear();
  }

  function changeMode(next: CompareMode) {
    if (next === mode) return;
    setMode(next);
    reset();
    invalidateVisual();
  }

  async function compareVisual(requestedPage: number) {
    const left = original.file;
    const right = revised.file;
    if (!left || !right || visualBusy) return;

    original.setFileError(null);
    revised.setFileError(null);

    const comparable = Math.min(left.pages, right.pages);
    if (comparable < 1) {
      setVisualError('These PDFs have no comparable pages to render.');
      return;
    }
    const page = Math.min(Math.max(1, requestedPage), comparable);
    const generation = ++visualGeneration.current;

    setVisualPage(page);
    setVisualBusy(true);
    setVisualError(null);
    clearVisualResult();

    const urls: string[] = [];
    try {
      const [aSettled, bSettled] = await Promise.allSettled([
        renderPageForVisualDiff(left, page),
        renderPageForVisualDiff(right, page),
      ]);
      if (aSettled.status === 'fulfilled') urls.push(aSettled.value.url);
      if (bSettled.status === 'fulfilled') urls.push(bSettled.value.url);
      if (aSettled.status === 'rejected') throw aSettled.reason;
      if (bSettled.status === 'rejected') throw bSettled.reason;
      if (generation !== visualGeneration.current) {
        for (const url of urls) URL.revokeObjectURL(url);
        return;
      }

      const aPage = aSettled.value;
      const bPage = bSettled.value;
      const width = Math.max(aPage.width, bPage.width);
      const height = Math.max(aPage.height, bPage.height);
      const result = diffPixels(
        normalizeToCommonSize(aPage.data, aPage.width, aPage.height, width, height),
        normalizeToCommonSize(bPage.data, bPage.width, bPage.height, width, height),
        width * height,
      );

      const diffCanvas = document.createElement('canvas');
      diffCanvas.width = width;
      diffCanvas.height = height;
      const diffContext = diffCanvas.getContext('2d');
      if (!diffContext) throw new Error('Your browser could not create the difference image.');
      const diffImageData = diffContext.createImageData(width, height);
      diffImageData.data.set(result.diff);
      diffContext.putImageData(diffImageData, 0, 0);
      const diffUrl = await canvasToPngUrl(diffCanvas);
      diffCanvas.width = 0;
      diffCanvas.height = 0;
      urls.push(diffUrl);

      if (generation !== visualGeneration.current) {
        for (const url of urls) URL.revokeObjectURL(url);
        return;
      }

      visualUrlsRef.current = urls;
      setVisualResult({
        page,
        originalUrl: aPage.url,
        revisedUrl: bPage.url,
        diffUrl,
        changedRatio: result.changedRatio,
        changed: result.changed,
        compared: result.compared,
        sizeMismatch: aPage.width !== bPage.width || aPage.height !== bPage.height,
      });
    } catch (caught) {
      for (const url of urls) URL.revokeObjectURL(url);
      if (generation === visualGeneration.current) {
        setVisualError(friendlyError(caught));
      }
    } finally {
      if (generation === visualGeneration.current) setVisualBusy(false);
    }
  }

  function changeVisualPage(next: number) {
    const page =
      comparablePages > 0 ? Math.min(Math.max(1, next), comparablePages) : Math.max(1, next);
    setVisualPage(page);
    // Once a comparison is on screen, paging re-runs it straight away;
    // before the first run it just picks the starting page.
    if (visualResult) {
      void compareVisual(page);
    } else {
      setVisualError(null);
    }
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
      <div className="mb-4">
        <Field
          label="Comparison type"
          hint={
            mode === 'visual'
              ? 'Renders pages and highlights changed pixels in red.'
              : 'Compares the words of each PDF, line by line.'
          }
        >
          <SegmentedControl label="Comparison type">
            <RadioPill
              name="compare-mode"
              value="text"
              checked={mode === 'text'}
              onChange={(value) => changeMode(value as CompareMode)}
            >
              Text
            </RadioPill>
            <RadioPill
              name="compare-mode"
              value="visual"
              checked={mode === 'visual'}
              onChange={(value) => changeMode(value as CompareMode)}
            >
              Visual
            </RadioPill>
          </SegmentedControl>
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <PdfSlot
          label="Original"
          title="Drop the original PDF here"
          file={original.file}
          loading={original.loadingFile}
          busy={busy || visualBusy}
          onFiles={addOriginal}
          onRemove={() => {
            reset();
            invalidateVisual();
            original.clear();
          }}
          onReplace={(next) => {
            reset();
            invalidateVisual();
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
          busy={busy || visualBusy}
          onFiles={addRevised}
          onRemove={() => {
            reset();
            invalidateVisual();
            revised.clear();
          }}
          onReplace={(next) => {
            reset();
            invalidateVisual();
            revised.replace({
              data: next.data,
              name: next.name,
              size: next.size,
              pages: next.pages ?? revised.file?.pages,
            });
          }}
        />
      </div>

      {mode === 'text' ? (
        <>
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
            . Images, fonts, and layout changes are not detected here — switch to Visual above
            for a pixel-by-pixel comparison instead.
          </Alert>
        </>
      ) : (
        <Alert tone="info" className="mt-4">
          This renders the same page number from each PDF at {VISUAL_DPI} DPI and compares it
          pixel by pixel, highlighting changed pixels in red below. Layout, image, and font
          changes show up here even when the text layer is unchanged.
        </Alert>
      )}

      {mode === 'visual' ? (
        <div className="mt-4 space-y-4">
          {pageCountMismatch ? (
            <Alert tone="warning">
              Page counts differ: the original has {original.file?.pages ?? 0} pages and the
              revised has {revised.file?.pages ?? 0}. Only the first {comparablePages}{' '}
              {comparablePages === 1 ? 'page' : 'pages'} can be compared, so page{' '}
              {clampedVisualPage} is the highest available.
            </Alert>
          ) : null}

          {comparablePages > 1 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[44px]"
                onClick={() => changeVisualPage(clampedVisualPage - 1)}
                disabled={visualBusy || clampedVisualPage <= 1}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>
              <span
                className="min-w-[120px] text-center text-sm tabular-nums text-ink-muted"
                aria-live="polite"
              >
                Page {clampedVisualPage} of {comparablePages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[44px]"
                onClick={() => changeVisualPage(clampedVisualPage + 1)}
                disabled={visualBusy || clampedVisualPage >= comparablePages}
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              {visualResult ? (
                <span className="text-xs text-ink-muted">Changing page re-runs the comparison.</span>
              ) : null}
            </div>
          ) : null}

          {visualBusy ? (
            <p className="text-sm text-ink-muted" role="status">
              Rendering page {clampedVisualPage} of both PDFs and comparing pixels…
            </p>
          ) : visualResult ? (
            <div>
              <p className="text-sm font-medium text-ink" role="status">
                Page {visualResult.page}: {formatChangedPercent(visualResult.changedRatio)} of
                pixels changed ({visualResult.changed.toLocaleString()} of{' '}
                {visualResult.compared.toLocaleString()} pixels compared).
                {!imagesDifferEnough(visualResult)
                  ? ' No meaningful visual difference above the 0.1% threshold.'
                  : ''}
              </p>
              {visualResult.sizeMismatch ? (
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  The rendered pages have different sizes, so the extra area counts as changed.
                </p>
              ) : null}
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                {(
                  [
                    { label: 'Original', url: visualResult.originalUrl, alt: `Original PDF page ${visualResult.page}` },
                    { label: 'Revised', url: visualResult.revisedUrl, alt: `Revised PDF page ${visualResult.page}` },
                    { label: 'Difference', url: visualResult.diffUrl, alt: `Visual difference on page ${visualResult.page}` },
                  ] as const
                ).map((panel) => (
                  <figure key={panel.label}>
                    <figcaption className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                      {panel.label}
                    </figcaption>
                    <div className="overflow-auto rounded-xl border border-line bg-cream p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={panel.url}
                        alt={panel.alt}
                        className="block h-auto w-full select-none rounded-lg bg-white"
                        draggable={false}
                      />
                    </div>
                  </figure>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                Red marks pixels that changed between the two renders. Everything else is shown
                in grayscale so small changes stay easy to spot.
              </p>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">
              {ready
                ? `Add both PDFs above, then choose Compare visually to render page ${clampedVisualPage} of each.`
                : 'Add both the original and revised PDFs above, then compare page 1 visually.'}
            </p>
          )}
        </div>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {mode === 'text' && result ? (
        <ResultPanel
          result={result}
          onReset={startOver}
          tool="compare-pdfs"
          title="Text comparison ready!"
        />
      ) : null}

      <RunBar
        label={mode === 'visual' ? 'Compare visually' : 'Compare PDFs'}
        onRun={() => void (mode === 'visual' ? compareVisual(clampedVisualPage) : compare())}
        disabled={!ready}
        busy={mode === 'visual' ? visualBusy : busy}
        icon={<FileDiff className="h-4 w-4" aria-hidden="true" />}
        note={
          mode === 'visual'
            ? 'We render each page at 100 DPI and highlight changed pixels in red. Only the same page number is compared in each file.'
            : 'We compare the words, not the layout. Columns and tables can differ even when the text matches.'
        }
      />
    </Card>
  );
}
