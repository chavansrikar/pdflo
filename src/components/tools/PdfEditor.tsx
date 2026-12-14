'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import '@/lib/pdf/promise-try-polyfill';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Info,
  Loader2,
  Pencil,
  ScanText,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Button, IconButton, Progress, RadioPill, SegmentedControl } from '@/components/ui';
import { PdfPageThumb } from '@/components/tools/PdfPageThumb';
import {
  applyTextEdits,
  countPageText,
  readEditablePage,
  readPdfInfo,
  type EditableLine,
  type EditablePage,
  type PageTextEdit,
  type PdfInfo,
} from '@/lib/pdf/edit';
import { useOcr } from '@/hooks/use-ocr';
import { downloadBlob } from '@/lib/pdf/download';
import { cx, formatBytes, safeBaseName } from '@/lib/format';

export type PdfEditorTab = 'inspect' | 'edit' | 'ocr';

type ZoomMode = 'page' | 'width' | 1.5 | 2;
const ZOOM_STEPS: ZoomMode[] = ['page', 'width', 1.5, 2];

async function renderPageCanvas(page: PDFPageProxy, scale: number): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;
  return canvas;
}

function formatDate(value?: Date): string | null {
  if (!value || Number.isNaN(value.getTime())) return null;
  return value.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Card editor for any PDF in the toolkit. The file is already in memory, so
 * inspection, text extraction, editing, and OCR all run in this tab.
 */
export function PdfEditor({
  data,
  name,
  onClose,
  onDownload,
  onSaved,
  initialTab = 'inspect',
}: {
  data: Blob | Uint8Array;
  name: string;
  onClose: () => void;
  onDownload?: () => void;
  onSaved?: (bytes: Uint8Array, name: string) => void;
  initialTab?: PdfEditorTab;
}) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState<ZoomMode>('page');
  const [containerWidth, setContainerWidth] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const [viewGeometry, setViewGeometry] = useState<{
    width: number;
    height: number;
    scale: number;
  } | null>(null);
  const [inlineEdit, setInlineEdit] = useState<{ index: number; value: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<PdfEditorTab>(initialTab);
  const [pageText, setPageText] = useState<Record<number, EditablePage>>({});
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [textBusy, setTextBusy] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [ocrMessage, setOcrMessage] = useState<string | null>(null);
  const {
    busy: ocrBusy,
    progress: ocrProgress,
    status: ocrStatus,
    error: ocrError,
    recognize,
  } = useOcr();
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inlineInputRef = useRef<HTMLInputElement>(null);
  const skipBlurRef = useRef(false);
  const lastTapRef = useRef({ time: 0, index: -1 });
  const dialogRef = useRef<HTMLDivElement>(null);
  // Captured on first render, before the close button's autoFocus moves focus
  // inside the dialog, so cleanup can return focus to the opener.
  const [previouslyFocused] = useState<HTMLElement | null>(() =>
    typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null,
  );

  const pageCount = doc?.numPages ?? 0;
  const currentPage = pageText[pageNumber];
  const currentDraft = drafts[pageNumber] ?? '';
  const pageSize = info?.pageSizes[pageNumber - 1];

  // Load the document once and keep the bytes for editing/saving.
  useEffect(() => {
    let cancelled = false;
    let loadingTask: { destroy: () => Promise<void> } | null = null;
    setLoading(true);
    setError(null);
    setPageNumber(1);
    setPageInput('1');
    setPageText({});
    setDrafts({});
    setInlineEdit(null);

    void (async () => {
      try {
        const nextBytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new Uint8Array(data);
        if (cancelled) return;
        setBytes(nextBytes);
        const [pdfjs, nextInfo] = await Promise.all([
          import('pdfjs-dist'),
          readPdfInfo(nextBytes).catch(() => null),
        ]);
        if (cancelled) return;
        setInfo(nextInfo);
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        const task = pdfjs.getDocument({ data: new Uint8Array(nextBytes), verbosity: 0 });
        loadingTask = task;
        const loaded = await task.promise;
        if (cancelled) return;
        setDoc(loaded);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setError('This PDF could not be opened. It may be password-protected or damaged.');
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (loadingTask) void loadingTask.destroy().catch(() => undefined);
    };
  }, [data]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const measure = () => {
      setContainerWidth(element.clientWidth);
      setContainerHeight(element.clientHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Main page render.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!doc || !canvas || containerWidth <= 0 || containerHeight <= 0) return;

    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    setRendering(true);
    setError(null);

    void (async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(160, containerWidth - 24);
        const availableHeight = Math.max(160, containerHeight - 48);
        let targetWidth: number;
        if (zoom === 'page') {
          targetWidth = Math.min(availableWidth, (availableHeight * base.width) / base.height);
        } else if (zoom === 'width') {
          targetWidth = availableWidth;
        } else {
          targetWidth = availableWidth * zoom;
        }
        const cssWidth = Math.round(Math.max(120, targetWidth));
        setViewGeometry({ width: base.width, height: base.height, scale: cssWidth / base.width });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = Math.min(
          (cssWidth * dpr) / base.width,
          4096 / base.width,
          4096 / base.height,
        );
        const viewport = page.getViewport({ scale });

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = 'auto';

        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas unavailable');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        task = page.render({
          canvas,
          canvasContext: context,
          viewport,
          background: '#ffffff',
        });
        await task.promise;
        if (!cancelled) {
          setRendering(false);
          page.cleanup();
        }
      } catch (caught) {
        if (cancelled) return;
        const errorName = caught instanceof Error ? caught.name : '';
        if (errorName === 'RenderingCancelledException') return;
        setError('This page could not be rendered. Try another page or download the file.');
        setRendering(false);
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageNumber, zoom, containerWidth, containerHeight]);

  useEffect(() => {
    setPageInput(String(pageNumber));
    scrollRef.current?.scrollTo({ top: 0, left: 0 });
  }, [pageNumber, zoom]);

  // Double-click / double-tap opens an inline input on top of the exact text
  // line on the page, with the caret already in the text.
  function startInlineEdit(index: number) {
    const line = pageText[pageNumber]?.lines[index];
    if (!line) return;
    setInlineEdit({ index, value: line.text });
    setTab('edit');
  }

  function commitInlineEdit() {
    const edit = inlineEdit;
    const page = pageText[pageNumber];
    if (!edit || !page) return;
    const nextLines = page.lines.map((line, index) =>
      index === edit.index ? edit.value : line.text,
    );
    setDrafts((current) => ({ ...current, [pageNumber]: nextLines.join('\n') }));
    setInlineEdit(null);
  }

  function cancelInlineEdit() {
    skipBlurRef.current = true;
    setInlineEdit(null);
  }

  useEffect(() => {
    if (!inlineEdit) return;
    const input = inlineInputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [inlineEdit?.index]);

  useEffect(() => {
    setInlineEdit(null);
  }, [pageNumber]);

  function stepZoom(direction: -1 | 1) {
    setZoom((current) => {
      const index = ZOOM_STEPS.indexOf(current);
      const next = Math.min(ZOOM_STEPS.length - 1, Math.max(0, index + direction));
      return ZOOM_STEPS[next]!;
    });
  }

  // Read the text layer for the page that is open. This also tells the
  // inspector whether the page is scanned or text-first.
  const ensurePageText = useCallback(
    async (target: number) => {
      if (!doc || pageText[target]) return;
      setTextBusy(true);
      setTextError(null);
      try {
        const page = await doc.getPage(target);
        const editable = await readEditablePage(page);
        page.cleanup();
        setPageText((current) => (current[target] ? current : { ...current, [target]: editable }));
        setDrafts((current) =>
          current[target] !== undefined
            ? current
            : { ...current, [target]: editable.lines.map((line) => line.text).join('\n') },
        );
      } catch {
        setTextError('The text layer could not be read. Try OCR for a scanned page.');
      } finally {
        setTextBusy(false);
      }
    },
    [doc, pageText],
  );

  useEffect(() => {
    if (doc) void ensurePageText(pageNumber);
  }, [doc, pageNumber, ensurePageText]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setPageNumber((current) => Math.max(1, current - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setPageNumber((current) => Math.min(pageCount, current + 1));
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        stepZoom(1);
      } else if (event.key === '-') {
        event.preventDefault();
        stepZoom(-1);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, pageCount]);

  useEffect(() => {
    // Focus trap + restore, following Modal.tsx:35-67. Inline because this
    // dialog is a full custom portal layout, not a <Modal> wrapper; the close
    // button (autoFocus) is the initial focus, and Tab cycles within the panel.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (!active || !dialogRef.current?.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  const pageNumbers = useMemo(
    () => Array.from({ length: pageCount }, (_, index) => index + 1),
    [pageCount],
  );

  function commitPageInput() {
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) {
      setPageNumber(Math.min(pageCount, Math.max(1, parsed)));
    } else {
      setPageInput(String(pageNumber));
    }
  }

  function downloadOriginal() {
    if (!bytes) return;
    if (onDownload) {
      onDownload();
      return;
    }
    downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), name);
  }

  async function runOcr() {
    if (!doc || ocrBusy) return;
    setOcrMessage(null);

    try {
      const page = await doc.getPage(pageNumber);
      let canvas: HTMLCanvasElement;
      try {
        canvas = await renderPageCanvas(page, 2);
      } finally {
        page.cleanup();
      }

      const geometry = pageSize ?? {
        width: canvas.width / 2,
        height: canvas.height / 2,
        rotation: 0,
      };
      // Branch on the returned result, not the `ocrError` state captured
      // before this await (stale closure — it still held the previous
      // render's value and let failed runs overwrite page text with []).
      const recognized = await recognize(canvas, geometry);
      if (!recognized.ok) {
        setOcrMessage(`OCR failed: ${recognized.error}`);
        return;
      }
      const lines = recognized.lines;

      setPageText((current) => ({
        ...current,
        [pageNumber]: { ...geometry, lines },
      }));
      setDrafts((current) => ({
        ...current,
        [pageNumber]: lines.map((line) => line.text).join('\n'),
      }));
      setOcrMessage(
        lines.length
          ? `Recognized ${lines.length} line${lines.length === 1 ? '' : 's'}. Edit them in the box below.`
          : 'No readable text was found. Try a sharper scan, a larger page, or another page.',
      );
    } catch (caught) {
      // Surface render/page failures in the OCR panel instead of swallowing
      // them; worker failures arrive via the recognize() result above.
      const detail = caught instanceof Error ? caught.message : 'This page could not be rendered for OCR.';
      setOcrMessage(`This page could not be rendered for OCR: ${detail}`);
    }
  }

  async function saveEdited() {
    if (!bytes) return;
    const edits: PageTextEdit[] = Object.entries(drafts)
      .map(([key, text]) => {
        const page = pageText[Number(key)];
        return page ? { pageNumber: Number(key), lines: page.lines, text } : null;
      })
      .filter((edit): edit is PageTextEdit => Boolean(edit))
      .filter((edit) => edit.text !== edit.lines.map((line) => line.text).join('\n'));

    if (!edits.length) {
      setSaveError('Change at least one line first. Edits are compared with the extracted text.');
      setSaveMessage(null);
      return;
    }

    setSaveBusy(true);
    setSaveError(null);
    setSaveMessage(null);

    try {
      const result = await applyTextEdits(bytes, edits);
      const filename = `${safeBaseName(name)}-edited.pdf`;
      downloadBlob(new Blob([new Uint8Array(result.bytes)], { type: 'application/pdf' }), filename);
      const skipped = result.skippedPages.length
        ? ` ${result.skippedPages.length} page${result.skippedPages.length === 1 ? '' : 's'} skipped.`
        : '';
      setSaveMessage(
        `Saved ${result.changedLines} edited line${result.changedLines === 1 ? '' : 's'} across ${result.changedPages} page${result.changedPages === 1 ? '' : 's'}.${skipped} Downloaded ${filename}.`,
      );
      onSaved?.(result.bytes, filename);
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : 'The edited PDF could not be saved.');
    } finally {
      setSaveBusy(false);
    }
  }

  function downloadOcrText() {
    const text = currentDraft.trim();
    if (!text) return;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, `${safeBaseName(name)}-page-${pageNumber}-ocr.txt`);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-editor-title"
        className="flex h-[96dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-2xl border border-line bg-white shadow-lift sm:h-[91vh] sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mint-50 text-mint-700">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p id="pdf-editor-title" className="truncate text-sm font-semibold text-ink">
                {name}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                {pageCount
                  ? `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · ${formatBytes(bytes?.byteLength ?? 0)}`
                  : 'Opening document…'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={downloadOriginal} className="hidden sm:inline-flex">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download original
            </Button>
            <IconButton label="Close editor" autoFocus onClick={onClose}>
              <X className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
        </header>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
          <aside className="hidden w-24 shrink-0 overflow-y-auto border-r border-line bg-cream/40 p-2 lg:block">
            <div className="space-y-2">
              {doc
                ? pageNumbers.map((number) => (
                    <button
                      key={number}
                      type="button"
                      onClick={() => setPageNumber(number)}
                      aria-label={`Page ${number}`}
                      aria-current={number === pageNumber ? 'page' : undefined}
                      className={cx(
                        'group relative block w-full rounded-md p-1 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500',
                        number === pageNumber
                          ? 'bg-mint-50 ring-2 ring-mint-500'
                          : 'hover:bg-white',
                      )}
                    >
                      <PdfPageThumb doc={doc} pageNumber={number} width={68} />
                      <span className="mt-1 block text-center text-[9px] tabular-nums text-ink-muted">
                        {number}
                      </span>
                    </button>
                  ))
                : null}
            </div>
          </aside>

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 sm:px-4">
              <div className="flex items-center gap-1">
                <IconButton
                  label="Previous page"
                  className="h-8 w-8 border border-line bg-white"
                  disabled={loading || pageNumber <= 1}
                  onClick={() => setPageNumber((current) => Math.max(1, current - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </IconButton>
                <input
                  type="text"
                  inputMode="numeric"
                  value={pageInput}
                  onChange={(event) => setPageInput(event.target.value)}
                  onBlur={commitPageInput}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      commitPageInput();
                    }
                  }}
                  aria-label="Page number"
                  disabled={loading || pageCount === 0}
                  className="h-8 w-11 rounded-lg border border-line bg-white px-1 text-center text-xs tabular-nums text-ink transition-colors focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 disabled:bg-cream disabled:text-ink-muted"
                />
                <span className="text-xs text-ink-muted">of {pageCount || '…'}</span>
                <IconButton
                  label="Next page"
                  className="h-8 w-8 border border-line bg-white"
                  disabled={loading || pageNumber >= pageCount}
                  onClick={() => setPageNumber((current) => Math.min(pageCount, current + 1))}
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              </div>

              <div className="ml-auto flex items-center gap-2">
                <SegmentedControl label="Preview zoom" className="gap-1">
                  {ZOOM_STEPS.map((level) => (
                    <RadioPill
                      key={level}
                      name="editor-zoom"
                      value={String(level)}
                      checked={zoom === level}
                      onChange={() => setZoom(level)}
                    >
                      {level === 'page' ? 'Page' : level === 'width' ? 'Width' : `${level}×`}
                    </RadioPill>
                  ))}
                </SegmentedControl>
              </div>
            </div>

            <div ref={scrollRef} className="relative min-h-[220px] min-w-0 flex-1 overflow-auto bg-cream/50 p-3 sm:p-4">
              <div
                className={cx(
                  'flex min-h-full',
                  zoom === 'page' ? 'justify-center' : 'justify-start',
                  (loading || error) && 'hidden',
                )}
              >
                <div
                  className="relative shrink-0"
                  style={viewGeometry ? { width: viewGeometry.width * viewGeometry.scale } : undefined}
                >
                  <canvas
                    ref={canvasRef}
                    role="img"
                    aria-label={`Page ${pageNumber} of ${name}`}
                    className="block rounded-lg bg-white shadow-card"
                  />
                  {currentPage && viewGeometry && !loading && !error ? (
                    <div className="absolute inset-0">
                      {currentPage.lines.map((line, index) => (
                        <Fragment key={`${index}-${line.text}`}>
                          <button
                            type="button"
                            onDoubleClick={() => startInlineEdit(index)}
                            onTouchEnd={() => {
                              const now = Date.now();
                              const previous = lastTapRef.current;
                              lastTapRef.current = { time: now, index };
                              if (previous.index === index && now - previous.time < 350) {
                                startInlineEdit(index);
                              }
                            }}
                            title="Double-click to edit this line"
                            aria-label={`Edit line: ${line.text}`}
                            className="absolute rounded-sm ring-1 ring-transparent transition-colors hover:bg-lime/20 hover:ring-mint-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
                            style={{
                              left: line.x * viewGeometry.scale,
                              top:
                                (viewGeometry.height - line.y - line.height) * viewGeometry.scale,
                              width: Math.max(4, line.width * viewGeometry.scale),
                              height: Math.max(4, line.height * viewGeometry.scale),
                            }}
                          />
                          {inlineEdit?.index === index ? (
                            <input
                              ref={inlineInputRef}
                              value={inlineEdit.value}
                              onChange={(event) =>
                                setInlineEdit((current) =>
                                  current ? { ...current, value: event.target.value } : current,
                                )
                              }
                              onBlur={() => {
                                if (skipBlurRef.current) {
                                  skipBlurRef.current = false;
                                  return;
                                }
                                commitInlineEdit();
                              }}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  commitInlineEdit();
                                } else if (event.key === 'Escape') {
                                  event.preventDefault();
                                  cancelInlineEdit();
                                }
                              }}
                              aria-label={`Inline text editor for line ${index + 1}`}
                              spellCheck={false}
                              className="absolute z-20 rounded-sm border-2 border-mint-500 bg-white px-1.5 text-ink shadow-lg outline-none"
                              style={{
                                left: Math.max(0, line.x * viewGeometry.scale - 2),
                                top: Math.max(
                                  0,
                                  (viewGeometry.height - line.y - line.height) * viewGeometry.scale -
                                    2,
                                ),
                                width: Math.max(90, line.width * viewGeometry.scale + 24),
                                height: Math.max(24, line.height * viewGeometry.scale + 6),
                                fontSize: Math.max(11, line.fontSize * viewGeometry.scale),
                                caretColor: '#178A60',
                              }}
                            />
                          ) : null}
                        </Fragment>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              {loading ? (
                <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink-muted" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Opening document…
                </div>
              ) : null}

              {error ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
                  <p className="max-w-sm text-sm leading-relaxed text-ink-muted">{error}</p>
                  <Button type="button" variant="secondary" size="sm" onClick={downloadOriginal}>
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download instead
                  </Button>
                </div>
              ) : null}

              {rendering && !loading && !error ? (
                <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2.5 py-1 text-[10px] font-medium text-cream">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Rendering
                </span>
              ) : null}
            </div>
          </div>

          <aside className="flex max-h-[46%] w-full min-w-0 shrink-0 flex-col border-t border-line bg-white lg:max-h-none lg:w-[350px] lg:border-l lg:border-t-0">
            <div className="flex shrink-0 gap-1 border-b border-line px-2 pt-2">
              {(
                [
                  { id: 'inspect' as const, label: 'Inspect', icon: Info },
                  { id: 'edit' as const, label: 'Edit text', icon: Pencil },
                  { id: 'ocr' as const, label: 'OCR', icon: ScanText },
                ]
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  aria-pressed={tab === id}
                  className={cx(
                    'inline-flex flex-1 items-center justify-center gap-1.5 rounded-t-lg border-b-2 px-2 py-2 text-[11px] font-semibold transition-colors',
                    tab === id
                      ? 'border-mint-600 text-mint-800'
                      : 'border-transparent text-ink-muted hover:text-ink',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-4">
              {tab === 'inspect' ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                      This page
                    </p>
                    <dl className="mt-2 space-y-1.5 text-xs">
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Size</dt>
                        <dd className="tabular-nums text-ink">
                          {pageSize ? `${Math.round(pageSize.width)} × ${Math.round(pageSize.height)} pt` : '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Rotation</dt>
                        <dd className="tabular-nums text-ink">{pageSize ? `${pageSize.rotation}°` : '—'}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Text</dt>
                        <dd className="text-right text-ink">
                          {textBusy || (!currentPage && !textError)
                            ? 'Reading…'
                            : currentPage
                              ? currentPage.lines.length
                                ? `${countPageText(currentPage)} characters`
                                : 'No text layer'
                              : 'Unavailable'}
                        </dd>
                      </div>
                    </dl>
                    {!textBusy && currentPage && currentPage.lines.length === 0 ? (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900">
                        This page looks scanned. Run OCR to create editable text.
                      </p>
                    ) : null}
                  </div>

                  <div className="border-t border-line pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                      Document
                    </p>
                    <dl className="mt-2 space-y-1.5 text-xs">
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Pages</dt>
                        <dd className="tabular-nums text-ink">{info?.pageCount ?? '—'}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Title</dt>
                        <dd className="max-w-[65%] truncate text-right text-ink" title={info?.title}>
                          {info?.title || '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Author</dt>
                        <dd className="max-w-[65%] truncate text-right text-ink" title={info?.author}>
                          {info?.author || '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Creator</dt>
                        <dd className="max-w-[65%] truncate text-right text-ink" title={info?.creator}>
                          {info?.creator || '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Producer</dt>
                        <dd className="max-w-[65%] truncate text-right text-ink" title={info?.producer}>
                          {info?.producer || '—'}
                        </dd>
                      </div>
                      {formatDate(info?.modificationDate) ? (
                        <div className="flex justify-between gap-3">
                          <dt className="text-ink-muted">Modified</dt>
                          <dd className="text-right text-ink">{formatDate(info?.modificationDate)}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>

                  <div className="flex flex-col gap-2 border-t border-line pt-3">
                    <Button type="button" variant="secondary" size="sm" onClick={() => setTab('edit')}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit this page's text
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => setTab('ocr')}>
                      <ScanText className="h-3.5 w-3.5" aria-hidden="true" />
                      OCR a scanned page
                    </Button>
                  </div>
                </div>
              ) : null}

              {tab === 'edit' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-ink">Edit text on page {pageNumber}</p>
                      <p className="mt-0.5 text-[10px] text-ink-muted">
                        {currentPage
                          ? `${currentPage.lines.length} line${currentPage.lines.length === 1 ? '' : 's'} on this page`
                          : 'Reading text layer…'}
                      </p>
                    </div>
                    {textBusy ? <Loader2 className="h-4 w-4 animate-spin text-ink-muted" aria-hidden="true" /> : null}
                  </div>

                  {textError ? (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-700">
                      {textError}
                    </p>
                  ) : null}

                  {!textBusy && currentPage && currentPage.lines.length === 0 ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-[11px] leading-relaxed text-amber-900">
                      <p className="font-semibold">No selectable text on this page.</p>
                      <p className="mt-1">Run OCR to recognize the scan, then edit the recognized lines here.</p>
                      <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => setTab('ocr')}>
                        <ScanText className="h-3.5 w-3.5" aria-hidden="true" />
                        Open OCR
                      </Button>
                    </div>
                  ) : null}

                  <textarea
                    value={currentDraft}
                    onChange={(event) =>
                      setDrafts((current) => ({ ...current, [pageNumber]: event.target.value }))
                    }
                    disabled={!currentPage || textBusy}
                    spellCheck={false}
                    rows={10}
                    aria-label={`Editable text for page ${pageNumber}`}
                    className="min-h-[180px] w-full resize-y rounded-lg border border-line bg-paper/60 p-2.5 font-mono text-[11px] leading-relaxed text-ink shadow-inner focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 disabled:opacity-60"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={saveEdited}
                      loading={saveBusy}
                      disabled={!currentPage || textBusy}
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Save edited copy
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDrafts((current) => ({
                          ...current,
                          [pageNumber]: currentPage?.lines.map((line) => line.text).join('\n') ?? '',
                        }))
                      }
                      disabled={!currentPage || textBusy}
                    >
                      Reset page
                    </Button>
                  </div>

                  {saveError ? <p className="text-[11px] leading-relaxed text-rose-700">{saveError}</p> : null}
                  {saveMessage ? (
                    <p className="rounded-lg border border-mint-200 bg-mint-50 px-2.5 py-2 text-[11px] leading-relaxed text-mint-900">
                      {saveMessage}
                    </p>
                  ) : null}

                  <p className="border-t border-line pt-2.5 text-[10px] leading-relaxed text-ink-muted">
                    Edits keep the page layout: changed lines are covered and retyped in Helvetica. Latin
                    text works best; rotated pages, right-to-left scripts, and complex fonts may not.
                  </p>
                </div>
              ) : null}

              {tab === 'ocr' ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-ink">OCR page {pageNumber}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                      Recognize text from a scan or image-only page. The page is rendered locally and never
                      uploaded. The OCR engine downloads once, then stays in this browser.
                    </p>
                  </div>

                  <Button type="button" size="sm" onClick={runOcr} loading={ocrBusy} disabled={!doc}>
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {ocrBusy ? 'Running OCR…' : 'Run OCR on this page'}
                  </Button>

                  {ocrBusy ? (
                    <div className="space-y-1.5">
                      <Progress value={Math.round(ocrProgress * 100)} label={ocrStatus || 'Preparing…'} />
                      <p className="text-[10px] text-ink-muted">
                        First run downloads the English model; later runs are faster.
                      </p>
                    </div>
                  ) : ocrMessage || ocrStatus ? (
                    <p className="rounded-lg border border-line bg-cream/60 px-2.5 py-2 text-[11px] text-ink-soft">
                      {ocrMessage || ocrStatus}
                    </p>
                  ) : null}

                  {ocrError && !ocrMessage ? (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900">
                      {ocrError}
                    </p>
                  ) : null}

                  {currentDraft && currentPage ? (
                    <>
                      <textarea
                        value={currentDraft}
                        onChange={(event) =>
                          setDrafts((current) => ({ ...current, [pageNumber]: event.target.value }))
                        }
                        spellCheck={false}
                        rows={9}
                        aria-label={`OCR text for page ${pageNumber}`}
                        className="min-h-[160px] w-full resize-y rounded-lg border border-line bg-paper/60 p-2.5 font-mono text-[11px] leading-relaxed text-ink shadow-inner focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" size="sm" onClick={saveEdited} loading={saveBusy}>
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Save edited copy
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={downloadOcrText}>
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Download text
                        </Button>
                      </div>
                    </>
                  ) : null}

                  {saveError ? <p className="text-[11px] leading-relaxed text-rose-700">{saveError}</p> : null}
                  {saveMessage ? (
                    <p className="rounded-lg border border-mint-200 bg-mint-50 px-2.5 py-2 text-[11px] leading-relaxed text-mint-900">
                      {saveMessage}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="shrink-0 border-t border-line bg-cream/50 px-3.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="mint" className="text-[9px]">
                  Runs locally
                </Badge>
                <Button type="button" variant="ghost" size="sm" onClick={onClose}>
                  Done
                </Button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>,
    document.body,
  );
}
