'use client';

import { useEffect, useRef, useState } from 'react';
import { Eraser, Hand, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  RadioPill,
  SegmentedControl,
  Select,
} from '@/components/ui';
import { FileSummary } from './FileSummary';
import { PdfPagePreview } from './PdfPagePreview';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { friendlyError } from '@/lib/pdf/errors';
import { redactPdf, type RedactionBox } from '@/lib/pdf/redact';
import { verifyRedaction, type RedactionVerification } from '@/lib/pdf/redact-verify';

type Draft = { x0: number; y0: number; x1: number; y1: number };
type InteractionMode = 'scroll' | 'draw';

const MIN_SIZE = 0.008;
const QUICK_DPI = [110, 150, 200, 250];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeDraft(draft: Draft): RedactionBox | null {
  const x = clamp(Math.min(draft.x0, draft.x1), 0, 1);
  const y = clamp(Math.min(draft.y0, draft.y1), 0, 1);
  const width = clamp(Math.abs(draft.x1 - draft.x0), 0, 1 - x);
  const height = clamp(Math.abs(draft.y1 - draft.y0), 0, 1 - y);
  if (width < MIN_SIZE || height < MIN_SIZE) return null;
  return { page: 1, xPct: x, yPct: y, widthPct: width, heightPct: height };
}

export function RedactTool() {
  const single = useSinglePdf();
  const runner = useTaskRunner('redact');
  const file = single.file;

  const [boxes, setBoxes] = useState<RedactionBox[]>([]);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('draw');
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dpi, setDpi] = useState(150);
  const [verifyPhrases, setVerifyPhrases] = useState('');
  const [verifyReport, setVerifyReport] = useState<RedactionVerification | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; pointerId: number } | null>(null);

  useEffect(() => {
    setBoxes([]);
    setPage(1);
    setDraft(null);
    setVerifyPhrases('');
    setVerifyReport(null);
    setVerifyError(null);
    setVerifying(false);
  }, [file]);

  function resetAll() {
    runner.reset();
    single.clear();
    setBoxes([]);
    setPage(1);
    setDraft(null);
    setVerifyPhrases('');
    setVerifyReport(null);
    setVerifyError(null);
    setVerifying(false);
    start.current = null;
  }

  function chooseInteractionMode(next: InteractionMode) {
    setInteractionMode(next);
    if (next === 'scroll') {
      // Let the page scroll instead of drawing; abandon any in-progress box.
      start.current = null;
      setDraft(null);
    }
  }

  function point(event: React.PointerEvent<HTMLDivElement>): { x: number; y: number } | null {
    const overlay = overlayRef.current;
    if (!overlay) return null;
    const rect = overlay.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
    };
  }

  function pointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (interactionMode !== 'draw') return;
    if (event.target !== event.currentTarget) return;
    const pointNow = point(event);
    if (!pointNow) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { ...pointNow, pointerId: event.pointerId };
    setDraft({ x0: pointNow.x, y0: pointNow.y, x1: pointNow.x, y1: pointNow.y });
  }

  function pointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (interactionMode !== 'draw') return;
    if (!start.current || start.current.pointerId !== event.pointerId) return;
    const pointNow = point(event);
    if (!pointNow) return;
    setDraft({ x0: start.current.x, y0: start.current.y, x1: pointNow.x, y1: pointNow.y });
  }

  function pointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (interactionMode !== 'draw') return;
    if (!start.current || start.current.pointerId !== event.pointerId) return;
    const pointNow = point(event);
    if (pointNow) {
      const box = normalizeDraft({
        x0: start.current.x,
        y0: start.current.y,
        x1: pointNow.x,
        y1: pointNow.y,
      });
      if (box) setBoxes((current) => [...current, { ...box, page }]);
    }
    start.current = null;
    setDraft(null);
  }

  function pointerCancel() {
    start.current = null;
    setDraft(null);
  }

  function previewBoxes() {
    return boxes
      .filter((box) => box.page === page)
      .map((box) => ({
        ...box,
        left: `${box.xPct * 100}%`,
        top: `${box.yPct * 100}%`,
        width: `${box.widthPct * 100}%`,
        height: `${box.heightPct * 100}%`,
      }));
  }

  const draftBox = draft ? normalizeDraft(draft) : null;
  const pageBoxes = boxes.filter((box) => box.page === page);

  async function run() {
    if (!file) return;
    if (boxes.length === 0) return;
    setVerifyReport(null);
    setVerifyError(null);
    await runner.run('redact', async () => {
      const bytes = await redactPdf(
        { name: file.name, data: file.data },
        boxes,
        { dpi },
        (done, total) => runner.setProgress({ done, total, label: `Redacting page ${done} of ${total}…` }),
      );
      const pagesTouched = new Set(boxes.map((box) => box.page)).size;
      return {
        name: `${safeBaseName(file.name)}-redacted.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${boxes.length} ${boxes.length === 1 ? 'mark' : 'marks'} on ${pagesTouched} ${pagesTouched === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: 'Marked pages were rebuilt as images without the hidden content. Other pages keep their selectable text.',
      };
    });
  }

  async function runVerify() {
    const blob = runner.result?.blob;
    if (!blob || verifying) return;
    setVerifying(true);
    setVerifyError(null);
    setVerifyReport(null);
    try {
      const phrases = verifyPhrases
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      setVerifyReport(await verifyRedaction(bytes, phrases));
    } catch (caught) {
      setVerifyError(friendlyError(caught));
    } finally {
      setVerifying(false);
    }
  }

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
          title="Drop a PDF to redact"
          hint="Draw over anything private. PDFNest removes the content, not just the pixels."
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
          <Alert tone="warning">
            <strong className="font-medium">Redaction is permanent.</strong> Pages with a mark are
            flattened to an image without the covered content. The text under a box cannot be copied
            or recovered. Pages without marks keep their text layer.
          </Alert>

          <SegmentedControl label="Page interaction">
            <RadioPill
              name="redact-interaction-mode"
              value="scroll"
              checked={interactionMode === 'scroll'}
              onChange={() => chooseInteractionMode('scroll')}
            >
              <Hand className="mr-1 inline h-4 w-4" aria-hidden="true" />
              Scroll page
            </RadioPill>
            <RadioPill
              name="redact-interaction-mode"
              value="draw"
              checked={interactionMode === 'draw'}
              onChange={() => chooseInteractionMode('draw')}
            >
              <Pencil className="mr-1 inline h-4 w-4" aria-hidden="true" />
              Draw
            </RadioPill>
          </SegmentedControl>

          <PdfPagePreview
            data={file.data}
            page={page}
            pageCount={file.pages}
            onPageChange={setPage}
            interactive={interactionMode === 'draw'}
            label={
              interactionMode === 'scroll'
                ? 'Scroll the page — switch to Draw to mark it. Use + to zoom in.'
                : 'Drag across anything private'
            }
          >
            {() => (
              <div
                ref={overlayRef}
                className={
                  interactionMode === 'draw'
                    ? 'absolute inset-0 cursor-crosshair touch-none'
                    : 'pointer-events-none absolute inset-0 touch-auto'
                }
                onPointerDown={pointerDown}
                onPointerMove={pointerMove}
                onPointerUp={pointerUp}
                onPointerCancel={pointerCancel}
              >
                {previewBoxes().map((box, index) => (
                  <div
                    key={`${box.page}-${index}-${box.left}-${box.top}`}
                    className="pointer-events-none absolute border-2 border-rose-600 bg-rose-600/70"
                    style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
                  />
                ))}
                {draftBox ? (
                  <div
                    className="pointer-events-none absolute border-2 border-dashed border-rose-600 bg-rose-500/30"
                    style={{
                      left: `${draftBox.xPct * 100}%`,
                      top: `${draftBox.yPct * 100}%`,
                      width: `${draftBox.widthPct * 100}%`,
                      height: `${draftBox.heightPct * 100}%`,
                    }}
                  />
                ) : null}
              </div>
            )}
          </PdfPagePreview>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium text-ink">
              <ShieldCheck className="h-4 w-4 text-mint-700" aria-hidden="true" />
              {pageBoxes.length} {pageBoxes.length === 1 ? 'box' : 'boxes'} on this page
              <Badge tone="neutral">{boxes.length} total</Badge>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setBoxes((current) => current.filter((box) => box.page !== page))}
                disabled={pageBoxes.length === 0}
              >
                <Eraser className="h-4 w-4" aria-hidden="true" />
                Clear page
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setBoxes([])}
                disabled={boxes.length === 0}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Clear all
              </Button>
            </div>
          </div>

          {boxes.length > 0 ? (
            <ul className="max-h-44 space-y-2 overflow-auto rounded-xl border border-line bg-cream p-2">
              {boxes.map((box, index) => (
                <li
                  key={`${box.page}-${index}-${box.xPct}-${box.yPct}`}
                  className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm"
                >
                  <span className="min-w-0 text-ink-muted">
                    Page {box.page} · {Math.round(box.widthPct * 100)}% × {Math.round(box.heightPct * 100)}%
                  </span>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setPage(box.page);
                        setBoxes((current) => current.filter((_, indexInList) => indexInList !== index));
                      }}
                      aria-label={`Remove mark on page ${box.page}`}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          <Field label="Rebuild quality" hint="Higher quality makes marked pages sharper but larger. 150 DPI is a good balance for documents.">
            <Select
              value={dpi}
              onChange={(event) => setDpi(Number(event.target.value))}
              disabled={runner.busy}
            >
              {QUICK_DPI.map((value) => (
                <option key={value} value={value}>
                  {value} DPI{value === 150 ? ' (recommended)' : ''}
                </option>
              ))}
            </Select>
          </Field>

          {runner.error ? <Alert tone="error">{runner.error}</Alert> : null}
          {runner.result ? <ResultPanel result={runner.result} onReset={resetAll} tool="redact" /> : null}

          {runner.result?.blob ? (
            <section
              aria-labelledby="verify-output-heading"
              className="space-y-3 rounded-xl border border-line bg-cream p-4"
            >
              <h2
                id="verify-output-heading"
                className="flex items-center gap-2 text-base font-semibold text-ink"
              >
                <ShieldCheck className="h-5 w-5 text-mint-700" aria-hidden="true" />
                Verify this output
              </h2>
              <p className="text-sm leading-relaxed text-ink-muted">
                This checks the output&rsquo;s text layer for the phrases below, plus its metadata
                and attachment list. It does not prove scanned or image text is gone — words that
                exist only as pictures are not checked.
              </p>
              <Field
                label="Phrases that must be gone (one per line)"
                htmlFor="redact-verify-phrases"
                hint="Leave blank to check only attachments, metadata, and JavaScript. Add the words that were under your marks to search the text layer for them."
              >
                <textarea
                  id="redact-verify-phrases"
                  value={verifyPhrases}
                  onChange={(event) => setVerifyPhrases(event.target.value)}
                  rows={3}
                  placeholder="Type a phrase that must be gone…"
                  disabled={verifying}
                  className="w-full resize-y rounded-xl border border-line bg-white px-3.5 py-3 text-[15px] text-ink shadow-inset placeholder:text-ink-muted/60 focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 disabled:bg-cream disabled:text-ink-muted"
                />
              </Field>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  void runVerify();
                }}
                loading={verifying}
                disabled={verifying}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Verify this output
              </Button>

              {verifyError ? <Alert tone="error">{verifyError}</Alert> : null}

              {verifyReport ? (
                <div aria-live="polite" className="space-y-2">
                  {verifyReport.phraseResults.length === 0 ? (
                    <Alert tone="info">
                      No phrases entered, so the text layer was not searched for specific words.
                    </Alert>
                  ) : (
                    verifyReport.phraseResults.map((phraseResult, index) =>
                      phraseResult.foundPages.length === 0 ? (
                        <Alert key={`${index}-${phraseResult.phrase}`} tone="success">
                          &ldquo;{phraseResult.phrase}&rdquo; was not found in the text layer.
                        </Alert>
                      ) : (
                        <Alert key={`${index}-${phraseResult.phrase}`} tone="warning">
                          &ldquo;{phraseResult.phrase}&rdquo; is still in the text layer on{' '}
                          {phraseResult.foundPages.length === 1 ? 'page' : 'pages'}{' '}
                          {phraseResult.foundPages.join(', ')}.
                        </Alert>
                      ),
                    )
                  )}
                  {verifyReport.hasAttachments ? (
                    <Alert tone="warning">
                      Embedded files are still present:{' '}
                      {verifyReport.attachmentNames.join(', ')}.
                    </Alert>
                  ) : (
                    <Alert tone="success">No embedded files found.</Alert>
                  )}
                  {verifyReport.hasMetadata ? (
                    <Alert tone="warning">
                      Document metadata is still present (Info dictionary or XMP). Titles, authors,
                      and dates can be visible to anyone with the file.
                    </Alert>
                  ) : (
                    <Alert tone="success">
                      No document metadata found in the Info dictionary or XMP metadata.
                    </Alert>
                  )}
                  {verifyReport.hasJavaScript ? (
                    <Alert tone="warning">
                      JavaScript or automatic actions (OpenAction/AA) are still present in the
                      catalog or name dictionary.
                    </Alert>
                  ) : (
                    <Alert tone="success">
                      No JavaScript, OpenAction, or AA entries found in the catalog or name
                      dictionary.
                    </Alert>
                  )}
                </div>
              ) : null}
            </section>
          ) : null}

          <RunBar
            label="Redact PDF"
            onRun={run}
            disabled={boxes.length === 0}
            busy={runner.busy}
            note="Marks are applied in this tab. The original PDF is never uploaded."
          />
        </div>
      ) : null}
    </Card>
  );
}
