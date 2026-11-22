'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Eraser, PenLine, Signature } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Input, RadioPill, SegmentedControl, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import {
  signPdf,
  type SignaturePages,
  type SignaturePlacement,
} from '@/lib/pdf/sign';

type SignatureMode = 'draw' | 'type';

function trimCanvas(canvas: HTMLCanvasElement): string | null {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const { width, height } = canvas;
  const data = context.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3] ?? 0;
      if (alpha > 8) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) return null;
  const padding = 12;
  const left = Math.max(0, minX - padding);
  const top = Math.max(0, minY - padding);
  const right = Math.min(width, maxX + padding);
  const bottom = Math.min(height, maxY + padding);
  const trimmed = document.createElement('canvas');
  trimmed.width = Math.max(1, right - left);
  trimmed.height = Math.max(1, bottom - top);
  const target = trimmed.getContext('2d');
  if (!target) return null;
  target.drawImage(canvas, left, top, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
  return trimmed.toDataURL('image/png');
}

export function SignTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('sign');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const [mode, setMode] = useState<SignatureMode>('draw');
  const [typedName, setTypedName] = useState('');
  const [hasInk, setHasInk] = useState(false);
  const [signatureError, setSignatureError] = useState<string | null>(null);
  const [pages, setPages] = useState<SignaturePages>('last');
  const [placement, setPlacement] = useState<SignaturePlacement>('bottom-right');
  const [widthRatio, setWidthRatio] = useState(28);
  const [margin, setMargin] = useState(36);

  const errorMessage = error ?? single.fileError ?? signatureError;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    if (mode === 'type') {
      context.clearRect(0, 0, canvas.width, canvas.height);
      const name = typedName.trim();
      if (!name) {
        setHasInk(false);
        return;
      }
      let fontSize = 92;
      context.font = `italic ${fontSize}px Georgia, "Times New Roman", serif`;
      const maxWidth = canvas.width - 40;
      while (context.measureText(name).width > maxWidth && fontSize > 30) {
        fontSize -= 4;
        context.font = `italic ${fontSize}px Georgia, "Times New Roman", serif`;
      }
      context.fillStyle = '#151814';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(name, canvas.width / 2, canvas.height / 2);
      setHasInk(true);
    }
  }, [mode, typedName]);

  function addFiles(files: File[]) {
    reset();
    setSignatureError(null);
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
    setSignatureError(null);
  }

  function pointerPoint(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function startDraw(event: PointerEvent<HTMLCanvasElement>) {
    if (mode !== 'draw' || busy) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    canvas.setPointerCapture(event.pointerId);
    drawing.current = true;
    const point = pointerPoint(event);
    lastPoint.current = point;
    context.strokeStyle = '#151814';
    context.lineWidth = 3.2;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineTo(point.x + 0.1, point.y + 0.1);
    context.stroke();
    setHasInk(true);
    setSignatureError(null);
  }

  function moveDraw(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || mode !== 'draw') return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const point = pointerPoint(event);
    const previous = lastPoint.current ?? point;
    context.beginPath();
    context.moveTo(previous.x, previous.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    lastPoint.current = point;
  }

  function endDraw(event: PointerEvent<HTMLCanvasElement>) {
    drawing.current = false;
    lastPoint.current = null;
    try {
      canvasRef.current?.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    setSignatureError(null);
    if (mode === 'type') setTypedName('');
  }

  function changeMode(next: SignatureMode) {
    setMode(next);
    clearSignature();
  }

  async function sign() {
    if (!single.file || !hasInk) {
      setSignatureError('Draw or type a signature first.');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = trimCanvas(canvas);
    if (!dataUrl) {
      setSignatureError('The signature looks empty. Draw or type it again.');
      return;
    }

    const file = single.file;
    single.setFileError(null);
    setSignatureError(null);

    await run('sign', async () => {
      const bytes = await signPdf(file, {
        imageDataUrl: dataUrl,
        pages,
        placement,
        widthRatio: widthRatio / 100,
        margin,
      });
      return {
        name: `${safeBaseName(file.name)}-signed.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${formatBytes(bytes.byteLength)} · visual signature`,
        note: 'This is a visual signature, not a cryptographic or legally certified e-signature. It is embedded as an image and does not prove who signed.',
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
          hint="Draw a signature and place it on a copy. Nothing leaves this tab."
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

          <Field label="Signature style">
            <SegmentedControl label="Signature style">
              <RadioPill
                name="signature-mode"
                value="draw"
                checked={mode === 'draw'}
                onChange={() => changeMode('draw')}
              >
                <PenLine className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                Draw
              </RadioPill>
              <RadioPill
                name="signature-mode"
                value="type"
                checked={mode === 'type'}
                onChange={() => changeMode('type')}
              >
                <Signature className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                Type
              </RadioPill>
            </SegmentedControl>
          </Field>

          {mode === 'type' ? (
            <Field label="Type your name" htmlFor="signature-name">
              <Input
                id="signature-name"
                value={typedName}
                onChange={(event) => {
                  setTypedName(event.target.value);
                  setSignatureError(null);
                }}
                placeholder="Your name"
                maxLength={60}
                autoComplete="name"
                disabled={busy}
              />
            </Field>
          ) : null}

          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-ink">
                {mode === 'draw' ? 'Draw inside the box' : 'Signature preview'}
              </p>
              <button
                type="button"
                onClick={clearSignature}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-40"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={640}
              height={220}
              onPointerDown={startDraw}
              onPointerMove={moveDraw}
              onPointerUp={endDraw}
              onPointerCancel={endDraw}
              onPointerLeave={endDraw}
              role="img"
              aria-label="Signature pad"
              className="mt-2 aspect-[640/220] w-full touch-none rounded-xl border border-dashed border-line bg-white shadow-inset"
              style={{ touchAction: 'none' }}
            />
            <p className="mt-1.5 text-[11px] text-ink-muted">
              {mode === 'draw'
                ? 'Use a finger, stylus, or mouse. Transparent background, so only the ink is placed on the page.'
                : 'A typed signature is rendered as an image. It is not a verified digital identity.'}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Place on" htmlFor="signature-pages">
              <Select
                id="signature-pages"
                value={pages}
                onChange={(event) => setPages(event.target.value as SignaturePages)}
                disabled={busy}
              >
                <option value="last">Last page</option>
                <option value="first">First page</option>
                <option value="all">Every page</option>
              </Select>
            </Field>
            <Field label="Corner" htmlFor="signature-placement">
              <Select
                id="signature-placement"
                value={placement}
                onChange={(event) => setPlacement(event.target.value as SignaturePlacement)}
                disabled={busy}
              >
                <option value="bottom-right">Bottom right</option>
                <option value="bottom-center">Bottom center</option>
                <option value="bottom-left">Bottom left</option>
                <option value="top-right">Top right</option>
                <option value="top-center">Top center</option>
                <option value="top-left">Top left</option>
              </Select>
            </Field>
            <Field label="Signature width" htmlFor="signature-width" hint={`${widthRatio}% of the page width`}>
              <input
                id="signature-width"
                type="range"
                min={10}
                max={55}
                step={1}
                value={widthRatio}
                onChange={(event) => setWidthRatio(Number(event.target.value))}
                disabled={busy}
                className="w-full accent-mint-600"
              />
            </Field>
            <Field label="Distance from edge" htmlFor="signature-margin" hint={`${margin} pt`}>
              <input
                id="signature-margin"
                type="range"
                min={12}
                max={100}
                step={2}
                value={margin}
                onChange={(event) => setMargin(Number(event.target.value))}
                disabled={busy}
                className="w-full accent-mint-600"
              />
            </Field>
          </div>

          <Alert tone="info">
            This is a visual signature, not a certificate-backed e-signature. It is fine for everyday
            documents; do not use it where a legal identity check is required.
          </Alert>
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading the PDF…
        </p>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="sign" /> : null}

      <RunBar
        label="Sign PDF"
        onRun={sign}
        disabled={!single.file || !hasInk || single.loadingFile}
        busy={busy}
        icon={<Signature className="h-4 w-4" aria-hidden="true" />}
        note="The signature is added to a new copy. Your original file is untouched."
      />
    </Card>
  );
}
