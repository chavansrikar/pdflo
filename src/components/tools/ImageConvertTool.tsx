'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Images } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Progress, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, uid } from '@/lib/format';
import { convertedName, imageMime, isSupportedImage, convertImageBlob, type ImageFormat } from '@/lib/image/convert';
import { yieldToBrowser } from '@/lib/pdf/progress';

/** The slug the visitor opened decides the sensible default output format. */
const FORMAT_BY_SLUG: Record<string, ImageFormat> = {
  'jpeg-to-jpg': 'jpg',
  'png-to-jpg': 'jpg',
  'jpg-to-png': 'png',
  'webp-to-jpg': 'jpg',
  'jpg-to-webp': 'webp',
  'png-to-webp': 'webp',
  'webp-to-png': 'png',
};

const ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
const MAX_INPUTS = 50;
const FORMAT_LABEL: Record<ImageFormat, string> = { png: 'PNG', jpg: 'JPG', webp: 'WebP' };

type ImageItem = {
  id: string;
  file: File;
  name: string;
  preview: string;
  size: number;
};

function sourceLabel(file: File): string {
  const type = (file.type ?? '').toLowerCase();
  if (type === 'image/jpeg') return 'JPG';
  if (type === 'image/png') return 'PNG';
  if (type === 'image/webp') return 'WebP';
  if (/\.jpe?g$/i.test(file.name)) return 'JPG';
  if (/\.png$/i.test(file.name)) return 'PNG';
  if (/\.webp$/i.test(file.name)) return 'WebP';
  return 'Image';
}

export function ImageConvertTool() {
  const pathname = usePathname();
  const slug = pathname?.split('/').filter(Boolean).pop() ?? '';
  const toolId = slug || 'image-convert';
  const { busy, error, result, progress, setProgress, run, reset } = useTaskRunner(toolId);

  const [items, setItems] = useState<ImageItem[]>([]);
  const [format, setFormat] = useState<ImageFormat>(() => FORMAT_BY_SLUG[slug] ?? 'jpg');
  const [quality, setQuality] = useState(0.92);
  const [fileError, setFileError] = useState<string | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // The dynamic component may be reused when navigating between these slugs.
  useEffect(() => {
    const next = FORMAT_BY_SLUG[slug];
    if (next) setFormat(next);
  }, [slug]);

  // Object URLs live for the page session; release them on unmount.
  useEffect(
    () => () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
    },
    [],
  );

  const addFiles = useCallback(
    (files: File[]) => {
      reset();
      setFileError(null);

      const supported = files.filter(isSupportedImage);
      const skipped = files.length - supported.length;
      const room = MAX_INPUTS - itemsRef.current.length;
      const chosen = supported.slice(0, Math.max(0, room));

      if (chosen.length) {
        const added = chosen.map((file) => ({
          id: uid(),
          file,
          name: file.name,
          preview: URL.createObjectURL(file),
          size: file.size,
        }));
        setItems((current) => [...current, ...added]);
      }

      if (skipped > 0 && !chosen.length) {
        setFileError('Those files are not JPG, PNG, or WebP images. Choose a supported file and try again.');
      } else if (skipped > 0) {
        setFileError(`${skipped} ${skipped === 1 ? 'file was' : 'files were'} skipped — use JPG, PNG, or WebP.`);
      } else if (supported.length > chosen.length) {
        setFileError(`Only the first ${MAX_INPUTS} images were added. Convert the rest as a second batch.`);
      }
    },
    [reset],
  );

  function removeItem(id: string) {
    reset();
    setItems((current) => {
      const target = current.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return current.filter((item) => item.id !== id);
    });
  }

  function startOver() {
    reset();
    items.forEach((item) => URL.revokeObjectURL(item.preview));
    setItems([]);
    setFileError(null);
  }

  function chooseFormat(next: string) {
    reset();
    setFormat(next as ImageFormat);
  }

  async function convert() {
    if (!items.length) return;
    const snapshot = items.map(({ name, file }) => ({ name, file }));
    const target = format;
    const chosenQuality = quality;

    await run(`${toolId}-convert`, async () => {
      const outputs = [];
      for (let index = 0; index < snapshot.length; index += 1) {
        const item = snapshot[index]!;
        setProgress({
          done: index,
          total: snapshot.length,
          label: `Converting ${item.name} (${index + 1} of ${snapshot.length})…`,
        });
        const blob = await convertImageBlob(item.file, target, chosenQuality);
        outputs.push({
          name: convertedName(item.name, target),
          data: new Uint8Array(await blob.arrayBuffer()),
          mime: imageMime(target),
        });
        setProgress({
          done: index + 1,
          total: snapshot.length,
          label: `Converted ${index + 1} of ${snapshot.length}…`,
        });
        // Let the browser paint the new progress value between images.
        if (index < snapshot.length - 1) await yieldToBrowser();
      }

      const totalBytes = outputs.reduce((sum, output) => sum + output.data.byteLength, 0);
      const caveat =
        target === 'png'
          ? 'PNG keeps every pixel in the result, but it cannot recover detail already lost in a JPG or WebP source.'
          : `${FORMAT_LABEL[target]} is re-encoded at ${Math.round(chosenQuality * 100)}% quality, so fine detail can be lost; transparent areas become white in JPG. JPEG to JPG also re-encodes — keep the original if you do not need to change format.`;

      return {
        name: `${toolId}.zip`,
        outputs,
        outputMode: 'zip' as const,
        meta: `${outputs.length} ${outputs.length === 1 ? 'image' : 'images'} · ${FORMAT_LABEL[target]} · ${formatBytes(totalBytes)}`,
        note: `${caveat} All work happened in this browser tab; nothing was uploaded.`,
      };
    });
  }

  const errorMessage = error ?? fileError;
  const plural = items.length === 1 ? 'image' : 'images';

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!items.length ? (
        <Dropzone
          onFiles={addFiles}
          accept={ACCEPT}
          multiple
          title="Drop images to convert"
          hint="JPG, JPEG, PNG, and WebP. Add several at once; each file is converted separately and downloaded in a ZIP."
          disabled={busy}
        />
      ) : (
        <div className="space-y-5">
          <div>
            <p className="text-sm font-medium text-ink">
              {items.length} {plural} selected
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {formatBytes(items.reduce((sum, item) => sum + item.size, 0))} of source images
            </p>
          </div>

          <FileList
            items={items.map((item) => ({
              id: item.id,
              name: item.name,
              size: item.size,
              meta: sourceLabel(item.file),
              preview: item.preview,
            }))}
            onRemove={removeItem}
            showOrder={false}
            disabled={busy}
          />

          {items.length < MAX_INPUTS ? (
            <Dropzone
              onFiles={addFiles}
              accept={ACCEPT}
              multiple
              compact
              title="Add more images"
              hint={`Up to ${MAX_INPUTS} images per batch.`}
              disabled={busy}
            />
          ) : null}
        </div>
      )}

      <fieldset className="mt-5 space-y-4" disabled={busy}>
        <Field label="Convert to" hint="The page you opened starts with this format. You can change it here.">
          <SegmentedControl label="Output format">
            {(['png', 'jpg', 'webp'] as const).map((option) => (
              <RadioPill
                key={option}
                name="image-convert-format"
                value={option}
                checked={format === option}
                onChange={chooseFormat}
              >
                {FORMAT_LABEL[option]}
              </RadioPill>
            ))}
          </SegmentedControl>
        </Field>

        {format !== 'png' ? (
          <Field
            label="Quality"
            htmlFor="image-convert-quality"
            hint={`${Math.round(quality * 100)}% quality. Higher keeps more detail but makes larger files. PNG ignores this setting.`}
          >
            <input
              id="image-convert-quality"
              type="range"
              min={0.5}
              max={1}
              step={0.05}
              value={quality}
              onChange={(event) => {
                setQuality(Number(event.target.value));
                reset();
              }}
              className="mt-3 w-full accent-mint-600"
            />
          </Field>
        ) : null}
      </fieldset>

      <Alert tone="info" className="mt-4">
        JPG and WebP are lossy: re-encoding can soften fine detail, and JPG has no transparency, so
        transparent pixels become white. PNG is lossless but cannot restore detail already lost in
        the source. Converting JPEG to JPG simply re-encodes the pixels — keep the original if you do
        not need a different format.
      </Alert>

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

      {result ? <ResultPanel result={result} onReset={startOver} tool={toolId} /> : null}

      <RunBar
        label={items.length ? `Convert ${items.length} ${plural}` : 'Convert images'}
        onRun={() => void convert()}
        disabled={!items.length}
        busy={busy}
        icon={<Images className="h-4 w-4" aria-hidden="true" />}
        note="Converted in your browser with a local canvas. No upload, no queue, no account."
      />
    </Card>
  );
}
