'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, Tags } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Button, Card, Checkbox, Field, Input } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import {
  metadataChanged,
  readPdfMetadata,
  writePdfMetadata,
  type PdfMetadata,
  type PdfMetadataFields,
} from '@/lib/pdf/metadata';

const EMPTY_FIELDS: PdfMetadataFields = {
  title: '',
  author: '',
  subject: '',
  keywords: '',
  creator: '',
  producer: '',
};

function formatDate(value: Date | null): string {
  if (!value) return 'Not set';
  return `${value.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export function MetadataTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('metadata');
  const [metadata, setMetadata] = useState<PdfMetadata | null>(null);
  const [form, setForm] = useState<PdfMetadataFields>(EMPTY_FIELDS);
  const [touchModifiedDate, setTouchModifiedDate] = useState(true);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!single.file) {
      setMetadata(null);
      setForm(EMPTY_FIELDS);
      setMetaError(null);
      setLoadingMeta(false);
      return;
    }

    setLoadingMeta(true);
    setMetaError(null);
    void readPdfMetadata(single.file.data)
      .then((value) => {
        if (cancelled) return;
        setMetadata(value);
        setForm({
          title: value.title,
          author: value.author,
          subject: value.subject,
          keywords: value.keywords,
          creator: value.creator,
          producer: value.producer,
        });
        setTouchModifiedDate(true);
        setLoadingMeta(false);
      })
      .catch(() => {
        if (cancelled) return;
        setMetadata(null);
        setForm({ ...EMPTY_FIELDS, title: safeBaseName(single.file!.name) });
        setMetaError('Some metadata could not be read. The fields start empty, and you can still save new values.');
        setLoadingMeta(false);
      });

    return () => {
      cancelled = true;
    };
  }, [single.file]);

  const changed = metadataChanged(metadata, form);
  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
    setMetadata(null);
    setForm(EMPTY_FIELDS);
    setMetaError(null);
  }

  function update(field: keyof PdfMetadataFields, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function useFileNameAsTitle() {
    if (!single.file) return;
    update('title', safeBaseName(single.file.name));
  }

  async function save() {
    if (!single.file || loadingMeta) return;
    const file = single.file;
    const options = { ...form, touchModificationDate: touchModifiedDate };
    single.setFileError(null);

    await run('metadata', async () => {
      const bytes = await writePdfMetadata(file, options);
      return {
        name: `${safeBaseName(file.name)}-metadata.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: 'The new metadata is written into a copy of the PDF. Page content is unchanged. Metadata is not encryption or redaction.',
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
          hint="See and edit the title, author, subject, keywords, and app fields stored in the file."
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
              <CalendarClock className="h-4 w-4 text-mint-700" aria-hidden="true" />
              Dates stored in the file
            </p>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-mint-100 bg-white px-3 py-2">
                <dt className="text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                  Created
                </dt>
                <dd className="mt-0.5 text-xs text-ink">{formatDate(metadata?.creationDate ?? null)}</dd>
              </div>
              <div className="rounded-lg border border-mint-100 bg-white px-3 py-2">
                <dt className="text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                  Modified
                </dt>
                <dd className="mt-0.5 text-xs text-ink">{formatDate(metadata?.modificationDate ?? null)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
              Editing metadata changes what the file says about itself. It does not change who can open it.
            </p>
          </div>

          {metaError ? <Alert tone="warning">{metaError}</Alert> : null}

          {loadingMeta ? (
            <p className="text-xs text-ink-muted" role="status">
              Reading metadata…
            </p>
          ) : (
            <>
              <div className="space-y-4">
                <Field
                  label="Title"
                  htmlFor="metadata-title"
                  hint="Shown in reader title bars and document properties."
                >
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      id="metadata-title"
                      value={form.title}
                      onChange={(event) => update('title', event.target.value)}
                      placeholder="e.g. 2026 Annual Report"
                      maxLength={300}
                      disabled={busy}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      onClick={useFileNameAsTitle}
                      disabled={busy}
                      className="shrink-0"
                    >
                      Use file name
                    </Button>
                  </div>
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Author" htmlFor="metadata-author">
                    <Input
                      id="metadata-author"
                      value={form.author}
                      onChange={(event) => update('author', event.target.value)}
                      placeholder="Person or organization"
                      maxLength={300}
                      disabled={busy}
                    />
                  </Field>
                  <Field label="Subject" htmlFor="metadata-subject">
                    <Input
                      id="metadata-subject"
                      value={form.subject}
                      onChange={(event) => update('subject', event.target.value)}
                      placeholder="What the document is about"
                      maxLength={300}
                      disabled={busy}
                    />
                  </Field>
                </div>

                <Field
                  label="Keywords"
                  htmlFor="metadata-keywords"
                  hint="Separate with commas, semicolons, or new lines. Duplicates are removed."
                >
                  <Input
                    id="metadata-keywords"
                    value={form.keywords}
                    onChange={(event) => update('keywords', event.target.value)}
                    placeholder="invoice, finance, 2026"
                    maxLength={600}
                    disabled={busy}
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Creator app"
                    htmlFor="metadata-creator"
                    hint="The app that made the original document."
                  >
                    <Input
                      id="metadata-creator"
                      value={form.creator}
                      onChange={(event) => update('creator', event.target.value)}
                      placeholder="e.g. Microsoft Word"
                      maxLength={300}
                      disabled={busy}
                    />
                  </Field>
                  <Field
                    label="Producer"
                    htmlFor="metadata-producer"
                    hint="The app that converted or exported the PDF."
                  >
                    <Input
                      id="metadata-producer"
                      value={form.producer}
                      onChange={(event) => update('producer', event.target.value)}
                      placeholder="e.g. Acrobat Distiller"
                      maxLength={300}
                      disabled={busy}
                    />
                  </Field>
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-line bg-cream/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <Checkbox
                  label="Update the modification date"
                  description="Stamp the new file with today’s date and time."
                  checked={touchModifiedDate}
                  onChange={(event) => setTouchModifiedDate(event.target.checked)}
                  disabled={busy}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setForm(EMPTY_FIELDS)}
                  disabled={busy || !Object.values(form).some(Boolean)}
                  className="self-start sm:self-auto"
                >
                  Clear all fields
                </Button>
              </div>

              <p className="text-[11px] leading-relaxed text-ink-muted">
                {changed
                  ? 'The fields differ from the values read from this PDF. Save to create an updated copy.'
                  : 'These are the values currently stored in the PDF. Edit any field, then save a copy.'}
              </p>

              <Alert tone="info">
                <strong className="font-medium text-ink">Not a security feature.</strong> Metadata can be
                edited or removed by anyone. To strip author details, comments, attachments, and scripts,
                use Clean PDF. Stale XMP metadata is removed when this tool saves, so readers show one set
                of values.
              </Alert>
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="metadata" /> : null}

      <RunBar
        label="Save metadata copy"
        onRun={save}
        disabled={!single.file || single.loadingFile || loadingMeta}
        busy={busy}
        icon={<Tags className="h-4 w-4" aria-hidden="true" />}
        note="Creates a new PDF. The original file and its page content stay untouched."
      />
    </Card>
  );
}
