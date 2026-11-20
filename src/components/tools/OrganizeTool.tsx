'use client';

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, LayoutGrid, RotateCcw, RotateCw, Trash2, Undo2 } from 'lucide-react';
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
import { organizePdf, type PageState } from '@/lib/pdf/organize';

const MAX_ORGANIZE_PAGES = 500;

export function OrganizeTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('organize');
  const [pages, setPages] = useState<PageState[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const {
    thumbs,
    loading: thumbsLoading,
    renderedCount,
    totalPages,
    error: thumbsError,
  } = usePageThumbnails(single.file, { maxPages: 150, width: 150 });

  useEffect(() => {
    if (!single.file) {
      setPages([]);
      return;
    }
    setPages(
      Array.from({ length: single.file.pages }, (_, index) => ({
        source: index,
        rotation: 0,
        deleted: false,
      })),
    );
  }, [single.file]);

  const keptCount = pages.filter((page) => !page.deleted).length;
  const oversized = Boolean(single.file && single.file.pages > MAX_ORGANIZE_PAGES);
  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
    setPages([]);
  }

  function movePage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= pages.length) return;
    setPages((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  }

  function dropPage(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    setPages((current) => {
      const next = [...current];
      const [moved] = next.splice(dragIndex, 1);
      if (moved) next.splice(targetIndex, 0, moved);
      return next;
    });
    setDragIndex(null);
  }

  function rotatePage(index: number) {
    setPages((current) =>
      current.map((page, position) =>
        position === index ? { ...page, rotation: (page.rotation + 90) % 360 } : page,
      ),
    );
  }

  function togglePage(index: number) {
    setPages((current) =>
      current.map((page, position) =>
        position === index ? { ...page, deleted: !page.deleted } : page,
      ),
    );
  }

  function rotateAll() {
    setPages((current) => current.map((page) => ({ ...page, rotation: (page.rotation + 90) % 360 })));
  }

  function resetPages() {
    if (!single.file) return;
    setPages(
      Array.from({ length: single.file.pages }, (_, index) => ({
        source: index,
        rotation: 0,
        deleted: false,
      })),
    );
  }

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

  return (
    <Card className="p-4 sm:p-6">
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
                meta: `${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'}`,
              },
            ]}
            onRemove={startOver}
            showOrder={false}
            disabled={busy}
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
                <div className="flex gap-2">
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
                      : 'Previews are rendered on this device. Drag a tile, or use the arrows, to reorder.'}
              </p>

              <div className="max-h-[58vh] overflow-y-auto pr-1 sm:max-h-[560px]">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Pages">
                  {pages.map((page, index) => {
                    const rotation = ((page.rotation % 360) + 360) % 360;
                    const thumb = thumbs[page.source];
                    return (
                      <li
                        key={`${page.source}-${index}`}
                        draggable={!busy}
                        onDragStart={() => setDragIndex(index)}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => dropPage(index)}
                        onDragEnd={() => setDragIndex(null)}
                        className={cx(
                          'rounded-xl border p-2 transition-colors',
                          page.deleted ? 'border-dashed border-line bg-cream/60' : 'border-line bg-white',
                          dragIndex === index && 'border-mint-500 opacity-60',
                          !busy && 'cursor-grab active:cursor-grabbing',
                        )}
                      >
                        <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border border-line/70 bg-paper">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt={`Page ${page.source + 1} preview`}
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
                              aria-label={`Rendering preview for page ${page.source + 1}`}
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
                          {rotation !== 0 ? (
                            <span className="absolute right-1.5 top-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[9px] font-medium text-cream">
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

                        <div className="mt-1.5 flex items-center justify-between gap-0.5">
                          <span className="text-[10px] text-ink-muted">p. {page.source + 1}</span>
                          <div className="flex items-center">
                            <IconButton
                              label={`Rotate page ${page.source + 1}`}
                              className="h-8 w-8"
                              disabled={busy || page.deleted}
                              onClick={() => rotatePage(index)}
                            >
                              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              label={`Move page ${page.source + 1} earlier`}
                              className="h-8 w-8"
                              disabled={busy || index === 0}
                              onClick={() => movePage(index, -1)}
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              label={`Move page ${page.source + 1} later`}
                              className="h-8 w-8"
                              disabled={busy || index === pages.length - 1}
                              onClick={() => movePage(index, 1)}
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              label={page.deleted ? `Restore page ${page.source + 1}` : `Remove page ${page.source + 1}`}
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
                Rotation is added to each page’s existing rotation. Removed pages can be restored until you
                save.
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
    </Card>
  );
}
