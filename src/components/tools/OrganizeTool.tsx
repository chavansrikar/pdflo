'use client';

import { useEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  GripVertical,
  LayoutGrid,
  Maximize2,
  Redo2,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Button, Card, IconButton } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { usePageThumbnails } from '@/hooks/use-page-thumbnails';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { cx, formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { organizePdf } from '@/lib/pdf/organize';
import {
  buildOrganizePages,
  duplicatePageAt,
  pageHistoryReducer,
  type OrganizePage,
} from '@/lib/pdf/page-history';

const MAX_ORGANIZE_PAGES = 500;

function pageTitle(page: OrganizePage): string {
  return `page ${page.source + 1}${page.copy ? ' copy' : ''}`;
}

export function OrganizeTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('organize');
  const [history, dispatch] = useReducer(pageHistoryReducer, {
    past: [],
    present: [],
    future: [],
  });
  const pages = history.present;
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const draggedRef = useRef(false);
  const {
    thumbs,
    loading: thumbsLoading,
    renderedCount,
    totalPages,
    error: thumbsError,
  } = usePageThumbnails(single.file, { maxPages: 150, width: 150 });

  useEffect(() => {
    if (!single.file) {
      dispatch({ type: 'load', pages: [] });
      setPreviewId(null);
      return;
    }
    dispatch({ type: 'load', pages: buildOrganizePages(single.file.pages) });
    setPreviewId(null);
  }, [single.file]);

  const keptCount = pages.filter((page) => !page.deleted).length;
  const oversized = Boolean(single.file && single.file.pages > MAX_ORGANIZE_PAGES);
  const atPageLimit = pages.length >= MAX_ORGANIZE_PAGES;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const errorMessage = error ?? single.fileError;
  const previewIndex =
    previewId === null ? -1 : pages.findIndex((page) => page.id === previewId);
  const previewPage = previewIndex >= 0 ? pages[previewIndex] : null;

  function commit(next: OrganizePage[]) {
    dispatch({ type: 'commit', pages: next });
  }

  function undo() {
    if (!busy) dispatch({ type: 'undo' });
  }

  function redo() {
    if (!busy) dispatch({ type: 'redo' });
  }

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
    dispatch({ type: 'load', pages: [] });
    setPreviewId(null);
  }

  function previewNeighbor(direction: -1 | 1) {
    if (previewIndex < 0) return;
    const next = pages[previewIndex + direction];
    if (next) setPreviewId(next.id);
  }

  function movePage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= pages.length) return;
    const next = [...pages];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    commit(next);
  }

  function dropPage(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    const next = [...pages];
    const [moved] = next.splice(dragIndex, 1);
    if (moved) next.splice(targetIndex, 0, moved);
    commit(next);
    setDragIndex(null);
  }

  function rotatePage(index: number) {
    commit(
      pages.map((page, position) =>
        position === index ? { ...page, rotation: (page.rotation + 90) % 360 } : page,
      ),
    );
  }

  function togglePage(index: number) {
    commit(
      pages.map((page, position) =>
        position === index ? { ...page, deleted: !page.deleted } : page,
      ),
    );
  }

  function duplicatePage(index: number) {
    if (busy || atPageLimit) return;
    const duplicated = duplicatePageAt(pages, index);
    if (!duplicated) return;
    commit(duplicated.pages);
    setPreviewId(duplicated.copy.id);
  }

  function rotateAll() {
    commit(pages.map((page) => ({ ...page, rotation: (page.rotation + 90) % 360 })));
  }

  function resetPages() {
    if (!single.file) return;
    commit(buildOrganizePages(single.file.pages));
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey)) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        if (!busy) dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
      } else if (key === 'y') {
        event.preventDefault();
        if (!busy) dispatch({ type: 'redo' });
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy]);

  async function save() {
    if (!single.file || oversized) return;
    const file = single.file;
    const snapshot = pages;
    single.setFileError(null);

    await run('organize', async () => {
      const bytes = await organizePdf(file, snapshot);
      return {
        name: `${safeBaseName(file.name)}-organized.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${keptCount} ${keptCount === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
      };
    });
  }

  useEffect(() => {
    if (previewId !== null && !pages.some((page) => page.id === previewId)) {
      setPreviewId(null);
    }
  }, [previewId, pages]);

  useEffect(() => {
    if (!previewPage) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setPreviewId(null);
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        setPreviewId((current) => {
          if (current === null) return null;
          const currentIndex = pages.findIndex((page) => page.id === current);
          if (currentIndex < 0) return current;
          return pages[currentIndex + direction]?.id ?? current;
        });
        return;
      }
      if (event.key.toLowerCase() === 'r') {
        event.preventDefault();
        if (busy || previewPage?.deleted) return;
        dispatch({
          type: 'commit',
          pages: pages.map((page, index) =>
            index === previewIndex ? { ...page, rotation: (page.rotation + 90) % 360 } : page,
          ),
        });
        return;
      }
      if (event.key.toLowerCase() === 'd') {
        event.preventDefault();
        if (busy || atPageLimit || previewIndex < 0) return;
        const duplicated = duplicatePageAt(pages, previewIndex);
        if (!duplicated) return;
        dispatch({ type: 'commit', pages: duplicated.pages });
        setPreviewId(duplicated.copy.id);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [previewId, previewIndex, previewPage, pages, busy, atPageLimit]);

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
          hint="Reorder, rotate, or remove pages. Your original file is never modified."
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

          {oversized ? (
            <Alert tone="warning">
              This PDF has {single.file.pages} pages. Organize supports up to {MAX_ORGANIZE_PAGES} pages at
              a time — split it first, then organize the parts.
            </Alert>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-ink">Page order</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {keptCount} kept · {pages.length - keptCount} removed · {pages.length} total
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={undo}
                    disabled={busy || !canUndo}
                    aria-keyshortcuts="Control+Z Meta+Z"
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Undo
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={redo}
                    disabled={busy || !canRedo}
                    aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
                  >
                    <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Redo
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={rotateAll} disabled={busy}>
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Rotate all
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={resetPages} disabled={busy}>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset
                  </Button>
                </div>
              </div>

              <p className="text-[11px] text-ink-muted" aria-live="polite">
                {thumbsError
                  ? thumbsError
                  : thumbsLoading
                    ? `Rendering page previews ${renderedCount}/${Math.min(totalPages || single.file?.pages || 0, 150)}…`
                    : totalPages > 150
                      ? 'Previews are shown for the first 150 pages. Page order still covers the whole document.'
                      : 'Previews are rendered on this device. Drag a tile to reorder, or open one to rotate, duplicate, or remove it.'}
              </p>

              {atPageLimit ? (
                <p className="text-[11px] text-ink-muted">
                  {MAX_ORGANIZE_PAGES} page limit reached. Remove a page before duplicating.
                </p>
              ) : null}

              <div className="max-h-[58vh] overflow-y-auto pr-1 sm:max-h-[560px]">
                <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3" aria-label="Pages">
                  {pages.map((page, index) => {
                    const rotation = ((page.rotation % 360) + 360) % 360;
                    const thumb = thumbs[page.source];
                    return (
                      <li
                        key={page.id}
                        draggable={!busy}
                        onDragStart={() => {
                          draggedRef.current = true;
                          setDragIndex(index);
                        }}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => dropPage(index)}
                        onDragEnd={() => {
                          setDragIndex(null);
                          window.setTimeout(() => {
                            draggedRef.current = false;
                          }, 0);
                        }}
                        className={cx(
                          'rounded-xl border p-2 transition-colors',
                          page.deleted ? 'border-dashed border-line bg-cream/60' : 'border-line bg-white',
                          dragIndex === index && 'border-mint-500 opacity-60',
                          !busy && 'cursor-grab active:cursor-grabbing',
                        )}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label={`Open larger preview of ${pageTitle(page)} at position ${index + 1}`}
                          onClick={() => {
                            if (!busy && !draggedRef.current) setPreviewId(page.id);
                          }}
                          onKeyDown={(event) => {
                            if ((event.key === 'Enter' || event.key === ' ') && !busy) {
                              event.preventDefault();
                              setPreviewId(page.id);
                            }
                          }}
                          className={cx(
                            'group relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border border-line/70 bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500',
                            busy ? 'cursor-default' : 'cursor-zoom-in',
                          )}
                        >
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt={`${pageTitle(page)} preview`}
                              draggable={false}
                              loading="lazy"
                              className={cx(
                                'max-h-full max-w-full object-contain transition-transform',
                                page.deleted && 'opacity-40 grayscale',
                              )}
                              style={{
                                transform: `rotate(${rotation}deg) scale(${rotation === 90 || rotation === 270 ? 0.72 : 1})`,
                              }}
                            />
                          ) : thumbsLoading ? (
                            <span
                              className="h-full w-full animate-pulse bg-gradient-to-b from-line/40 to-line/10"
                              aria-label={`Rendering preview for ${pageTitle(page)}`}
                            />
                          ) : (
                            <span
                              className={cx(
                                'font-display text-2xl tabular-nums',
                                page.deleted ? 'text-ink-muted/40' : 'text-ink-muted/70',
                              )}
                            >
                              {page.source + 1}
                            </span>
                          )}
                          <GripVertical
                            className="absolute left-1 top-1 h-4 w-4 rounded bg-white/80 text-ink-muted shadow-sm"
                            aria-hidden="true"
                          />
                          <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-md bg-white/90 text-ink-muted opacity-80 shadow-sm ring-1 ring-line transition-opacity group-hover:opacity-100">
                            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          {rotation !== 0 ? (
                            <span className="absolute bottom-1.5 left-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[9px] font-medium text-cream">
                              {rotation}°
                            </span>
                          ) : null}
                          {page.deleted ? (
                            <span className="absolute inset-0 grid place-items-center bg-cream/70 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                              Removed
                            </span>
                          ) : null}
                          <span className="absolute bottom-1.5 right-1.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[9px] text-ink-muted ring-1 ring-line">
                            position {index + 1}
                          </span>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[10px] text-ink-muted">
                            p. {page.source + 1}
                            {page.copy ? ' · copy' : ''}
                          </span>
                          <div className="flex w-full items-center justify-between min-[420px]:w-auto min-[420px]:justify-start">
                            <IconButton
                              label={`Rotate ${pageTitle(page)}`}
                              className="h-8 w-8"
                              disabled={busy || page.deleted}
                              onClick={() => rotatePage(index)}
                            >
                              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              label={`Move ${pageTitle(page)} earlier`}
                              className="h-8 w-8"
                              disabled={busy || index === 0}
                              onClick={() => movePage(index, -1)}
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              label={`Move ${pageTitle(page)} later`}
                              className="h-8 w-8"
                              disabled={busy || index === pages.length - 1}
                              onClick={() => movePage(index, 1)}
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              label={page.deleted ? `Restore ${pageTitle(page)}` : `Remove ${pageTitle(page)}`}
                              tone={page.deleted ? 'neutral' : 'danger'}
                              className="h-8 w-8"
                              disabled={busy}
                              onClick={() => togglePage(index)}
                            >
                              {page.deleted ? (
                                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </IconButton>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <p className="text-[11px] leading-relaxed text-ink-muted">
                Rotation is added to each page’s existing rotation. Duplicate a page from its larger
                preview. Undo and redo cover every change until you save.
              </p>
            </>
          )}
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="organize" /> : null}

      <RunBar
        label={keptCount === 1 ? 'Save 1 page' : `Save ${keptCount} pages`}
        onRun={save}
        disabled={!single.file || oversized || keptCount === 0 || single.loadingFile}
        busy={busy}
        icon={<LayoutGrid className="h-4 w-4" aria-hidden="true" />}
        note={
          keptCount === 0
            ? 'Keep at least one page.'
            : 'A new PDF is created. Your original file is untouched.'
        }
      />

      {previewPage
        ? createPortal(
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 backdrop-blur-sm sm:items-center sm:p-4"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setPreviewId(null);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="page-preview-title"
                className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-line bg-paper shadow-lift sm:max-h-[90vh] sm:rounded-3xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
                  <div>
                    <p id="page-preview-title" className="text-sm font-medium text-ink">
                      Page {previewPage.source + 1}
                      {previewPage.copy ? ' copy' : ''} preview
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Position {previewIndex + 1} of {pages.length} · {keptCount} kept
                      {previewPage.deleted ? ' · removed' : ''}
                    </p>
                  </div>
                  <IconButton
                    label="Close page preview"
                    autoFocus
                    onClick={() => setPreviewId(null)}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                </div>

                <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-cream/50 p-4 sm:p-6">
                  <div className="relative flex max-h-full w-full items-center justify-center">
                    {thumbs[previewPage.source] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbs[previewPage.source]}
                        alt={`Large preview of ${pageTitle(previewPage)}`}
                        draggable={false}
                        className={cx(
                          'max-h-[46vh] w-auto max-w-full rounded-lg bg-white object-contain shadow-card sm:max-h-[52vh]',
                          previewPage.deleted && 'opacity-40 grayscale',
                        )}
                        style={{
                          transform: `rotate(${((previewPage.rotation % 360) + 360) % 360}deg) scale(${
                            previewPage.rotation % 180 === 90 ? 0.72 : 1
                          })`,
                        }}
                      />
                    ) : (
                      <div className="grid h-48 w-full max-w-sm place-items-center rounded-lg border border-dashed border-line bg-white">
                        <span className="font-display text-4xl tabular-nums text-ink-muted/50">
                          {previewPage.source + 1}
                        </span>
                      </div>
                    )}
                    {previewPage.deleted ? (
                      <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-cream/85 py-2 text-center text-xs font-medium uppercase tracking-wider text-ink-muted">
                        Removed from the saved PDF
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="border-t border-line px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => previewNeighbor(-1)}
                      disabled={previewIndex <= 0}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => previewNeighbor(1)}
                      disabled={previewIndex < 0 || previewIndex >= pages.length - 1}
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => rotatePage(previewIndex)}
                      disabled={busy || previewPage.deleted}
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Rotate 90°
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => duplicatePage(previewIndex)}
                      disabled={busy || atPageLimit}
                      title={
                        atPageLimit
                          ? `Organize supports up to ${MAX_ORGANIZE_PAGES} pages at a time.`
                          : 'Add another copy of this page after it'
                      }
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Duplicate
                    </Button>
                    <IconButton
                      label={`Move ${pageTitle(previewPage)} earlier`}
                      className="h-9 w-9 border border-line bg-white"
                      disabled={busy || previewIndex <= 0}
                      onClick={() => movePage(previewIndex, -1)}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={`Move ${pageTitle(previewPage)} later`}
                      className="h-9 w-9 border border-line bg-white"
                      disabled={busy || previewIndex >= pages.length - 1}
                      onClick={() => movePage(previewIndex, 1)}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={previewPage.deleted ? `Restore ${pageTitle(previewPage)}` : `Remove ${pageTitle(previewPage)}`}
                      tone={previewPage.deleted ? 'neutral' : 'danger'}
                      className="h-9 w-9 border border-line bg-white"
                      disabled={busy}
                      onClick={() => togglePage(previewIndex)}
                    >
                      {previewPage.deleted ? (
                        <Undo2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </IconButton>
                    <div className="ml-auto">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setPreviewId(null)}
                      >
                        Done
                      </Button>
                    </div>
                  </div>
                  <p className="mt-2 hidden text-[10px] text-ink-muted sm:block">
                    Arrow keys change page · R rotates · D duplicates · Esc closes. Changes apply only when
                    you save a new PDF.
                  </p>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </Card>
  );
}
