'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  FileArchive,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Button, IconButton } from '@/components/ui';
import { ProcessingNote } from '@/components/ProcessingNote';
import { ToolIcon } from '@/components/ToolIcon';
import { FileCard, FileCardGrid } from '@/components/tools/PdfFileCard';
import type { PdfEditorTab } from '@/components/tools/PdfEditor';
import { ResultViewer } from '@/components/tools/ResultViewer';
import { track } from '@/lib/analytics';
import { formatBytes } from '@/lib/format';
import { bytesToBlob, downloadBlob, makeZip } from '@/lib/pdf/download';
import { buildProofDocument, bytesToHex, HASH_UNAVAILABLE } from '@/lib/proof';
import { getRelatedTools, TOOL_MAP } from '@/lib/tools';
import type { ToolResult } from '@/types/pdf';

// PdfEditor (and its edit/OCR deps) is only needed after an explicit Edit
// click, so keep it out of the initial tool chunk. `ssr: false` is safe here:
// this is a Client Component and the editor only renders once `editing` is set
// by a click handler, never during SSR/hydration.
const PdfEditor = dynamic(() => import('./PdfEditor').then((m) => m.PdfEditor), {
  ssr: false,
  loading: () => null,
});

type DisplayFile = {
  id: string;
  name: string;
  blob: Blob;
  data?: Uint8Array;
  mime: string;
  size: number;
};

type EditingFile = {
  file: DisplayFile;
  tab: PdfEditorTab;
};

function isImage(mime: string, name: string): boolean {
  return /^image\//.test(mime) || /\.(png|jpe?g|webp|gif|avif)$/i.test(name);
}

function isPdf(mime: string, name: string): boolean {
  return mime === 'application/pdf' || /\.pdf$/i.test(name);
}

const SUCCESS_TITLES: Record<string, string> = {
  merge: 'PDFs have been merged!',
  split: 'PDFs have been split!',
  compress: 'Your PDF is ready!',
  crop: 'Your PDF has been cropped!',
  rotate: 'Your pages have been rotated!',
  organize: 'Your PDF has been organized!',
  'page-numbers': 'Page numbers added!',
  'page-size': 'Page size updated!',
  'header-footer': 'Your pages have been stamped!',
  watermark: 'Watermark added!',
  sign: 'Signature added!',
  metadata: 'Metadata updated!',
  'clean-pdf': 'Your PDF is clean!',
  'n-up': 'Pages combined!',
  'pdf-to-images': 'Images are ready!',
  'pdf-to-text': 'Text extracted!',
  'pdf-to-word': 'Word document ready!',
  'docx-to-pdf': 'PDF is ready!',
  'images-to-pdf': 'PDF is ready!',
  'split-by-bookmarks': 'Split by bookmarks!',
  'create-fillable-form': 'Fillable form ready!',
  'bates-numbering': 'Bates numbers stamped!',
  'deskew-pdf': 'Your pages have been straightened!',
  'pdf-to-html': 'HTML file ready!',
  'pdf-to-epub': 'E-book ready!',
  'resize-image': 'Image resized!',
  'split-by-text': 'Split by text!',
  'verify-signatures': 'Signatures inspected!',
  'pdf-to-svg': 'SVGs are ready!',
};

// Thumbnails start a pdf.js document each. Keep a cap for bulk results, while
// editing and downloading still work for every file.
const PDF_PREVIEW_LIMIT = 24;

/**
 * Shared download view for every tool. New tools only need to return a
 * ToolResult; this panel gives them the same success screen, download actions,
 * file cards, related tools, and privacy note automatically.
 */
export function ResultPanel({
  result,
  onReset,
  tool,
  title,
}: {
  result: ToolResult;
  onReset: () => void;
  tool: string;
  title?: string;
}) {
  const pathname = usePathname();
  const slug = pathname?.split('/').filter(Boolean).pop() ?? '';
  const current = TOOL_MAP[slug];
  const related = current ? getRelatedTools(current).slice(0, 6) : [];

  const [zipBusy, setZipBusy] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [savedFiles, setSavedFiles] = useState<Record<string, DisplayFile>>({});
  const [editing, setEditing] = useState<EditingFile | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [hashUnavailable, setHashUnavailable] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const timer = window.setTimeout(() => {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const generatedFiles = useMemo<DisplayFile[]>(() => {
    if (result.outputs?.length) {
      return result.outputs.map((output, index) => {
        const mime = output.mime ?? 'application/octet-stream';
        return {
          id: `${index}-${output.name}`,
          name: output.name,
          blob: new Blob([new Uint8Array(output.data)], { type: mime }),
          data: output.data,
          mime,
          size: output.data.byteLength,
        };
      });
    }
    if (result.blob) {
      const mime = result.blob.type || 'application/octet-stream';
      const id = `0-${result.name}`;
      return [{ id, name: result.name, blob: result.blob, mime, size: result.blob.size }];
    }
    return [];
  }, [result]);

  const files = useMemo(
    () => generatedFiles.map((file) => savedFiles[file.id] ?? file),
    [generatedFiles, savedFiles],
  );

  // Create and revoke the URLs in the same effect so React's development
  // double-mount cannot leave the viewer pointing at a revoked blob URL.
  const [previews, setPreviews] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const urls = new Map<string, string>();
    for (const file of files) {
      if (isImage(file.mime, file.name)) urls.set(file.id, URL.createObjectURL(file.blob));
    }
    setPreviews(urls);
    return () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, [files]);

  // Hash the actual output bytes so the proof describes what will be saved,
  // including edits made in the PDF editor. Web Crypto is optional; browsers
  // without it still get a readable proof instead of a broken download.
  useEffect(() => {
    let cancelled = false;
    setHashes({});
    setHashUnavailable(false);
    const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
    if (!subtle || typeof subtle.digest !== 'function') {
      setHashUnavailable(files.length > 0);
      return;
    }
    void (async () => {
      const entries = await Promise.all(
        files.map(async (file): Promise<[string, string]> => {
          try {
            const bytes = file.data ?? new Uint8Array(await file.blob.arrayBuffer());
            const digest = await subtle.digest('SHA-256', new Uint8Array(bytes));
            return [file.id, bytesToHex(new Uint8Array(digest))];
          } catch {
            return [file.id, HASH_UNAVAILABLE];
          }
        }),
      );
      if (cancelled) return;
      setHashes(Object.fromEntries(entries));
      setHashUnavailable(entries.some(([, hash]) => hash === HASH_UNAVAILABLE));
    })();
    return () => {
      cancelled = true;
    };
  }, [files]);

  const firstFile = files[0];
  const multiple = files.length > 1;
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
      const entries = await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          data: file.data ?? new Uint8Array(await file.blob.arrayBuffer()),
        })),
      );
      downloadBlob(await makeZip(entries), result.name);
      track('download', { tool, output: 'zip' });
    } catch {
      setZipError('The ZIP could not be created. Download the files one by one instead.');
    } finally {
      setZipBusy(false);
    }
  }

  function primaryDownload() {
    if (multiple && preferZip) {
      void downloadZip();
      return;
    }
    if (multiple) {
      files.forEach(downloadOne);
      return;
    }
    if (firstFile) downloadOne(firstFile);
  }

  function downloadProof() {
    const proof = buildProofDocument({
      tool,
      generatedAt: new Date().toISOString(),
      uploads: 0,
      files: files.map((file) => ({
        name: file.name,
        size: file.size,
        sha256: hashes[file.id] ?? HASH_UNAVAILABLE,
      })),
      notes: hashUnavailable
        ? ['SHA-256 hashing was unavailable in this browser, so hashes could not be computed.']
        : undefined,
    });
    downloadBlob(new Blob([proof], { type: 'application/json' }), 'local-proof.json');
    track('download', { tool, output: 'proof' });
  }

  function openEditor(file: DisplayFile, tab: PdfEditorTab) {
    setEditing({ file, tab });
  }

  function handleSaved(bytes: Uint8Array, name: string) {
    const currentFile = editing?.file;
    if (!currentFile) return;
    setSavedFiles((saved) => ({
      ...saved,
      [currentFile.id]: {
        ...currentFile,
        name,
        data: bytes,
        blob: bytesToBlob(bytes, 'application/pdf'),
        size: bytes.byteLength,
      },
    }));
  }

  if (!files.length || !firstFile) return null;

  const noGain = tool === 'compress' && Boolean(result.note?.includes('not smaller'));
  const heading =
    title ??
    (noGain ? 'No size gain — keep your original' : SUCCESS_TITLES[tool]) ??
    (multiple ? 'Your files are ready!' : 'Your file is ready!');
  const primaryLabel = multiple
    ? preferZip
      ? 'Download all as ZIP'
      : `Download ${files.length} files`
    : noGain
      ? 'Download anyway'
      : 'Download result';

  return (
    <div
      ref={panelRef}
      data-result-panel=""
      className="-mx-4 -my-4 min-h-[70vh] bg-[#f5f4fb] sm:-mx-6 sm:-my-6"
      role="region"
      aria-labelledby="result-heading"
    >
      <div className="mx-auto max-w-4xl px-4 pb-28 pt-7 sm:px-6 sm:pb-14 sm:pt-14">
        <div className="flex justify-center">
          <Button type="button" variant="ghost" size="sm" onClick={onReset}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to tool
          </Button>
        </div>

        <p className="sr-only" role="status">
          {heading}. {multiple ? `${files.length} files` : firstFile.name} ready to download.
        </p>

        <div className="mt-4 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-mint-600 text-white shadow-sm">
            <Check className="h-7 w-7" aria-hidden="true" />
          </span>
          <h1
            id="result-heading"
            ref={headingRef}
            tabIndex={-1}
            className="mt-4 font-display text-2xl font-semibold tracking-tight text-ink sm:text-4xl outline-none"
          >
            {heading}
          </h1>
          <p className="mt-2 text-sm text-ink-muted [overflow-wrap:anywhere]">
            {multiple
              ? `${files.length} ${pdfCount === files.length ? 'PDFs' : files.every((f) => isImage(f.mime, f.name)) ? 'images' : 'files'} · ${formatBytes(totalSize)} total`
              : `${firstFile.name}${result.meta ? ` · ${result.meta}` : ''}`}
          </p>
          {result.note ? (
            <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-ink-muted">
              {result.note}
            </p>
          ) : null}
        </div>

        <div className="mt-5 hidden flex-wrap items-center justify-center gap-2 sm:flex sm:gap-3">
          <Button type="button" size="lg" onClick={primaryDownload} disabled={zipBusy}>
            <Download className="h-5 w-5" aria-hidden="true" />
            {primaryLabel}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => setViewerIndex(0)}
          >
            <Eye className="h-5 w-5" aria-hidden="true" />
            View result
          </Button>
          {multiple ? (
            <IconButton
              label="Download all as ZIP"
              className="h-12 w-12 rounded-full bg-mint-600 text-white shadow-sm hover:bg-mint-700"
              onClick={() => void downloadZip()}
              disabled={zipBusy}
            >
              <FileArchive className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          ) : null}
          <IconButton
            label="Start over"
            className="h-12 w-12 rounded-full border border-line bg-white text-ink shadow-sm hover:bg-cream"
            onClick={onReset}
          >
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
          </IconButton>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={downloadProof}
            className="text-ink-muted hover:text-ink"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Download proof
          </Button>
        </div>
        {zipError ? <p className="mt-2 text-center text-xs text-rose-600">{zipError}</p> : null}
        <p className="mt-2 text-center text-[11px] text-ink-muted">
          Nothing was uploaded. No counters, no quotas, no account.
        </p>

        <div className="mt-7 sm:mt-9">
          {multiple ? (
            <FileCardGrid>
              {files.map((file, index) => {
                const pdf = isPdf(file.mime, file.name);
                return (
                  <FileCard
                    key={file.id}
                    item={{
                      id: file.id,
                      name: file.name,
                      size: file.size,
                      mime: file.mime,
                      data: file.data ?? file.blob,
                      preview: previews.get(file.id),
                    }}
                    index={index}
                    total={files.length}
                    thumbnail={index < PDF_PREVIEW_LIMIT}
                    onOpen={pdf ? () => openEditor(file, 'inspect') : undefined}
                    onEdit={pdf ? () => openEditor(file, 'edit') : undefined}
                    onDownload={() => downloadOne(file)}
                  />
                );
              })}
            </FileCardGrid>
          ) : (
            <div className="mx-auto max-w-[300px]">
              <FileCard
                item={{
                  id: firstFile.id,
                  name: firstFile.name,
                  size: firstFile.size,
                  mime: firstFile.mime,
                  data: firstFile.data ?? firstFile.blob,
                  preview: previews.get(firstFile.id),
                }}
                index={0}
                total={1}
                onOpen={
                  isPdf(firstFile.mime, firstFile.name)
                    ? () => openEditor(firstFile, 'inspect')
                    : undefined
                }
                onEdit={
                  isPdf(firstFile.mime, firstFile.name)
                    ? () => openEditor(firstFile, 'edit')
                    : undefined
                }
                onDownload={() => downloadOne(firstFile)}
              />
            </div>
          )}
          {pdfCount > PDF_PREVIEW_LIMIT ? (
            <p className="mt-3 text-center text-[11px] text-ink-muted">
              Previews are limited to the first {PDF_PREVIEW_LIMIT} PDFs; downloads and editing still
              work for every file.
            </p>
          ) : null}
        </div>

        {related.length ? (
          <section className="mt-10 rounded-2xl border border-line bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-ink">Continue to…</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <Link
                  key={item.slug}
                  href={`/tools/${item.slug}`}
                  className="group flex items-center gap-3 rounded-xl border border-line/80 px-3 py-2.5 transition-colors hover:border-mint-300 hover:bg-mint-50/60"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-mint-50 text-mint-700 transition-colors group-hover:bg-mint-600 group-hover:text-white">
                    <ToolIcon name={item.icon} className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink-soft">
                    {item.name}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-4">
          <ProcessingNote />
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-muted">
          <CheckCircle2 className="h-3.5 w-3.5 text-mint-600" aria-hidden="true" />
          Saved to your device. Nothing was uploaded.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-6px_20px_rgba(10,12,9,0.08)] backdrop-blur-sm">
        <div className="flex items-center gap-2 sm:mx-auto sm:max-w-xl">
          <Button type="button" size="md" onClick={primaryDownload} disabled={zipBusy} className="min-w-0 flex-1">
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{primaryLabel}</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => setViewerIndex(0)}
            className="shrink-0"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            View
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={downloadProof}
            aria-label="Download proof"
            title="Download proof"
            className="shrink-0 gap-1 px-2 text-[11px] text-ink-muted"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Proof
          </Button>
        </div>
      </div>

      {viewerIndex !== null ? (
        <ResultViewer
          files={files.map((file) => ({
            id: file.id,
            name: file.name,
            size: file.size,
            mime: file.mime,
            blob: file.blob,
            data: file.data,
            preview: previews.get(file.id),
          }))}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onDownload={downloadOne}
          onEditPdf={(file) => {
            const target = files.find((candidate) => candidate.id === file.id);
            if (!target) return;
            setViewerIndex(null);
            openEditor(target, 'inspect');
          }}
        />
      ) : null}

      {editing ? (
        <PdfEditor
          data={editing.file.data ?? editing.file.blob}
          name={editing.file.name}
          initialTab={editing.tab}
          onClose={() => setEditing(null)}
          onDownload={() => downloadOne(editing.file)}
          onSaved={handleSaved}
        />
      ) : null}
    </div>
  );
}
