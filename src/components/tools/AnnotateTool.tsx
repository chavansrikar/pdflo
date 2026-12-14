'use client';

import { useEffect, useRef, useState } from 'react';
import { Hand, Highlighter, MessageSquarePlus, Pencil, Square, Trash2, Undo2 } from 'lucide-react';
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
import { PdfPagePreview, type PagePreviewInfo } from './PdfPagePreview';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { annotatePdf, type Annotation } from '@/lib/pdf/annotate';
import { bytesToBlob } from '@/lib/pdf/download';

type Mode = 'note' | 'highlight' | 'rect' | 'pen';
type InteractionMode = 'scroll' | 'draw';
type Draft = { x0: number; y0: number; x1: number; y1: number };

const COLORS = [
  { value: '#111827', label: 'Ink' },
  { value: '#dc2626', label: 'Red' },
  { value: '#1d4ed8', label: 'Blue' },
  { value: '#0f6e4c', label: 'Green' },
  { value: '#fde68a', label: 'Yellow' },
];

const MIN_BOX = 0.006;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function updateDraft(draft: Draft | null): Draft | null {
  if (!draft) return null;
  if (Math.abs(draft.x1 - draft.x0) < MIN_BOX || Math.abs(draft.y1 - draft.y0) < MIN_BOX) {
    return null;
  }
  return draft;
}

function describe(annotation: Annotation): string {
  switch (annotation.kind) {
    case 'text':
      return annotation.text.length > 42 ? `${annotation.text.slice(0, 42)}…` : annotation.text;
    case 'highlight':
      return 'Highlight';
    case 'rect':
      return 'Box';
    case 'freehand':
      return 'Pen stroke';
  }
}

export function AnnotateTool() {
  const single = useSinglePdf();
  const runner = useTaskRunner('annotate');
  const file = single.file;

  const [mode, setMode] = useState<Mode>('note');
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('draw');
  const [color, setColor] = useState('#111827');
  const [fontSize, setFontSize] = useState(12);
  const [page, setPage] = useState(1);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pendingNote, setPendingNote] = useState<{ page: number; xPct: number; yPct: number } | null>(null);
  const [noteText, setNoteText] = useState('');
  const [penPoints, setPenPoints] = useState<{ xPct: number; yPct: number }[]>([]);
  const penRef = useRef<{ xPct: number; yPct: number }[]>([]);
  const drawing = useRef<{
    pointerId: number;
    kind: 'box' | 'pen';
    x: number;
    y: number;
  } | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAnnotations([]);
    setPage(1);
    setDraft(null);
    setPendingNote(null);
    setNoteText('');
    setPenPoints([]);
    penRef.current = [];
    drawing.current = null;
  }, [file]);

  function resetAll() {
    runner.reset();
    single.clear();
    setAnnotations([]);
    setPage(1);
    setDraft(null);
    setPendingNote(null);
    setNoteText('');
    setPenPoints([]);
    penRef.current = [];
    drawing.current = null;
  }

  function chooseMode(next: Mode) {
    setMode(next);
    setPendingNote(null);
    setPenPoints([]);
    penRef.current = [];
    if (next === 'highlight') setColor('#fde68a');
    else if (next === 'rect') setColor('#dc2626');
    else if (next === 'pen') setColor('#111827');
  }

  function chooseInteractionMode(next: InteractionMode) {
    setInteractionMode(next);
    if (next === 'scroll') {
      // Let the page scroll instead of drawing; abandon any in-progress mark.
      drawing.current = null;
      penRef.current = [];
      setPenPoints([]);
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
    if (mode === 'note') return;
    const pointNow = point(event);
    if (!pointNow) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    if (mode === 'pen') {
      drawing.current = { pointerId: event.pointerId, kind: 'pen', x: pointNow.x, y: pointNow.y };
      const pct = { xPct: pointNow.x, yPct: pointNow.y };
      penRef.current = [pct];
      setPenPoints([pct]);
      return;
    }

    drawing.current = { pointerId: event.pointerId, kind: 'box', x: pointNow.x, y: pointNow.y };
    setDraft({ x0: pointNow.x, y0: pointNow.y, x1: pointNow.x, y1: pointNow.y });
  }

  function pointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (interactionMode !== 'draw') return;
    const state = drawing.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const pointNow = point(event);
    if (!pointNow) return;

    if (state.kind === 'pen') {
      const last = penRef.current[penRef.current.length - 1];
      if (last && Math.abs(last.xPct - pointNow.x) < 0.001 && Math.abs(last.yPct - pointNow.y) < 0.001) {
        return;
      }
      const next = [...penRef.current, { xPct: pointNow.x, yPct: pointNow.y }].slice(0, 5_000);
      penRef.current = next;
      setPenPoints(next);
      return;
    }

    setDraft({ x0: state.x, y0: state.y, x1: pointNow.x, y1: pointNow.y });
  }

  function pointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (interactionMode !== 'draw') return;
    const state = drawing.current;
    if (!state || state.pointerId !== event.pointerId) return;
    drawing.current = null;

    if (state.kind === 'pen') {
      const points = penRef.current;
      penRef.current = [];
      setPenPoints([]);
      if (points.length >= 2) {
        setAnnotations((current) => [
          ...current,
          { kind: 'freehand', page, points, color, width: 2 },
        ]);
      }
      return;
    }

    const pointNow = point(event);
    const box = pointNow
      ? updateDraft({ x0: state.x, y0: state.y, x1: pointNow.x, y1: pointNow.y })
      : null;
    setDraft(null);
    if (!box) return;
    const x = clamp(Math.min(box.x0, box.x1), 0, 1);
    const y = clamp(Math.min(box.y0, box.y1), 0, 1);
    const width = clamp(Math.abs(box.x1 - box.x0), 0, 1 - x);
    const height = clamp(Math.abs(box.y1 - box.y0), 0, 1 - y);
    if (width < MIN_BOX || height < MIN_BOX) return;

    setAnnotations((current) => [
      ...current,
      mode === 'highlight'
        ? { kind: 'highlight', page, xPct: x, yPct: y, widthPct: width, heightPct: height, color }
        : { kind: 'rect', page, xPct: x, yPct: y, widthPct: width, heightPct: height, color },
    ]);
  }

  function pointerCancel() {
    drawing.current = null;
    penRef.current = [];
    setPenPoints([]);
    setDraft(null);
  }

  function placeNote(event: React.MouseEvent<HTMLDivElement>) {
    if (interactionMode !== 'draw') return;
    if (mode !== 'note' || event.target !== event.currentTarget) return;
    const overlay = overlayRef.current;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    setPendingNote({
      page,
      xPct: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      yPct: clamp((event.clientY - rect.top) / rect.height, 0, 1),
    });
    setNoteText('');
  }

  function addNote() {
    if (!pendingNote || !noteText.trim()) return;
    setAnnotations((current) => [
      ...current,
      {
        kind: 'text',
        page: pendingNote.page,
        xPct: pendingNote.xPct,
        yPct: pendingNote.yPct,
        text: noteText.trim(),
        fontSize,
        color,
      },
    ]);
    setPendingNote(null);
    setNoteText('');
  }

  const draftBox = updateDraft(draft);
  const pageAnnotations = annotations.filter((annotation) => annotation.page === page);
  const noteCount = annotations.filter((annotation) => annotation.kind === 'text').length;
  const markCount = annotations.length - noteCount;

  function boxStyle(annotation: Extract<Annotation, { kind: 'highlight' | 'rect' }>): React.CSSProperties {
    return {
      left: `${annotation.xPct * 100}%`,
      top: `${annotation.yPct * 100}%`,
      width: `${annotation.widthPct * 100}%`,
      height: `${annotation.heightPct * 100}%`,
    };
  }

  async function run() {
    if (!file || annotations.length === 0) return;
    await runner.run('annotate', async () => {
      const bytes = await annotatePdf({ name: file.name, data: file.data }, annotations);
      return {
        name: `${safeBaseName(file.name)}-annotated.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${annotations.length} ${annotations.length === 1 ? 'mark' : 'marks'} · ${formatBytes(bytes.byteLength)}`,
        note: 'Notes and marks are burned into the page so they appear in every PDF reader.',
      };
    });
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
          title="Drop a PDF to annotate"
          hint="Add notes, highlights, boxes, and pen marks. Nothing is uploaded."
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
          <SegmentedControl label="Annotation tool">
            <RadioPill name="annotation-mode" value="note" checked={mode === 'note'} onChange={() => chooseMode('note')}>
              <MessageSquarePlus className="mr-1 inline h-4 w-4" aria-hidden="true" />
              Note
            </RadioPill>
            <RadioPill name="annotation-mode" value="highlight" checked={mode === 'highlight'} onChange={() => chooseMode('highlight')}>
              <Highlighter className="mr-1 inline h-4 w-4" aria-hidden="true" />
              Highlight
            </RadioPill>
            <RadioPill name="annotation-mode" value="rect" checked={mode === 'rect'} onChange={() => chooseMode('rect')}>
              <Square className="mr-1 inline h-4 w-4" aria-hidden="true" />
              Box
            </RadioPill>
            <RadioPill name="annotation-mode" value="pen" checked={mode === 'pen'} onChange={() => chooseMode('pen')}>
              <Pencil className="mr-1 inline h-4 w-4" aria-hidden="true" />
              Pen
            </RadioPill>
          </SegmentedControl>

          <SegmentedControl label="Page interaction">
            <RadioPill
              name="annotate-interaction-mode"
              value="scroll"
              checked={interactionMode === 'scroll'}
              onChange={() => chooseInteractionMode('scroll')}
            >
              <Hand className="mr-1 inline h-4 w-4" aria-hidden="true" />
              Scroll page
            </RadioPill>
            <RadioPill
              name="annotate-interaction-mode"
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
                : mode === 'note'
                  ? 'Click the page where the note should go'
                  : mode === 'pen'
                    ? 'Draw with a finger, mouse, or stylus'
                    : 'Drag to draw'
            }
          >
            {(info: PagePreviewInfo) => (
              <div
                ref={overlayRef}
                className={
                  interactionMode === 'draw'
                    ? `absolute inset-0 touch-none ${mode === 'note' ? 'cursor-copy' : 'cursor-crosshair'}`
                    : 'pointer-events-none absolute inset-0 touch-auto'
                }
                onPointerDown={pointerDown}
                onPointerMove={pointerMove}
                onPointerUp={pointerUp}
                onPointerCancel={pointerCancel}
                onClick={placeNote}
              >
                {pageAnnotations.map((annotation, index) => {
                  if (annotation.kind === 'highlight' || annotation.kind === 'rect') {
                    return (
                      <div
                        key={`box-${index}`}
                        className="pointer-events-none absolute"
                        style={{
                          ...boxStyle(annotation),
                          background:
                            annotation.kind === 'highlight' ? `${annotation.color ?? '#fde68a'}59` : 'transparent',
                          border: annotation.kind === 'rect' ? `2px solid ${annotation.color ?? '#dc2626'}` : undefined,
                        }}
                      />
                    );
                  }
                  if (annotation.kind === 'freehand') {
                    return (
                      <svg
                        key={`pen-${index}`}
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <polyline
                          points={annotation.points.map((point) => `${point.xPct * 100},${point.yPct * 100}`).join(' ')}
                          fill="none"
                          stroke={annotation.color ?? '#111827'}
                          strokeWidth={annotation.width ?? 2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                    );
                  }
                  return (
                    <span
                      key={`note-${index}`}
                      className="pointer-events-none absolute grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-amber-400 text-[10px] font-bold text-ink shadow"
                      style={{ left: `${annotation.xPct * 100}%`, top: `${annotation.yPct * 100}%` }}
                      title={annotation.text}
                    >
                      N
                    </span>
                  );
                })}

                {pendingNote && pendingNote.page === page ? (
                  <span
                    className="pointer-events-none absolute grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-dashed border-amber-500 bg-white text-[10px] font-bold text-amber-600"
                    style={{ left: `${pendingNote.xPct * 100}%`, top: `${pendingNote.yPct * 100}%` }}
                  >
                    +
                  </span>
                ) : null}

                {draftBox ? (
                  <div
                    className="pointer-events-none absolute border-2 border-dashed"
                    style={{
                      left: `${Math.min(draftBox.x0, draftBox.x1) * 100}%`,
                      top: `${Math.min(draftBox.y0, draftBox.y1) * 100}%`,
                      width: `${Math.abs(draftBox.x1 - draftBox.x0) * 100}%`,
                      height: `${Math.abs(draftBox.y1 - draftBox.y0) * 100}%`,
                      borderColor: color,
                      background: mode === 'highlight' ? `${color}33` : 'transparent',
                    }}
                  />
                ) : null}

                {penPoints.length > 1 ? (
                  <svg
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <polyline
                      points={penPoints.map((point) => `${point.xPct * 100},${point.yPct * 100}`).join(' ')}
                      fill="none"
                      stroke={color}
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                ) : null}

                <span className="sr-only">
                  Page {info.width} by {info.height} pixels
                </span>
              </div>
            )}
          </PdfPagePreview>

          {pendingNote ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
              <Field label="Note text" hint="The note is drawn as text on the page.">
                <textarea
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  className="w-full resize-y rounded-xl border border-line bg-white px-3.5 py-3 text-[15px] text-ink shadow-inset focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20"
                  placeholder="Write the note…"
                  autoFocus
                />
              </Field>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={addNote} disabled={!noteText.trim()}>
                  Add note
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => { setPendingNote(null); setNoteText(''); }}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Colour">
              <div className="flex flex-wrap gap-2">
                {COLORS.map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    onClick={() => setColor(swatch.value)}
                    className={`h-9 w-9 rounded-full border-2 transition-transform ${color === swatch.value ? 'scale-110 border-ink' : 'border-white'}`}
                    style={{ backgroundColor: swatch.value }}
                    aria-label={swatch.label}
                    aria-pressed={color === swatch.value}
                  />
                ))}
              </div>
            </Field>
            <Field label="Note size" hint="Used by text notes. Marks keep their drawn position.">
              <Select value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))}>
                {[9, 10, 12, 14, 18, 24].map((size) => (
                  <option key={size} value={size}>
                    {size} pt
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium text-ink">
              <Badge tone="neutral">
                {noteCount} {noteCount === 1 ? 'note' : 'notes'} · {markCount} {markCount === 1 ? 'mark' : 'marks'}
              </Badge>
              <span className="text-xs text-ink-muted">{pageAnnotations.length} on this page</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAnnotations((current) => current.slice(0, -1))}
                disabled={annotations.length === 0}
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                Undo
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setAnnotations([])}
                disabled={annotations.length === 0}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Clear all
              </Button>
            </div>
          </div>

          {annotations.length > 0 ? (
            <ul className="max-h-44 space-y-2 overflow-auto rounded-xl border border-line bg-cream p-2">
              {annotations.map((annotation, index) => (
                <li key={`${annotation.kind}-${annotation.page}-${index}`} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm">
                  <span className="min-w-0 truncate text-ink-muted">
                    Page {annotation.page} · {annotation.kind === 'text' ? 'Note' : annotation.kind === 'freehand' ? 'Pen' : annotation.kind === 'highlight' ? 'Highlight' : 'Box'} · {describe(annotation)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setPage(annotation.page);
                      setAnnotations((current) => current.filter((_, itemIndex) => itemIndex !== index));
                    }}
                    aria-label="Remove annotation"
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}

          {runner.error ? <Alert tone="error">{runner.error}</Alert> : null}
          {runner.result ? <ResultPanel result={runner.result} onReset={resetAll} tool="annotate" /> : null}

          <RunBar
            label="Save annotated PDF"
            onRun={run}
            disabled={annotations.length === 0}
            busy={runner.busy}
            note="Marks are burned into the PDF in your browser."
          />
        </div>
      ) : null}
    </Card>
  );
}
