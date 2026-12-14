'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Images, Plus } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, RadioPill, SegmentedControl, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, uid } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { friendlyError } from '@/lib/pdf/errors';
import { decodeImageFile, MAX_IMAGES, type DecodedImage } from '@/lib/pdf/image-client';
import { imagesToPdf, type ImagesToPdfOptions } from '@/lib/pdf/images';

type ImageItem = DecodedImage & {
  id: string;
  preview: string;
  originalSize: number;
};

function isImageFile(file: File): boolean {
  return (
    /^image\/(jpeg|png|webp|hei[cf]|heif|avif|svg\+xml|gif|bmp)$/i.test(file.type) ||
    /\.(jpe?g|png|webp|hei[cf]|avif|svg|gif|bmp)$/i.test(file.name)
  );
}

export function ImagesToPdfTool() {
  const { busy, error, result, run, reset } = useTaskRunner('images-to-pdf');
  const [items, setItems] = useState<ImageItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pageSize, setPageSize] = useState<ImagesToPdfOptions['pageSize']>('fit');
  const [orientation, setOrientation] = useState<ImagesToPdfOptions['orientation']>('auto');
  const [margin, setMargin] = useState(24);
  const [skipped, setSkipped] = useState<string[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // Object URLs live for the page session; release them on unmount.
  useEffect(
    () => () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
    },
    [],
  );

  const addFiles = useCallback(
    async (files: File[]) => {
      reset();
      setFileError(null);

      const images = files.filter(isImageFile);
      const nonImages = files.length - images.length;
      const room = MAX_IMAGES - itemsRef.current.length;
      if (room <= 0) {
        setFileError(`Add up to ${MAX_IMAGES} images at a time.`);
        return;
      }

      const chosen = images.slice(0, room);
      const overflow = images.length - chosen.length;
      setLoading(true);

      const decoded: ImageItem[] = [];
      const failures: string[] = [];

      for (const file of chosen) {
        try {
          const image = await decodeImageFile(file);
          decoded.push({
            ...image,
            id: uid(),
            preview: URL.createObjectURL(file),
            originalSize: file.size,
          });
        } catch (caught) {
          failures.push(friendlyError(caught));
        }
      }

      if (decoded.length) setItems((current) => [...current, ...decoded]);
      setSkipped((current) => [...current, ...failures]);

      if (nonImages > 0) {
        setFileError(`${nonImages} ${nonImages === 1 ? 'file was' : 'files were'} skipped — use JPG, PNG, or WebP.`);
      } else if (overflow > 0) {
        setFileError(`Only the first ${MAX_IMAGES} images were added. Build the rest as a second PDF.`);
      } else if (failures.length) {
        setFileError(failures[0]!);
      }

      setLoading(false);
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

  function moveItem(index: number, direction: -1 | 1) {
    reset();
    const target = index + direction;
    setItems((current) => {
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  }

  function startOver() {
    reset();
    items.forEach((item) => URL.revokeObjectURL(item.preview));
    setItems([]);
    setSkipped([]);
    setFileError(null);
  }

  async function createPdf() {
    if (!items.length) return;
    setFileError(null);
    const snapshot = items;

    await run('images-to-pdf', async () => {
      const bytes = await imagesToPdf(
        snapshot.map(({ name, data, mime }) => ({ name, data, mime })),
        { pageSize, orientation, margin },
      );
      const totalInput = snapshot.reduce((sum, item) => sum + item.originalSize, 0);
      return {
        name:
          snapshot.length === 1
            ? `${snapshot[0]!.name.replace(/\.[^.]+$/, '')}.pdf`
            : `images-to-pdf-${snapshot.length}-pages.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${snapshot.length} ${snapshot.length === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: `From ${formatBytes(totalInput)} of images. Pages use ${pageSize === 'fit' ? 'the image size' : pageSize.toUpperCase()} with a ${margin} pt margin.`,
      };
    });
  }

  const errorMessage = error ?? fileError;

  return (
    <Card
      className="p-4 sm:p-6"
      data-has-result={result ? 'true' : undefined}
    >
      {!items.length ? (
        <Dropzone
          onFiles={(files) => void addFiles(files)}
          accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/svg+xml,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.svg,.gif,.bmp"
          multiple
          title="Drop images here"
          hint="JPG, PNG, or WebP. Each image becomes one page, in the order shown."
          disabled={busy || loading}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-ink">
                {items.length} {items.length === 1 ? 'image' : 'images'}, in this order
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {formatBytes(items.reduce((sum, item) => sum + item.originalSize, 0))} of source images
              </p>
            </div>
            {items.length > 1 ? (
              <span className="rounded-full border border-line bg-cream px-2.5 py-1 text-[11px] text-ink-muted">
                Top image is page 1
              </span>
            ) : null}
          </div>

          <FileList
            items={items.map((item) => ({
              id: item.id,
              name: item.name,
              size: item.originalSize,
              meta: item.mime === 'image/png' ? 'PNG' : 'JPEG',
              preview: item.preview,
            }))}
            onRemove={removeItem}
            onMove={moveItem}
            disabled={busy || loading}
          />

          {items.length < MAX_IMAGES ? (
            <Dropzone
              onFiles={(files) => void addFiles(files)}
              accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/svg+xml,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.svg,.gif,.bmp"
              multiple
              compact
              title="Add more images"
              hint={`Up to ${MAX_IMAGES} images per PDF.`}
              disabled={busy || loading}
            />
          ) : null}

          <fieldset className="space-y-4" disabled={busy || loading}>
            <legend className="text-sm font-medium text-ink">Page setup</legend>

            <Field label="Page size">
              <SegmentedControl label="Page size">
                <RadioPill name="image-page-size" value="fit" checked={pageSize === 'fit'} onChange={(value) => setPageSize(value as ImagesToPdfOptions['pageSize'])}>
                  Fit the image
                </RadioPill>
                <RadioPill name="image-page-size" value="a4" checked={pageSize === 'a4'} onChange={(value) => setPageSize(value as ImagesToPdfOptions['pageSize'])}>
                  A4
                </RadioPill>
                <RadioPill
                  name="image-page-size"
                  value="letter"
                  checked={pageSize === 'letter'}
                  onChange={(value) => setPageSize(value as ImagesToPdfOptions['pageSize'])}
                >
                  US Letter
                </RadioPill>
              </SegmentedControl>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Orientation"
                htmlFor="image-orientation"
                hint={pageSize === 'fit' ? 'Fitted pages follow the image shape.' : 'Auto turns pages to match wide images.'}
              >
                <Select
                  id="image-orientation"
                  value={orientation}
                  onChange={(event) => setOrientation(event.target.value as ImagesToPdfOptions['orientation'])}
                  disabled={busy || loading || pageSize === 'fit'}
                >
                  <option value="auto">Auto</option>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </Select>
              </Field>

              <Field label="Margin" htmlFor="image-margin" hint={`${margin} pt of white space around each image`}>
                <input
                  id="image-margin"
                  type="range"
                  min={0}
                  max={72}
                  step={4}
                  value={margin}
                  onChange={(event) => setMargin(Number(event.target.value))}
                  disabled={busy || loading}
                  className="mt-3 w-full accent-mint-600"
                />
              </Field>
            </div>
          </fieldset>
        </div>
      )}

      {loading ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Preparing images…
        </p>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {skipped.length > 1 ? (
        <Alert tone="warning" className="mt-3">
          {skipped.length - 1} more {skipped.length - 1 === 1 ? 'image was' : 'images were'} skipped. Check the
          file types above.
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="images-to-pdf" /> : null}

      <RunBar
        label={items.length ? `Create ${items.length}-page PDF` : 'Create PDF'}
        onRun={() => void createPdf()}
        disabled={!items.length || loading}
        busy={busy}
        icon={<Images className="h-4 w-4" aria-hidden="true" />}
        note={
          items.length
            ? 'JPG and PNG pixels are embedded as-is — no extra quality loss. Images stay on your device.'
            : 'Add at least one image.'
        }
      />

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
        <Plus className="h-3 w-3" aria-hidden="true" />
        HEIC photos from iPhone decode where your browser supports them (Safari); elsewhere export as JPG first.
      </p>
    </Card>
  );
}
