'use client';

import { useMemo, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { friendlyError } from '@/lib/pdf/errors';
import { bytesToBlob } from '@/lib/pdf/download';
import { decodeImageFile, type DecodedImage } from '@/lib/pdf/image-client';
import { parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { addImageToPdf, type StampPlacement } from '@/lib/pdf/stamp';

export function AddImageTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('add-image');
  const [image, setImage] = useState<DecodedImage | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [loadingImage, setLoadingImage] = useState(false);
  const [pageInput, setPageInput] = useState('1');
  const [placement, setPlacement] = useState<StampPlacement>('bottom-right');
  const [x, setX] = useState(72);
  const [y, setY] = useState(72);
  const [widthRatio, setWidthRatio] = useState(28);
  const [opacity, setOpacity] = useState(100);
  const [margin, setMargin] = useState(36);

  const selection = useMemo(() => {
    if (!single.file) return { pages: [] as number[], error: null as string | null };
    const trimmed = pageInput.trim();
    if (!trimmed || trimmed.toLowerCase() === 'all') {
      return { pages: [] as number[], error: null as string | null };
    }
    try {
      return {
        pages: rangesToPageIndices(parsePageRanges(trimmed, single.file.pages)),
        error: null as string | null,
      };
    } catch (caught) {
      return {
        pages: [] as number[],
        error: caught instanceof Error ? caught.message : 'Check the page numbers.',
      };
    }
  }, [single.file, pageInput]);

  const errorMessage = error ?? single.fileError ?? imageError ?? selection.error;

  function startOver() {
    reset();
    single.clear();
    setImage(null);
    setImageError(null);
  }

  async function addImage(files: File[]) {
    const candidate = files[0];
    if (!candidate) return;
    reset();
    setImage(null);
    setImageError(null);
    setLoadingImage(true);
    try {
      setImage(await decodeImageFile(candidate));
    } catch (caught) {
      setImageError(friendlyError(caught));
    } finally {
      setLoadingImage(false);
    }
  }

  async function stamp() {
    if (!single.file || !image || selection.error) return;
    const file = single.file;
    const chosenImage = image;
    single.setFileError(null);
    setImageError(null);

    await run('add-image', async () => {
      const bytes = await addImageToPdf({ name: file.name, data: file.data }, {
        image: chosenImage,
        pages: selection.pages,
        placement,
        widthRatio: widthRatio / 100,
        opacity: opacity / 100,
        margin,
        x,
        y,
      });
      return {
        name: `${safeBaseName(file.name)}-stamped.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${formatBytes(bytes.byteLength)} · visual stamp`,
        note: 'This is a visual stamp, not a certified signature or a cryptographic e-signature. It does not prove who placed the image.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!single.file ? (
        <Dropzone
          onFiles={(files) => {
            reset();
            void single.addFiles(files);
          }}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Add a logo, photo, or handwritten mark to a copy of your PDF. Nothing leaves this tab."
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

          {image ? (
            <FileList
              items={[
                {
                  id: 'stamp-image',
                  name: image.name,
                  size: image.size,
                  data: image.data,
                  meta: 'Image to stamp',
                },
              ]}
              onRemove={() => {
                setImage(null);
                setImageError(null);
              }}
              showOrder={false}
              disabled={busy}
            />
          ) : (
            <Dropzone
              onFiles={(files) => void addImage(files)}
              accept="image/png,image/jpeg,image/webp,image/avif,image/heic,image/svg+xml,.png,.jpg,.jpeg,.webp,.avif,.heic,.svg"
              multiple={false}
              compact
              title="Add a PNG, JPG, or WebP image"
              hint="WebP is converted to JPEG in your browser before it is embedded."
              disabled={busy || loadingImage}
            />
          )}

          {loadingImage ? (
            <p className="text-xs text-ink-muted" role="status">
              Reading image…
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Pages"
              htmlFor="stamp-pages"
              hint="Use ranges like 1-3, 5. Leave blank for every page."
            >
              <Input
                id="stamp-pages"
                value={pageInput}
                onChange={(event) => setPageInput(event.target.value)}
                placeholder="1"
                spellCheck={false}
                autoCapitalize="off"
                disabled={busy}
              />
            </Field>
            <Field label="Position" htmlFor="stamp-placement">
              <Select
                id="stamp-placement"
                value={placement}
                onChange={(event) => setPlacement(event.target.value as StampPlacement)}
                disabled={busy}
              >
                <option value="bottom-right">Bottom right</option>
                <option value="bottom-center">Bottom center</option>
                <option value="bottom-left">Bottom left</option>
                <option value="top-right">Top right</option>
                <option value="top-center">Top center</option>
                <option value="top-left">Top left</option>
                <option value="custom">Custom x / y</option>
              </Select>
            </Field>
          </div>

          {placement === 'custom' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="X from left" htmlFor="stamp-x" hint="Points from the left edge">
                <Input
                  id="stamp-x"
                  type="number"
                  min={0}
                  max={2000}
                  value={x}
                  onChange={(event) => setX(Number(event.target.value))}
                  disabled={busy}
                />
              </Field>
              <Field label="Y from bottom" htmlFor="stamp-y" hint="Points from the bottom edge">
                <Input
                  id="stamp-y"
                  type="number"
                  min={0}
                  max={2000}
                  value={y}
                  onChange={(event) => setY(Number(event.target.value))}
                  disabled={busy}
                />
              </Field>
            </div>
          ) : (
            <Field label="Distance from edge" htmlFor="stamp-margin" hint={`${margin} pt`}>
              <Input
                id="stamp-margin"
                type="range"
                min={8}
                max={100}
                step={2}
                value={margin}
                onChange={(event) => setMargin(Number(event.target.value))}
                disabled={busy}
                className="h-11 px-2"
              />
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Image width" htmlFor="stamp-width" hint={`${widthRatio}% of the page width`}>
              <Input
                id="stamp-width"
                type="range"
                min={10}
                max={80}
                step={1}
                value={widthRatio}
                onChange={(event) => setWidthRatio(Number(event.target.value))}
                disabled={busy}
                className="h-11 px-2"
              />
            </Field>
            <Field label="Opacity" htmlFor="stamp-opacity" hint={`${opacity}%`}>
              <Input
                id="stamp-opacity"
                type="range"
                min={10}
                max={100}
                step={5}
                value={opacity}
                onChange={(event) => setOpacity(Number(event.target.value))}
                disabled={busy}
                className="h-11 px-2"
              />
            </Field>
          </div>

          <Alert tone="info">
            The image is drawn on top of a new copy of the PDF. This is a visual stamp, not a
            certified e-signature: it includes no identity check, certificate, or audit trail.
          </Alert>
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading PDF…
        </p>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="add-image" /> : null}

      <RunBar
        label="Add image to PDF"
        onRun={() => void stamp()}
        disabled={!single.file || !image || single.loadingFile || loadingImage}
        busy={busy}
        icon={<ImagePlus className="h-4 w-4" aria-hidden="true" />}
        note="The stamp is embedded locally into a new PDF. Your original is never changed."
      />
    </Card>
  );
}
