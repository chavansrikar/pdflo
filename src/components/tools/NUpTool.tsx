'use client';

import { useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, RadioPill, SegmentedControl, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { cx, formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { MAX_TOTAL_PAGES } from '@/lib/pdf/errors';
import {
  getGrid,
  nUpPdf,
  N_UP_PRESETS,
  type NUpOrientation,
  type NUpPageSize,
  type NUpPreset,
} from '@/lib/pdf/n-up';

const MARGINS = [
  { value: 0, label: 'None' },
  { value: 12, label: 'Narrow — 12 pt' },
  { value: 24, label: 'Standard — 24 pt' },
  { value: 36, label: 'Wide — 36 pt' },
] as const;

export function NUpTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('n-up');
  const [pagesPerSheet, setPagesPerSheet] = useState<NUpPreset>(4);
  const [orientation, setOrientation] = useState<NUpOrientation>('portrait');
  const [pageSize, setPageSize] = useState<NUpPageSize>('a4');
  const [margin, setMargin] = useState(12);
  const [border, setBorder] = useState(true);

  const grid = getGrid(pagesPerSheet, orientation);
  const oversized = Boolean(single.file && single.file.pages > MAX_TOTAL_PAGES);
  const sheetCount = single.file ? Math.ceil(single.file.pages / pagesPerSheet) : 0;
  const lastSheetPages = single.file ? single.file.pages % pagesPerSheet || pagesPerSheet : 0;
  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function create() {
    if (!single.file || oversized) return;
    const file = single.file;
    const options = { pagesPerSheet, orientation, pageSize, margin, border };
    single.setFileError(null);

    await run('n-up', async () => {
      const bytes = await nUpPdf(file, options);
      return {
        name: `${safeBaseName(file.name)}-n-up.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} on ${sheetCount} ${
          sheetCount === 1 ? 'sheet' : 'sheets'
        } · ${formatBytes(bytes.byteLength)}`,
        note: 'Pages are embedded, not rasterized. Links, forms, comments, and signatures may not carry over.',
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
          hint="Turn long documents into compact handouts. Your original is never modified."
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
              This PDF has {single.file.pages} pages. N-up supports up to {MAX_TOTAL_PAGES} pages at a
              time — split it first, then run N-up on the parts.
            </Alert>
          ) : (
            <>
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
                <div className="space-y-4">
                  <Field label="Pages per sheet">
                    <SegmentedControl label="Pages per sheet">
                      {N_UP_PRESETS.map((count) => (
                        <RadioPill
                          key={count}
                          name="n-up-count"
                          value={String(count)}
                          checked={pagesPerSheet === count}
                          onChange={() => setPagesPerSheet(count)}
                        >
                          {count}
                        </RadioPill>
                      ))}
                    </SegmentedControl>
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Sheet size" htmlFor="n-up-size">
                      <Select
                        id="n-up-size"
                        value={pageSize}
                        onChange={(event) => setPageSize(event.target.value as NUpPageSize)}
                        disabled={busy}
                      >
                        <option value="a4">A4</option>
                        <option value="letter">US Letter</option>
                        <option value="source">Match first page</option>
                      </Select>
                    </Field>

                    <Field label="Orientation">
                      <SegmentedControl label="Orientation">
                        <RadioPill
                          name="n-up-orientation"
                          value="portrait"
                          checked={orientation === 'portrait'}
                          onChange={(value) => setOrientation(value as NUpOrientation)}
                        >
                          Portrait
                        </RadioPill>
                        <RadioPill
                          name="n-up-orientation"
                          value="landscape"
                          checked={orientation === 'landscape'}
                          onChange={(value) => setOrientation(value as NUpOrientation)}
                        >
                          Landscape
                        </RadioPill>
                      </SegmentedControl>
                    </Field>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      label="Margin and gap"
                      htmlFor="n-up-margin"
                      hint="The same spacing is used around the sheet and between pages."
                    >
                      <Select
                        id="n-up-margin"
                        value={String(margin)}
                        onChange={(event) => setMargin(Number(event.target.value))}
                        disabled={busy}
                      >
                        {MARGINS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <div className="flex items-end pb-1">
                      <Checkbox
                        label="Draw page borders"
                        description="A thin gray box around each placed page."
                        checked={border}
                        onChange={(event) => setBorder(event.target.checked)}
                        disabled={busy}
                      />
                    </div>
                  </div>
                </div>

                <aside className="rounded-2xl border border-line bg-paper/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink">Sheet preview</p>
                    <span className="text-[10px] tabular-nums text-ink-muted">
                      {grid.columns} × {grid.rows}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-center">
                    <div
                      className={cx(
                        'grid gap-1.5 rounded-lg border border-line bg-white p-2 shadow-sm',
                        orientation === 'portrait'
                          ? 'aspect-[1/1.414] w-32'
                          : 'aspect-[1.414/1] w-48',
                      )}
                      style={{
                        gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))`,
                      }}
                      role="img"
                      aria-label={`${pagesPerSheet} pages per sheet, ${grid.columns} columns and ${grid.rows} rows`}
                    >
                      {Array.from({ length: pagesPerSheet }, (_, index) => (
                        <span
                          key={index}
                          aria-hidden="true"
                          className="grid place-items-center rounded border border-dashed border-mint-300 bg-mint-50/70 text-[10px] tabular-nums text-mint-700"
                        >
                          {index + 1}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
                    {single.file.pages} {single.file.pages === 1 ? 'page' : 'pages'} → {sheetCount}{' '}
                    {sheetCount === 1 ? 'sheet' : 'sheets'}. Read left to right, top to bottom.
                  </p>
                  {lastSheetPages < pagesPerSheet ? (
                    <p className="mt-1 text-[11px] text-ink-muted">
                      Last sheet: {lastSheetPages} {lastSheetPages === 1 ? 'page' : 'pages'}.
                    </p>
                  ) : null}
                </aside>
              </div>

              <Alert tone="info">
                This creates a new PDF. Page order is unchanged — use Organize first if the document needs
                reordering or rotation. The last sheet may have empty cells.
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

      {result ? <ResultPanel result={result} onReset={startOver} tool="n-up" /> : null}

      <RunBar
        label={
          single.file
            ? `Make ${sheetCount} ${sheetCount === 1 ? 'sheet' : 'sheets'}`
            : 'Make N-up PDF'
        }
        onRun={create}
        disabled={!single.file || oversized || single.loadingFile}
        busy={busy}
        icon={<LayoutGrid className="h-4 w-4" aria-hidden="true" />}
        note="Built locally with pdf-lib. Pages are embedded, not re-rendered, so text stays sharp."
      />
    </Card>
  );
}
