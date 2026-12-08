'use client';

import { useEffect, useRef, useState } from 'react';
import { Eraser, PenLine, Trash2, Upload } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Button, Card, Checkbox, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { FileSummary } from './FileSummary';
import { PdfPagePreview, type PagePreviewInfo } from './PdfPagePreview';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { signPdf, type SignaturePlacement } from '@/lib/pdf/sign';

type Placement = Omit<SignaturePlacement, 'page'>;

const PAD_WIDTH = 640;
const PAD_HEIGHT = 220;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

async function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The signature could not be saved. Try drawing it again.');
  return new Uint8Array(await blob.arrayBuffer());
}

function imageAspect(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image.naturalWidth / Math.max(1, image.naturalHeight));
    image.onerror = () => reject(new Error('That image could not be read. Choose a PNG signature.'));
    image.src = url;
  });
}

export function SignTool() {
  const single = useSinglePdf();
  const runner = useTaskRunner('sign');
  const file = single.file;

  const [signature, setSignature] = useState<Uint8Array | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [signatureAspect, setSignatureAspect] = useState(PAD_WIDTH / PAD_HEIGHT);
  const [signatureError, setSignatureError] = useState<string | null>(null);
  const [source, setSource] = useState<'draw' | 'upload'>('draw');
  const [hasInk, setHasInk] = useState(false);

  const [page, setPage] = useState(1);
  const [placements, setPlacements] = useState<Record<number, Placement>>({});
  const [widthPct, setWidthPct] = useState(0.28);
  const [applyAll, setApplyAll] = useState(false);

  const padRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const drawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    xPct: number;
    yPct: number;
    page: number;
  } | null>(null);

  useEffect(() => {
    if (!signatureUrl) return;
    return () => URL.revokeObjectURL(signatureUrl);
  }, [signatureUrl]);

  useEffect(() => {
    setPage(1);
    setPlacements({});
  }, [file]);

  function resetAll() {
    runner.reset();
    single.clear();
    setSignature(null);
    setSignatureUrl(null);
    setHasInk(false);
    setSignatureError(null);
    setPlacements({});
    setPage(1);
    setApplyAll(false);
    const canvas = padRef.current;
    if (canvas) {
      const context = canvas.getContext('2d');
      context?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function adoptPng(bytes: Uint8Array, aspect: number) {
    const blob = new Blob([new Uint8Array(bytes)], { type: 'image/png' });
    setSignature(bytes);
    setSignatureUrl(URL.createObjectURL(blob));
    setSignatureAspect(aspect);
    setSignatureError(null);
  }

  async function savePad() {
    const canvas = padRef.current;
    if (!canvas || !hasInk) {
      setSignatureError('Draw your signature first, or upload a PNG.');
      return;
    }
    try {
      adoptPng(await canvasPng(canvas), PAD_WIDTH / PAD_HEIGHT);
      setPlacements((current) => (current[page] ? current : { ...current, [page]: { xPct: 0.67, yPct: 0.78, widthPct } }));
    } catch (caught) {
      setSignatureError(caught instanceof Error ? caught.message : 'The signature could not be saved.');
    }
  }

  async function uploadSignature(files: File[]) {
    const chosen = files[0];
    if (!chosen) return;
    if (!/\.png$/i.test(chosen.name) && chosen.type !== 'image/png') {
      setSignatureError('Choose a PNG image. Other formats are not supported for signatures.');
      return;
    }
    if (chosen.size > 5 * 1024 * 1024) {
      setSignatureError('Choose a signature image smaller than 5 MB.');
      return;
    }
    try {
      const bytes = new Uint8Array(await chosen.arrayBuffer());
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
      const aspect = await imageAspect(url);
      URL.revokeObjectURL(url);
      adoptPng(bytes, aspect);
      setPlacements((current) => (current[page] ? current : { ...current, [page]: { xPct: 0.67, yPct: 0.78, widthPct } }));
    } catch (caught) {
      setSignatureError(caught instanceof Error ? caught.message : 'That image could not be read.');
    }
  }

  function padPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function padDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.preventDefault();
    const canvas = event.currentTarget;
    const context = canvas.getContext('2d');
    if (!context) return;
    canvas.setPointerCapture(event.pointerId);
    drawing.current = true;
    lastPoint.current = padPoint(event);
    context.strokeStyle = '#111827';
    context.lineWidth = 3.5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
  }

  function padMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const point = padPoint(event);
    const previous = lastPoint.current;
    const context = event.currentTarget.getContext('2d');
    if (!context || !previous) return;
    context.beginPath();
    context.moveTo(previous.x, previous.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    lastPoint.current = point;
    if (!hasInk) setHasInk(true);
  }

  function padUp() {
    drawing.current = false;
    lastPoint.current = null;
  }

  function clearPad() {
    const canvas = padRef.current;
    const context = canvas?.getContext('2d');
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  }

  function placeAt(event: React.PointerEvent<HTMLDivElement>, info: PagePreviewInfo) {
    if (!signature) return;
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const heightPct = (widthPct * info.pageWidth) / Math.max(0.1, signatureAspect) / info.pageHeight;
    setPlacements((current) => ({
      ...current,
      [page]: {
        xPct: clamp(x - widthPct / 2, 0, 1 - widthPct),
        yPct: clamp(y - heightPct / 2, 0, Math.max(0, 1 - heightPct)),
        widthPct,
      },
    }));
  }

  function startDrag(event: React.PointerEvent<HTMLImageElement>) {
    const placement = placements[page];
    if (!placement) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      xPct: placement.xPct,
      yPct: placement.yPct,
      page,
    };
  }

  function moveDrag(event: React.PointerEvent<HTMLImageElement>) {
    const state = drag.current;
    const overlay = overlayRef.current;
    if (!state || !overlay || state.pointerId !== event.pointerId) return;
    const rect = overlay.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nextX = clamp(state.xPct + (event.clientX - state.startX) / rect.width, 0, 1 - widthPct);
    const aspect = overlay.getBoundingClientRect();
    const heightPct = (widthPct * aspect.width) / Math.max(0.1, signatureAspect) / Math.max(1, aspect.height);
    const nextY = clamp(state.yPct + (event.clientY - state.startY) / rect.height, 0, Math.max(0, 1 - heightPct));
    setPlacements((current) => {
      const existing = current[state.page];
      if (!existing) return current;
      return { ...current, [state.page]: { ...existing, xPct: nextX, yPct: nextY } };
    });
  }

  function endDrag() {
    drag.current = null;
  }

  function placeAllNow() {
    const anchor = placements[page] ?? Object.values(placements)[0];
    if (!anchor) {
      setSignatureError('Place the signature on a page first, then apply it to every page.');
      return;
    }
    setSignatureError(null);
    setPlacements((current) =>
      Object.fromEntries(Object.entries(current).map(([key, value]) => [key, { ...value, ...anchor }])),
    );
    setApplyAll(true);
  }

  async function run() {
    if (!file || !signature) return;
    const anchor = placements[page] ?? Object.values(placements)[0];
    const active = applyAll && anchor
      ? Array.from({ length: file.pages }, (_, index) => ({ page: index + 1, ...anchor }))
      : Object.entries(placements).map(([pageNumber, placement]) => ({
          page: Number(pageNumber),
          ...placement,
        }));

    if (active.length === 0) {
      setSignatureError('Click the page to place your signature first.');
      return;
    }
    setSignatureError(null);

    await runner.run('sign', async () => {
      const bytes = await signPdf(
        { name: file.name, data: file.data },
        { signaturePng: signature, placements: active },
      );
      return {
        name: `${safeBaseName(file.name)}-signed.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${active.length} ${active.length === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: 'This is a visible signature image, not a certificate-based digital signature.',
      };
    });
  }

  const placement = placements[page];

  return (
    <Card className="p-4 sm:p-6">
      {!file ? (
        <Dropzone
          onFiles={(files) => {
            runner.reset();
            void single.addFiles(files);
          }}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Draw a signature, place it, and download. The PDF stays in this tab."
          disabled={runner.busy}
        />
      ) : (
        <FileSummary
          name={file.name}
          size={file.size}
          meta={`${file.pages} ${file.pages === 1 ? 'page' : 'pages'}`}
          onRemove={resetAll}
          disabled={runner.busy}
        />
      )}

      {single.fileError ? (
        <Alert tone="error" className="mt-4">
          {single.fileError}
        </Alert>
      ) : null}

      {file ? (
        <div className="mt-5 space-y-5">
          {!signature ? (
            <div>
              <SegmentedControl label="Signature source">
                <RadioPill name="signature-source" value="draw" checked={source === 'draw'} onChange={() => setSource('draw')}>
                  Draw
                </RadioPill>
                <RadioPill name="signature-source" value="upload" checked={source === 'upload'} onChange={() => setSource('upload')}>
                  Upload PNG
                </RadioPill>
              </SegmentedControl>

              {source === 'draw' ? (
                <div className="mt-3 rounded-xl border border-line bg-cream p-2 sm:p-3">
                  <canvas
                    ref={padRef}
                    width={PAD_WIDTH}
                    height={PAD_HEIGHT}
                    className="block h-auto w-full touch-none rounded-lg bg-white"
                    onPointerDown={padDown}
                    onPointerMove={padMove}
                    onPointerUp={padUp}
                    onPointerCancel={padUp}
                    aria-label="Draw your signature"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-ink-muted">Draw with a finger, mouse, or stylus.</p>
                    <div className="flex gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={clearPad} disabled={!hasInk}>
                        <Eraser className="h-4 w-4" aria-hidden="true" />
                        Clear
                      </Button>
                      <Button type="button" size="sm" variant="secondary" onClick={savePad} disabled={!hasInk}>
                        <PenLine className="h-4 w-4" aria-hidden="true" />
                        Use signature
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3">
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-cream px-4 py-8 text-center hover:border-mint-500">
                    <Upload className="h-6 w-6 text-mint-700" aria-hidden="true" />
                    <span className="text-sm font-medium text-ink">Choose a PNG signature</span>
                    <span className="text-xs text-ink-muted">Transparent PNG works best. Maximum 5 MB.</span>
                    <Input
                      type="file"
                      accept="image/png,.png"
                      className="sr-only"
                      onChange={(event) => {
                        void uploadSignature(Array.from(event.target.files ?? []));
                        event.target.value = '';
                      }}
                    />
                  </label>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-cream px-3.5 py-3">
                <div className="flex items-center gap-3">
                  {signatureUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={signatureUrl} alt="Your signature" className="h-10 w-auto max-w-[180px] object-contain" />
                  ) : null}
                  <div>
                    <p className="text-sm font-medium text-ink">Signature ready</p>
                    <p className="text-xs text-ink-muted">Click or drag on the page to place it.</p>
                  </div>
                </div>
                <Button type="button" size="sm" variant="ghost" onClick={() => { setSignature(null); setSignatureUrl(null); setPlacements({}); }}>
                  Replace
                </Button>
              </div>

              <PdfPagePreview
                data={file.data}
                page={page}
                pageCount={file.pages}
                onPageChange={setPage}
                label="Click to place, drag to move"
              >
                {(info) => (
                  <div
                    ref={overlayRef}
                    className="absolute inset-0 touch-none"
                    onPointerDown={(event) => placeAt(event, info)}
                  >
                    {placement && signatureUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={signatureUrl}
                        alt="Signature placement"
                        draggable={false}
                        className="absolute cursor-move select-none"
                        style={{
                          left: `${placement.xPct * 100}%`,
                          top: `${placement.yPct * 100}%`,
                          width: `${placement.widthPct * 100}%`,
                        }}
                        onPointerDown={startDrag}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                      />
                    ) : null}
                  </div>
                )}
              </PdfPagePreview>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Signature size" hint={`${Math.round(widthPct * 100)}% of page width`}>
                  <input
                    type="range"
                    min={8}
                    max={55}
                    value={Math.round(widthPct * 100)}
                    onChange={(event) => {
                      const next = clamp(Number(event.target.value) / 100, 0.08, 0.55);
                      setWidthPct(next);
                      setPlacements((current) =>
                        Object.fromEntries(
                          Object.entries(current).map(([key, existing]) => [
                            key,
                            {
                              ...existing,
                              widthPct: next,
                              xPct: Math.min(existing.xPct, 1 - next),
                            },
                          ]),
                        ),
                      );
                    }}
                    className="h-2 w-full accent-mint-700"
                    aria-label="Signature width"
                  />
                </Field>
                <div className="flex flex-col justify-end gap-2">
                  <Checkbox
                    checked={applyAll}
                    onChange={(event) => setApplyAll(event.target.checked)}
                    label="Sign every page"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={placeAllNow}>
                      Apply to all pages
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!placement}
                      onClick={() =>
                        setPlacements((current) => {
                          const next = { ...current };
                          delete next[page];
                          return next;
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Remove from this page
                    </Button>
                  </div>
                </div>
              </div>

              <p className="text-xs text-ink-muted">
                Placed on {Object.keys(placements).length} {Object.keys(placements).length === 1 ? 'page' : 'pages'}
                {applyAll ? ', applied to every page' : ''}. Signatures are flattened images.
              </p>
            </div>
          )}

          {signatureError ? <Alert tone="error">{signatureError}</Alert> : null}
          {runner.error ? <Alert tone="error">{runner.error}</Alert> : null}
          {runner.result ? <ResultPanel result={runner.result} onReset={resetAll} tool="sign" /> : null}

          <RunBar
            label="Sign PDF"
            onRun={run}
            disabled={!signature || Object.keys(placements).length === 0}
            busy={runner.busy}
            note="Your signature and PDF never leave this tab."
          />
        </div>
      ) : null}
    </Card>
  );
}
