'use client';

import { useMemo, useState } from 'react';
import { ImageDown } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { Progress } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { extractEmbeddedImages } from '@/lib/pdf/extract-images';

type ImageFormat = 'png' | 'jpeg';

export function ExtractImagesTool() {
  const single = useSinglePdf();
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner('extract-images');
  const [format, setFormat] = useState<ImageFormat>('png');
  const [pageInput, setPageInput] = useState('');

  const selection = useMemo(() => {
    if (!single.file) return { pages: [] as number[], error: null as string | null };
    const trimmed = pageInput.trim();
    if (!trimmed || trimmed.toLowerCase() === 'all') {
      return { pages: [] as number[], error: null as string | null };
    }
    try {
      return {
        pages: rangesToPageIndices(parsePageRanges(trimmed, single.file.pages)).map((page) => page + 1),
        error: null as string | null,
      };
    } catch (caught) {
      return {
        pages: [] as number[],
        error: caught instanceof Error ? caught.message : 'Check the page numbers.',
      };
    }
  }, [single.file, pageInput]);

  const errorMessage = error ?? single.fileError ?? selection.error;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function extract() {
    if (!single.file || selection.error) return;
    const file = single.file;
    const pages = selection.pages;
    const chosenFormat = format;
    single.setFileError(null);

    await run('extract-images', async () => {
      const outputs = await extractEmbeddedImages(
        { name: file.name, data: file.data },
        { pages, format: chosenFormat },
        (done, total) => setProgress({ done, total, label: `Reading page ${done} of ${total}…` }),
      );
      return {
        name: `${safeBaseName(file.name)}-images.zip`,
        outputs,
        outputMode: 'zip' as const,
        meta: `${outputs.length} ${outputs.length === 1 ? 'image' : 'images'} · ${formatBytes(outputs.reduce((sum, item) => sum + item.data.byteLength, 0))}`,
        note: 'Best effort: tiled, masked, or CMYK images may be split into several files or skipped. Pages with no extractable image are rendered instead. Transparency is lost when JPEG is selected.',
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
          title="Drop one PDF here"
          hint="Pull the images embedded in a PDF into a ZIP. Everything happens in this tab."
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

          <Field label="Image format">
            <SegmentedControl label="Image format">
              <RadioPill name="image-format" value="png" checked={format === 'png'} onChange={() => setFormat('png')}>
                PNG
              </RadioPill>
              <RadioPill
                name="image-format"
                value="jpeg"
                checked={format === 'jpeg'}
                onChange={() => setFormat('jpeg')}
              >
                JPEG
              </RadioPill>
            </SegmentedControl>
          </Field>

          <Field
            label="Pages"
            htmlFor="extract-images-pages"
            hint="Leave blank for every page. Ranges like 1-3, 7 are fine."
          >
            <Input
              id="extract-images-pages"
              value={pageInput}
              onChange={(event) => setPageInput(event.target.value)}
              placeholder="All pages"
              spellCheck={false}
              autoCapitalize="off"
              disabled={busy}
            />
          </Field>

          <Alert tone="info">
            This reads embedded image objects, not a visual screenshot of each page. Tiled or masked
            images may be reassembled into several files or skipped; if a page has no extractable
            image, the whole page is rendered instead.
          </Alert>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="extract-images" /> : null}

      <RunBar
        label="Extract images"
        onRun={extract}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<ImageDown className="h-4 w-4" aria-hidden="true" />}
        note="Images are read in your browser and zipped locally. No upload, no queue."
      />
    </Card>
  );
}
