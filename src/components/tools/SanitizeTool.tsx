'use client';

import { useEffect, useState } from 'react';
import { EyeOff, ShieldCheck } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { loadPdf } from '@/lib/pdf/io';
import { sanitizePdf } from '@/lib/pdf/transform';

type MetadataSummary = {
  title: string;
  author: string;
  creator: string;
  producer: string;
  annotations: number;
};

export function SanitizeTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('clean-pdf');
  const [annotations, setAnnotations] = useState(true);
  const [attachments, setAttachments] = useState(true);
  const [outlines, setOutlines] = useState(true);
  const [forms, setForms] = useState(false);
  const [summary, setSummary] = useState<MetadataSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!single.file) {
      setSummary(null);
      return;
    }
    void loadPdf(single.file.data)
      .then((document) => {
        if (cancelled) return;
        let annotationCount = 0;
        for (const page of document.getPages()) {
          annotationCount += page.node.Annots()?.size() ?? 0;
        }
        setSummary({
          title: document.getTitle()?.trim() ?? '',
          author: document.getAuthor()?.trim() ?? '',
          creator: document.getCreator()?.trim() ?? '',
          producer: document.getProducer()?.trim() ?? '',
          annotations: annotationCount,
        });
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      });
    return () => {
      cancelled = true;
    };
  }, [single.file]);

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
    setSummary(null);
  }

  async function clean() {
    if (!single.file) return;
    const file = single.file;
    single.setFileError(null);

    await run('clean-pdf', async () => {
      const bytes = await sanitizePdf(file, { annotations, attachments, outlines, forms });
      return {
        name: `${safeBaseName(file.name)}-clean.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: 'Metadata and the selected extras were stripped. Visible page content and page order are unchanged. This is not redaction: text under black boxes stays searchable.',
      };
    });
  }

  const elements = summary
    ? [
        ['Title', summary.title],
        ['Author', summary.author],
        ['Creator app', summary.creator],
        ['Producer', summary.producer],
        ['Annotations', summary.annotations ? String(summary.annotations) : ''],
      ].filter(([, value]) => value)
    : [];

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
          hint="See what hidden metadata your file carries, then strip it before sharing."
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

          <div className="rounded-xl border border-mint-200 bg-mint-50/70 p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-ink">
              <EyeOff className="h-4 w-4 text-mint-700" aria-hidden="true" />
              What this file carries
            </p>
            {elements.length ? (
              <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                {elements.map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-mint-100 bg-white px-3 py-2">
                    <dt className="text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                      {label}
                    </dt>
                    <dd className="mt-0.5 truncate text-xs text-ink" title={value}>
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-2 text-xs text-ink-muted">
                No obvious author or producer metadata was found. Annotations and attachments may still
                exist.
              </p>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
              Metadata is always removed by this tool. These details never leave your browser.
            </p>
          </div>

          <div className="grid gap-3 rounded-xl border border-line bg-cream/60 p-4">
            <Checkbox
              label="Remove annotations"
              description="Comments, highlights, sticky notes, and drawing marks."
              checked={annotations}
              onChange={(event) => setAnnotations(event.target.checked)}
              disabled={busy}
            />
            <Checkbox
              label="Remove attachments and scripts"
              description="Embedded files, document-level JavaScript, and automatic actions."
              checked={attachments}
              onChange={(event) => setAttachments(event.target.checked)}
              disabled={busy}
            />
            <Checkbox
              label="Remove bookmarks / outline"
              description="The table-of-contents sidebar. Page content is untouched."
              checked={outlines}
              onChange={(event) => setOutlines(event.target.checked)}
              disabled={busy}
            />
            <Checkbox
              label="Remove fillable form fields"
              description="Leaves the visible page, but removes form inputs. Use with care for forms people still need."
              checked={forms}
              onChange={(event) => setForms(event.target.checked)}
              disabled={busy}
            />
          </div>

          <Alert tone="warning">
            <strong className="font-medium text-ink">Not a redaction tool.</strong> Cleaning metadata does
            not remove text or images from the page. Black boxes drawn on top of text do not hide the text
            underneath.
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="clean-pdf" /> : null}

      <RunBar
        label="Clean this PDF"
        onRun={clean}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
        note="A new copy is created. Your original file is unchanged."
      />
    </Card>
  );
}
