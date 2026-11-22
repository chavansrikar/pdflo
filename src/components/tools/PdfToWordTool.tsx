'use client';

import { useMemo, useState } from 'react';
import { FileType2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { parsePageRanges, rangesToPageIndices } from '@/lib/pdf/ranges';
import { extractPdfText, textToDocx } from '@/lib/pdf/text';

type PageChoice = 'all' | 'custom';

export function PdfToWordTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('pdf-to-word');
  const [pageChoice, setPageChoice] = useState<PageChoice>('all');
  const [pageInput, setPageInput] = useState('1-');
  const [pageBreaks, setPageBreaks] = useState(true);

  const selection = useMemo(() => {
    if (!single.file) return null;
    if (pageChoice === 'all') {
      return { pages: undefined as number[] | undefined, count: single.file.pages, error: null as string | null };
    }
    try {
      const pages = rangesToPageIndices(parsePageRanges(pageInput, single.file.pages)).map(
        (index) => index + 1,
      );
      return { pages, count: pages.length, error: null };
    } catch (caught) {
      return {
        pages: [] as number[],
        count: 0,
        error: caught instanceof Error ? caught.message : 'Check the page numbers.',
      };
    }
  }, [single.file, pageChoice, pageInput]);

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function convert() {
    if (!single.file || !selection || selection.error) return;
    const file = single.file;
    const includeBreaks = pageBreaks;
    single.setFileError(null);

    await run('pdf-to-word', async () => {
      const extracted = await extractPdfText(file, { pages: selection.pages });
      const bytes = await textToDocx(extracted, file.name, includeBreaks);
      return {
        name: `${safeBaseName(file.name)}.docx`,
        blob: new Blob([new Uint8Array(bytes)], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
        meta: `${selection.count} ${selection.count === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
        note: 'This is a text-first conversion. Paragraphs and reading order are kept; complex layouts, columns, tables, images, and exact fonts are not. Keep the original PDF for visual fidelity.',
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
          hint="Create an editable .docx from the PDF text layer. No upload, no Office install."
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

          <Field label="Page selection">
            <SegmentedControl label="Page selection">
              <RadioPill
                name="word-pages"
                value="all"
                checked={pageChoice === 'all'}
                onChange={() => setPageChoice('all')}
              >
                All pages
              </RadioPill>
              <RadioPill
                name="word-pages"
                value="custom"
                checked={pageChoice === 'custom'}
                onChange={() => setPageChoice('custom')}
              >
                Choose pages
              </RadioPill>
            </SegmentedControl>
          </Field>

          {pageChoice === 'custom' ? (
            <Field label="Pages" htmlFor="word-page-input" hint="Ranges like 1-3, 7, 10- are fine.">
              <Input
                id="word-page-input"
                value={pageInput}
                onChange={(event) => setPageInput(event.target.value)}
                placeholder="1-3, 7, 10-"
                spellCheck={false}
                autoCapitalize="off"
                disabled={busy}
              />
            </Field>
          ) : null}

          {selection?.error ? <Alert tone="warning">{selection.error}</Alert> : null}

          <Checkbox
            label="Keep page breaks"
            description="Start each PDF page on a new page in Word."
            checked={pageBreaks}
            onChange={(event) => setPageBreaks(event.target.checked)}
            disabled={busy}
          />

          <Alert tone="info">
            <strong className="font-medium text-ink">Text-first, honest by design.</strong> PDFNest does not
            claim pixel-perfect layout conversion. It extracts the text layer into clean paragraphs. Scans
            without text need OCR first.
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="pdf-to-word" /> : null}

      <RunBar
        label="Create Word file"
        onRun={convert}
        disabled={!single.file || !selection || Boolean(selection.error) || single.loadingFile}
        busy={busy}
        icon={<FileType2 className="h-4 w-4" aria-hidden="true" />}
        note="The .docx is assembled in this tab. Your PDF never leaves the device."
      />
    </Card>
  );
}
