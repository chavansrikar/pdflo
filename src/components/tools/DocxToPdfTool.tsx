'use client';

import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { bytesToBlob } from '@/lib/pdf/download';
import { docxToPdf, type DocxPageSize } from '@/lib/pdf/docx';
import { formatBytes, safeBaseName, uid } from '@/lib/format';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

type SelectedFile = {
  id: string;
  file: File;
};

export function DocxToPdfTool() {
  const { busy, error, result, run, reset } = useTaskRunner('docx-to-pdf');
  const [selected, setSelected] = useState<SelectedFile | null>(null);
  const [pageSize, setPageSize] = useState<DocxPageSize>('a4');
  const [margin, setMargin] = useState(48);
  const [fontSize, setFontSize] = useState(11);

  function addFiles(files: File[]) {
    const file = files.find((candidate) => {
      const name = candidate.name.toLowerCase();
      return name.endsWith('.docx') || candidate.type === DOCX_MIME;
    });

    reset();
    if (!file) {
      setSelected(null);
      return;
    }
    setSelected({ id: uid(), file });
  }

  function startOver() {
    reset();
    setSelected(null);
  }

  async function convert() {
    if (!selected) return;
    const file = selected.file;

    await run('docx-to-pdf', async () => {
      const data = await file.arrayBuffer();
      const bytes = await docxToPdf(data, { pageSize, margin, fontSize });

      return {
        name: `${safeBaseName(file.name)}.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${formatBytes(bytes.byteLength)} · ${pageSize === 'a4' ? 'A4' : 'Letter'}`,
        note: 'Text, headings, lists, and simple tables are kept. Complex layouts, images, columns, and exact fonts are not — keep the original .docx for those.',
      };
    });
  }

  return (
    <Card
      className="p-4 sm:p-6"
      data-has-result={result ? 'true' : undefined}
    >
      {!selected ? (
        <Dropzone
          onFiles={addFiles}
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          multiple={false}
          title="Drop one Word .docx here"
          hint="Legacy .doc files are not supported. Save as .docx in Word first."
          disabled={busy}
        />
      ) : (
        <div className="space-y-5">
          <FileList
            items={[
              {
                id: selected.id,
                name: selected.file.name,
                size: selected.file.size,
                meta: 'Word document',
              },
            ]}
            onRemove={startOver}
            showOrder={false}
            disabled={busy}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Page size" htmlFor="docx-page-size">
              <Select
                id="docx-page-size"
                value={pageSize}
                onChange={(event) => setPageSize(event.target.value as DocxPageSize)}
                disabled={busy}
              >
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
              </Select>
            </Field>

            <Field
              label="Body text"
              htmlFor="docx-font-size"
              hint={`${fontSize} pt`}
            >
              <input
                id="docx-font-size"
                type="range"
                min={9}
                max={16}
                step={1}
                value={fontSize}
                onChange={(event) => setFontSize(Number(event.target.value))}
                disabled={busy}
                className="mt-3 w-full accent-mint-600"
              />
            </Field>

            <Field label="Margin" htmlFor="docx-margin" hint={`${margin} pt on every side`}>
              <input
                id="docx-margin"
                type="range"
                min={24}
                max={96}
                step={4}
                value={margin}
                onChange={(event) => setMargin(Number(event.target.value))}
                disabled={busy}
                className="mt-3 w-full accent-mint-600"
              />
            </Field>
          </div>

          <Alert tone="info">
            <strong className="font-medium text-ink">Text-first conversion.</strong> PDFNest keeps headings,
            paragraphs, lists, and simple tables. Exact fonts, images, columns, and page art are not
            reproduced. Keep the original document if visual fidelity matters.
          </Alert>
        </div>
      )}

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="docx-to-pdf" /> : null}

      <RunBar
        label="Create PDF"
        onRun={() => void convert()}
        disabled={!selected}
        busy={busy}
        icon={<FileText className="h-4 w-4" aria-hidden="true" />}
        note="The .docx is read and rebuilt in this tab. Your document is never uploaded."
      />
    </Card>
  );
}
