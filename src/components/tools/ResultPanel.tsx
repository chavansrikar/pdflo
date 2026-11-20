'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, FileArchive, FileText, Maximize2, RotateCcw } from 'lucide-react';
import { Button, IconButton } from '@/components/ui';
import { PdfInspector } from '@/components/tools/PdfInspector';
import { PdfThumbnail } from '@/components/tools/PdfThumbnail';
import { track } from '@/lib/analytics';
import { formatBytes } from '@/lib/format';
import { downloadBlob, makeZip } from '@/lib/pdf/download';
import type { ToolResult } from '@/types/pdf';

type DisplayFile = {
  name: string;
  blob: Blob;
  data?: Uint8Array;
  mime: string;
  size: number;
};

function isImage(mime: string, name: string): boolean {
  return /^image\//.test(mime) || /\.(png|jpe?g|webp)$/i.test(name);
}

function isPdf(mime: string, name: string): boolean {
  return mime === 'application/pdf' || /\.pdf$/i.test(name);
}

const PDF_PREVIEW_LIMIT = 12;

export function ResultPanel({
  result,
  onReset,
  tool,
  title = 'Done. Your file is ready.',
}: {
  result: ToolResult;
  onReset: () => void;
  tool: string;
  title?: string;
}) {
  const [zipBusy, setZipBusy] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [inspectFile, setInspectFile] = useState<DisplayFile | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const timer = window.setTimeout(() => {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);

  const files = useMemo<DisplayFile[]>(() => {
    if (result.outputs?.length) {
      return result.outputs.map((output) => {
        const mime = output.mime ?? 'application/octet-stream';
        return {
          name: output.name,
          blob: new Blob([new Uint8Array(output.data)], { type: mime }),
          data: output.data,
          mime,
          size: output.data.byteLength,
        };
      });
    }
    if (result.blob) {
      return [
        {
          name: result.name,
          blob: result.blob,
          mime: result.blob.type || 'application/octet-stream',
          size: result.blob.size,
        },
      ];
    }
    return [];
  }, [result]);

  const images = useMemo(
    () => files.filter((file) => isImage(file.mime, file.name)),
    [files],
  );

  const previews = useMemo(
    () => images.map((file) => ({ name: file.name, url: URL.createObjectURL(file.blob) })),
    [images],
  );

  useEffect(
    () => () => {
      for (const preview of previews) URL.revokeObjectURL(preview.url);
    },
    [previews],
  );

  useEffect(() => {
    setInspectFile(null);
  }, [result]);

  const multiple = files.length > 1;
  const firstFile = files[0];
  const preferZip = multiple && result.outputMode === 'zip';
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const pdfCount = files.filter((file) => isPdf(file.mime, file.name)).length;

  function downloadOne(file: DisplayFile) {
    downloadBlob(file.blob, file.name);
    track('download', { tool, output: multiple ? 'individual' : 'single' });
  }

  async function downloadZip() {
    if (zipBusy) return;
    setZipError(null);
    setZipBusy(true);
    try {
      const zip = await makeZip(
        files.map((file) => ({
          name: file.name,
          data: file.data ?? new Uint8Array(),
        })),
      );
      downloadBlob(zip, result.name);
      track('download', { tool, output: 'zip' });
    } catch {
      setZipError('The ZIP could not be created. Download the files one by one instead.');
    } finally {
      setZipBusy(false);
    }
  }

  if (!files.length) return null;

  return (
    <div
      ref={panelRef}
      className="mt-5 scroll-mt-24 rounded-2xl border border-mint-200 bg-mint-50/70 p-4 sm:p-5"
      role="status"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-mint-600 text-white">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink">
            {multiple
              ? `${files.length} ${isImage(files[0]!.mime, files[0]!.name) ? 'images' : 'files'} ready.`
              : title}
          </p>
          <p className="mt-0.5 break-all text-sm text-ink-muted">
            {multiple ? `${formatBytes(totalSize)} total` : `${firstFile!.name}${result.meta ? ` · ${result.meta}` : ''}`}
          </p>
          {result.note ? <p className="mt-2 text-xs leading-relaxed text-ink-muted">{result.note}</p> : null}

          {multiple ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                {preferZip ? (
                  <>
                    <Button type="button" variant="secondary" onClick={downloadZip} loading={zipBusy}>
                      <FileArchive className="h-4 w-4" aria-hidden="true" />
                      Download all as ZIP
                    </Button>
                    <Button type="button" variant="outline" onClick={() => files.forEach(downloadOne)}>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Download each file
                    </Button>
                  </>
                ) : (
                  <>
                    <Button type="button" variant="secondary" onClick={() => files.forEach(downloadOne)}>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Download all files
                    </Button>
                    <Button type="button" variant="outline" onClick={downloadZip} loading={zipBusy}>
                      <FileArchive className="h-4 w-4" aria-hidden="true" />
                      Download as ZIP
                    </Button>
                  </>
                )}
              </div>
              {zipError ? <p className="text-xs text-rose-600">{zipError}</p> : null}

              {images.length ? (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {images.map((file, index) => (
                    <li key={file.name} className="overflow-hidden rounded-xl border border-line bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previews[index]?.url}
                        alt={`Preview of ${file.name}`}
                        className="aspect-[3/4] w-full object-contain"
                        loading="lazy"
                      />
                      <div className="flex items-center justify-between gap-1 border-t border-line px-2 py-1.5">
                        <span className="min-w-0 truncate text-[10px] text-ink-muted">{file.name}</span>
                        <IconButton
                          label={`Download ${file.name}`}
                          className="h-8 w-8 shrink-0"
                          onClick={() => downloadOne(file)}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconButton>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
                  {files.map((file, index) => (
                    <li key={file.name} className="flex items-center gap-3 px-3 py-2.5">
                      {isPdf(file.mime, file.name) && index < PDF_PREVIEW_LIMIT ? (
                        <button
                          type="button"
                          onClick={() => setInspectFile(file)}
                          aria-label={`Preview all pages of ${file.name}`}
                          title="Preview all pages"
                          className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-mint-50 text-mint-700 ring-1 ring-transparent transition-colors hover:ring-mint-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
                        >
                          <PdfThumbnail
                            data={file.data ?? file.blob}
                            alt={`First page of ${file.name}`}
                            width={80}
                            className="h-full w-full object-cover"
                            fallbackClassName="h-full w-full"
                          />
                        </button>
                      ) : (
                        <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-mint-50 text-mint-700">
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-ink">{file.name}</span>
                        <span className="text-[10px] text-ink-muted">{formatBytes(file.size)}</span>
                      </span>
                      <IconButton
                        label={`Download ${file.name}`}
                        className="h-8 w-8 shrink-0"
                        onClick={() => downloadOne(file)}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              )}
              {pdfCount > PDF_PREVIEW_LIMIT ? (
                <p className="text-[10px] text-ink-muted">
                  Previews are shown for the first {PDF_PREVIEW_LIMIT} PDFs. Every file still downloads
                  individually or as a ZIP.
                </p>
              ) : null}
            </div>
          ) : (
            <>
              {isPdf(firstFile!.mime, firstFile!.name) ? (
                <div className="mt-4 overflow-hidden rounded-xl border border-line bg-white">
                  <button
                    type="button"
                    onClick={() => setInspectFile(firstFile!)}
                    aria-label={`Preview all pages of ${firstFile!.name}`}
                    className="group relative flex w-full items-center justify-center bg-paper/60 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mint-500"
                  >
                    <PdfThumbnail
                      data={firstFile!.data ?? firstFile!.blob}
                      alt={`First page of ${firstFile!.name}`}
                      width={260}
                      className="max-h-64 w-auto rounded-md object-contain shadow-sm"
                      fallbackClassName="h-40 w-32 rounded-md"
                    />
                    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2 py-1 text-[10px] font-medium text-cream shadow-sm">
                      <Maximize2 className="h-3 w-3" aria-hidden="true" />
                      Inspect
                    </span>
                  </button>
                  <p className="border-t border-line px-3 py-2 text-[10px] text-ink-muted">
                    Click the preview to inspect every page · download to save
                  </p>
                </div>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={() => downloadOne(firstFile!)}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download result
                </Button>
              </div>
            </>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button type="button" variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Start over
            </Button>
            {multiple ? (
              <p className="text-[11px] text-ink-muted">
                {result.outputMode === 'zip'
                  ? 'The ZIP is one download. Individual files are also available above.'
                  : 'Files download one by one. Choose ZIP if your browser prefers a single download.'}
              </p>
            ) : (
              <p className="text-[11px] text-ink-muted">Saved to your device. Nothing was uploaded.</p>
            )}
          </div>
        </div>
      </div>

      {inspectFile ? (
        <PdfInspector
          data={inspectFile.data ?? inspectFile.blob}
          name={inspectFile.name}
          onClose={() => setInspectFile(null)}
          onDownload={() => downloadOne(inspectFile)}
        />
      ) : null}
    </div>
  );
}
