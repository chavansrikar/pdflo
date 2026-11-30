'use client';

import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Input, RadioPill, SegmentedControl, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName, uid } from '@/lib/format';
import { parseCsv } from '@/lib/csv';
import { PdfError, friendlyError } from '@/lib/pdf/errors';
import { bytesToBlob } from '@/lib/pdf/download';
import { csvToPdf, type CsvToPdfOptions } from '@/lib/pdf/csv-table';

type CsvFile = {
  id: string;
  name: string;
  size: number;
  rows: string[][];
};

const MAX_CSV_BYTES = 10 * 1024 * 1024;

async function readCsv(file: File): Promise<CsvFile> {
  if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
    throw new PdfError('Choose a .csv file.', 'unsupported');
  }
  if (file.size > MAX_CSV_BYTES) {
    throw new PdfError('This CSV is larger than 10 MB. Split it into smaller files first.', 'too-large');
  }
  const text = await file.text();
  const rows = parseCsv(text);
  if (!rows.length || rows.every((row) => row.every((cell) => !cell.trim()))) {
    throw new PdfError('This CSV has no data to convert.', 'empty');
  }
  return { id: uid(), name: file.name, size: file.size, rows };
}

export function CsvToPdfTool() {
  const { busy, error, result, run, reset } = useTaskRunner('csv-to-pdf');
  const [file, setFile] = useState<CsvFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [pageSize, setPageSize] = useState<CsvToPdfOptions['pageSize']>('a4');
  const [margin, setMargin] = useState(36);
  const [fontSize, setFontSize] = useState(9);
  const [headerRow, setHeaderRow] = useState(true);

  const errorMessage = error ?? fileError;

  function startOver() {
    reset();
    setFile(null);
    setFileError(null);
  }

  async function addFiles(files: File[]) {
    const candidate = files[0];
    if (!candidate) return;
    reset();
    setFile(null);
    setFileError(null);
    setLoadingFile(true);
    try {
      setFile(await readCsv(candidate));
    } catch (caught) {
      setFileError(friendlyError(caught));
    } finally {
      setLoadingFile(false);
    }
  }

  async function convert() {
    if (!file) return;
    const rows = file.rows;
    const name = file.name;
    setFileError(null);

    await run('csv-to-pdf', async () => {
      const bytes = await csvToPdf(rows, { pageSize, margin, fontSize, headerRow });
      return {
        name: `${safeBaseName(name)}.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${rows.length} ${rows.length === 1 ? 'row' : 'rows'} · ${formatBytes(bytes.byteLength)}`,
        note: 'Text-first, not Excel: no formulas, styles, charts, or merged cells. Long cells are cut short with "..."; keep the CSV if you need the full values.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!file ? (
        <Dropzone
          onFiles={(files) => void addFiles(files)}
          accept=".csv,text/csv"
          multiple={false}
          title="Drop one CSV file here"
          hint="Build a printable PDF table from comma-separated values. The file stays in this tab."
          disabled={busy || loadingFile}
        />
      ) : (
        <div className="space-y-5">
          <FileList
            items={[
              {
                id: file.id,
                name: file.name,
                size: file.size,
                data: new Blob([file.rows.map((row) => row.join(',')).join('\n')], { type: 'text/csv' }),
                meta: `${file.rows.length} ${file.rows.length === 1 ? 'row' : 'rows'}`,
              },
            ]}
            onRemove={startOver}
            showOrder={false}
            disabled={busy}
          />

          <Field label="Paper size">
            <SegmentedControl label="Paper size">
              <RadioPill name="csv-page-size" value="a4" checked={pageSize === 'a4'} onChange={() => setPageSize('a4')}>
                A4
              </RadioPill>
              <RadioPill
                name="csv-page-size"
                value="letter"
                checked={pageSize === 'letter'}
                onChange={() => setPageSize('letter')}
              >
                Letter
              </RadioPill>
            </SegmentedControl>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Margin" htmlFor="csv-margin" hint={`${margin} pt on every side`}>
              <Input
                id="csv-margin"
                type="range"
                min={18}
                max={72}
                step={2}
                value={margin}
                onChange={(event) => setMargin(Number(event.target.value))}
                disabled={busy}
                className="h-11 px-2"
              />
            </Field>
            <Field label="Text size" htmlFor="csv-font-size" hint={`${fontSize} pt`}>
              <Select
                id="csv-font-size"
                value={fontSize}
                onChange={(event) => setFontSize(Number(event.target.value))}
                disabled={busy}
              >
                <option value={7}>7 pt — dense</option>
                <option value={9}>9 pt — default</option>
                <option value={11}>11 pt — large</option>
              </Select>
            </Field>
          </div>

          <Checkbox
            label="First row is a header"
            description="Header text is bold and repeated at the top of each page."
            checked={headerRow}
            onChange={(event) => setHeaderRow(event.target.checked)}
            disabled={busy}
          />

          <Alert tone="info">
            This is a text-first table, not an Excel renderer. Formulas, styles, charts, and merged
            cells are not interpreted, and long cells are truncated to fit the page.
          </Alert>
        </div>
      )}

      {loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading CSV…
        </p>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="csv-to-pdf" /> : null}

      <RunBar
        label="Convert to PDF"
        onRun={() => void convert()}
        disabled={!file || loadingFile}
        busy={busy}
        icon={<FileSpreadsheet className="h-4 w-4" aria-hidden="true" />}
        note="A paginated PDF is drawn in your browser with a standard font. Nothing is uploaded."
      />
    </Card>
  );
}
