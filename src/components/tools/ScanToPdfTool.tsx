'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Images, RotateCw, Trash2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Badge, Button, Card, Checkbox, Field, Select } from '@/components/ui';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName, uid } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { decodeImageFile } from '@/lib/pdf/image-client';
import { buildScanPdf, enhanceImage, type ScanImage } from '@/lib/pdf/scan';

type Rotation = 0 | 90 | 180 | 270;
type ScanItem = {
  id: string;
  file: File;
  name: string;
  size: number;
  url: string;
  rotation: Rotation;
};

const MAX_ITEMS = 30;
const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPTED = /\.(jpe?g|png|webp|hei[cf]|avif)$/i;

function mimeOf(file: File): string | null {
  if (file.type) return file.type;
  if (/\.jpe?g$/i.test(file.name)) return 'image/jpeg';
  if (/\.png$/i.test(file.name)) return 'image/png';
  if (/\.webp$/i.test(file.name)) return 'image/webp';
  if (/\.heic$/i.test(file.name)) return 'image/heic';
  if (/\.avif$/i.test(file.name)) return 'image/avif';
  return null;
}

export function ScanToPdfTool() {
  const runner = useTaskRunner('scan-to-pdf');
  const [items, setItems] = useState<ScanItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState<'fit' | 'a4' | 'letter'>('fit');
  const [margin, setMargin] = useState(24);
  const [enhance, setEnhance] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const liveItems = useRef(items);
  liveItems.current = items;

  useEffect(() => {
    return () => {
      for (const item of liveItems.current) URL.revokeObjectURL(item.url);
    };
  }, []);

  function resetAll() {
    runner.reset();
    for (const item of items) URL.revokeObjectURL(item.url);
    setItems([]);
    setError(null);
  }

  function addFiles(files: File[]) {
    if (!files.length) return;
    runner.reset();
    setError(null);

    const next: ScanItem[] = [];
    for (const file of files) {
      if (items.length + next.length >= MAX_ITEMS) {
        setError(`Build a scan from ${MAX_ITEMS} images or fewer.`);
        break;
      }
      const mime = mimeOf(file);
      if (!mime || !ACCEPTED.test(file.name)) {
        setError(`“${file.name}” is not a supported image. Choose a photo or scan.`);
        continue;
      }
      if (file.size === 0) {
        setError(`“${file.name}” is empty.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError(`“${file.name}” is larger than 25 MB. Resize it and try again.`);
        continue;
      }
      next.push({
        id: uid(),
        file,
        name: file.name,
        size: file.size,
        url: URL.createObjectURL(file),
        rotation: 0,
      });
    }

    if (next.length) setItems((current) => [...current, ...next]);
  }

  function remove(id: string) {
    setItems((current) => {
      const target = current.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((item) => item.id !== id);
    });
  }

  function rotate(id: string) {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, rotation: (((item.rotation + 90) % 360) as Rotation) }
          : item,
      ),
    );
  }

  function move(id: string, direction: -1 | 1) {
    setItems((current) => {
      const index = current.findIndex((item) => item.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  }

  async function run() {
    if (items.length === 0) return;
    await runner.run('scan-to-pdf', async () => {
      const images: ScanImage[] = [];
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index]!;
        // Normalise EXIF orientation before embedding: phone photos otherwise
        // look upright in the thumbnail but appear sideways in the PDF.
        const decoded = await decodeImageFile(item.file);
        let data: Uint8Array = decoded.data;
        let outputMime: 'image/jpeg' | 'image/png' = decoded.mime;
        if (enhance) {
          data = await enhanceImage(data, outputMime);
          outputMime = 'image/jpeg';
        }
        images.push({
          name: item.name,
          data,
          mime: outputMime,
          rotation: item.rotation,
        });
        runner.setProgress({
          done: index + 1,
          total: items.length,
          label: `Preparing image ${index + 1} of ${items.length}…`,
        });
      }

      const bytes = await buildScanPdf(images, { pageSize, margin });
      return {
        name: `${safeBaseName(items[0]!.name)}-scan.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${images.length} ${images.length === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: enhance
          ? 'Each photo was converted to clean greyscale before being placed in the PDF.'
          : 'Photos were placed in the PDF without changing their colours.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6">
      {items.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <Dropzone
            onFiles={addFiles}
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            multiple
            title="Drop photos or scans here"
            hint="JPG and PNG. Up to 30 images, 25 MB each. Nothing is uploaded."
            disabled={runner.busy}
          />
          <div className="flex flex-col justify-center gap-3 rounded-2xl border border-dashed border-line bg-cream p-4 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-white text-mint-700 shadow-sm">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-ink">Use your camera</p>
            <p className="text-xs text-ink-muted">Snap a page on mobile and add it straight to the scan.</p>
            <Button type="button" variant="outline" onClick={() => cameraRef.current?.click()} disabled={runner.busy}>
              <Camera className="h-4 w-4" aria-hidden="true" />
              Take a photo
            </Button>
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium text-ink">
              <Images className="h-4 w-4 text-mint-700" aria-hidden="true" />
              {items.length} {items.length === 1 ? 'image' : 'images'}
              <Badge tone="neutral">{formatBytes(items.reduce((sum, item) => sum + item.size, 0))}</Badge>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => cameraRef.current?.click()}
                disabled={runner.busy}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Add photo
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => libraryRef.current?.click()}
                disabled={runner.busy}
              >
                <Images className="h-4 w-4" aria-hidden="true" />
                Add images
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={resetAll} disabled={runner.busy}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Clear all
              </Button>
            </div>
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
            <input
              ref={libraryRef}
              type="file"
              accept="image/jpeg,image/png,.jpg,.jpeg,.png"
              multiple
              className="sr-only"
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
          </div>

          <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
            {items.map((item, index) => (
              <li key={item.id} className="overflow-hidden rounded-xl border border-line bg-white">
                <div className="grid h-32 place-items-center bg-cream p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={item.name}
                    className="max-h-28 max-w-full object-contain transition-transform"
                    style={{ transform: `rotate(${item.rotation}deg)` }}
                  />
                </div>
                <div className="space-y-2 border-t border-line p-2">
                  <p className="truncate text-xs font-medium text-ink" title={item.name}>
                    {index + 1}. {item.name}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => move(item.id, -1)}
                        disabled={index === 0 || runner.busy}
                        aria-label="Move earlier"
                        className="min-h-[44px] min-w-[44px] px-0"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => move(item.id, 1)}
                        disabled={index === items.length - 1 || runner.busy}
                        aria-label="Move later"
                        className="min-h-[44px] min-w-[44px] px-0"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => rotate(item.id)}
                        disabled={runner.busy}
                        aria-label="Rotate image"
                        className="min-h-[44px] min-w-[44px] px-0"
                      >
                        <RotateCw className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => remove(item.id)}
                        disabled={runner.busy}
                        aria-label="Remove image"
                        className="min-h-[44px] min-w-[44px] px-0"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Page size" hint="Fit keeps each photo's own shape. A4 and Letter turn photos into paper pages.">
              <Select
                value={pageSize}
                onChange={(event) => setPageSize(event.target.value as 'fit' | 'a4' | 'letter')}
                disabled={runner.busy}
              >
                <option value="fit">Fit the photo</option>
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
              </Select>
            </Field>
            <Field label="Margin" hint={`${margin} pt of white space around each photo.`}>
              <input
                type="range"
                min={0}
                max={72}
                step={4}
                value={margin}
                onChange={(event) => setMargin(Number(event.target.value))}
                className="h-2 w-full accent-mint-700"
                aria-label="Page margin"
              />
            </Field>
          </div>

          <Checkbox
            checked={enhance}
            onChange={(event) => setEnhance(event.target.checked)}
            label="Clean up photos"
            description="Greyscale and a gentle contrast boost make phone photos easier to read. Colours are removed."
          />
        </div>
      )}

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {runner.error ? <Alert tone="error" className="mt-4">{runner.error}</Alert> : null}
      {runner.result ? <ResultPanel result={runner.result} onReset={resetAll} tool="scan-to-pdf" /> : null}

      <RunBar
        label="Create PDF"
        onRun={run}
        disabled={items.length === 0}
        busy={runner.busy}
        note={
          items.length
            ? 'Images stay in this tab. Rotate and reorder before building the PDF.'
            : undefined
        }
      />
    </Card>
  );
}
