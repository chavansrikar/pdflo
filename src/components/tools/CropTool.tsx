'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Field, Input, Select } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { cropPdf, type CropMargins } from '@/lib/pdf/crop';
import { resolvePageSelection, type PageSelectionMode } from '@/lib/pdf/page-selection';
import { PageRangeField } from './PageRangeField';
import { SimplePdfTool } from './SimplePdfTool';

/** 1 mm = 2.834645669 PDF points. */
const MM_TO_PT = 2.834645669;

const EDGES = ['top', 'right', 'bottom', 'left'] as const;
type MarginKey = (typeof EDGES)[number];
type MarginStrings = Record<MarginKey, string>;
type Preset = '10' | '20' | 'custom';

const EDGE_LABELS: Record<MarginKey, string> = {
  top: 'Top',
  right: 'Right',
  bottom: 'Bottom',
  left: 'Left',
};

const PRESET_MARGINS: MarginStrings = { top: '10', right: '10', bottom: '10', left: '10' };

type Selection = { pages: number[]; error: string | null };

function SelectionBridge({
  pageCount,
  mode,
  custom,
  onResolve,
}: {
  pageCount: number;
  mode: PageSelectionMode;
  custom: string;
  onResolve: (selection: Selection) => void;
}) {
  const selection = useMemo<Selection>(() => {
    try {
      return { pages: resolvePageSelection(mode, custom, pageCount), error: null };
    } catch (error) {
      return {
        pages: [],
        error: error instanceof Error ? error.message : 'Check the page selection.',
      };
    }
  }, [pageCount, mode, custom]);

  useEffect(() => {
    onResolve(selection);
  }, [selection, onResolve]);

  return null;
}

function parseMillimetres(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return Number.NaN;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : Number.NaN;
}

function parseMargins(values: MarginStrings): CropMargins | null {
  const top = parseMillimetres(values.top);
  const right = parseMillimetres(values.right);
  const bottom = parseMillimetres(values.bottom);
  const left = parseMillimetres(values.left);
  if (![top, right, bottom, left].every(Number.isFinite)) return null;
  return { top, right, bottom, left };
}

function describeMargins(margins: CropMargins): string {
  const { top, right, bottom, left } = margins;
  if (top === 0 && right === 0 && bottom === 0 && left === 0) {
    return 'no margins; the pages are copied unchanged';
  }
  if (top === right && right === bottom && bottom === left) {
    return `${top} mm from every edge`;
  }
  return `${top} mm from the top, ${right} mm from the right, ${bottom} mm from the bottom, and ${left} mm from the left`;
}

export function CropTool() {
  const [preset, setPreset] = useState<Preset>('10');
  const [margins, setMargins] = useState<MarginStrings>(PRESET_MARGINS);
  const [mode, setMode] = useState<PageSelectionMode>('all');
  const [custom, setCustom] = useState('');
  const [selection, setSelection] = useState<Selection>({ pages: [], error: null });
  const [working, setWorking] = useState(false);

  const handleSelection = useCallback((next: Selection) => setSelection(next), []);
  const parsed = useMemo(() => parseMargins(margins), [margins]);
  const disabled =
    working || !parsed || Boolean(selection.error) || selection.pages.length === 0;

  function changePreset(value: Preset) {
    setPreset(value);
    if (value === '10' || value === '20') {
      setMargins({ top: value, right: value, bottom: value, left: value });
    }
  }

  function changeMargin(edge: MarginKey, value: string) {
    setPreset('custom');
    setMargins((current) => ({ ...current, [edge]: value }));
  }

  return (
    <SimplePdfTool
      tool="crop"
      dropTitle="Drop one PDF here"
      dropHint="Trim white space or hide a header. The file is read from your device and cropped in this tab."
      runLabel={() =>
        selection.pages.length
          ? `Crop ${selection.pages.length} ${selection.pages.length === 1 ? 'page' : 'pages'}`
          : 'Crop PDF'
      }
      runNote="Margins are measured from the page edges. Content outside the new edge is hidden, not deleted."
      disabled={disabled}
      action={async (file) => {
        const pages = resolvePageSelection(mode, custom, file.pages);
        const values = parseMargins(margins);
        if (!values) {
          throw new RangeError('Enter a margin of 0 mm or more for each edge.');
        }

        setWorking(true);
        try {
          const bytes = await cropPdf(file, {
            pages,
            margins: {
              top: values.top * MM_TO_PT,
              right: values.right * MM_TO_PT,
              bottom: values.bottom * MM_TO_PT,
              left: values.left * MM_TO_PT,
            },
          });

          return {
            name: `${safeBaseName(file.name)}-cropped.pdf`,
            blob: bytesToBlob(bytes),
            meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
            note:
              pages.length === file.pages
                ? 'Cropped every page. Content outside the new page edge is hidden, not deleted from the file.'
                : `Cropped ${pages.length} of ${file.pages} pages. Content outside the new edge is hidden, not deleted.`,
          };
        } finally {
          setWorking(false);
        }
      }}
    >
      {(file) => (
        <>
          <SelectionBridge
            pageCount={file.pages}
            mode={mode}
            custom={custom}
            onResolve={handleSelection}
          />

          <fieldset disabled={working} className="space-y-5">
            <Field
              label="Margin preset"
              htmlFor="crop-preset"
              hint="Presets crop the same amount from all four edges."
            >
              <Select
                id="crop-preset"
                value={preset}
                onChange={(event) => changePreset(event.target.value as Preset)}
              >
                <option value="10">10 mm on every edge</option>
                <option value="20">20 mm on every edge</option>
                <option value="custom">Custom</option>
              </Select>
            </Field>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {EDGES.map((edge) => (
                <Field key={edge} label={EDGE_LABELS[edge]} htmlFor={`crop-${edge}`}>
                  <div className="relative">
                    <Input
                      id={`crop-${edge}`}
                      type="number"
                      min={0}
                      step="0.1"
                      inputMode="decimal"
                      value={margins[edge]}
                      onChange={(event) => changeMargin(edge, event.target.value)}
                      className="pr-10"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-ink-muted">
                      mm
                    </span>
                  </div>
                </Field>
              ))}
            </div>

            <PageRangeField
              pageCount={file.pages}
              mode={mode}
              onModeChange={setMode}
              custom={custom}
              onCustomChange={setCustom}
              name="crop-pages"
              label="Pages to crop"
              hint="Only the pages you choose are cropped. Other pages are copied unchanged."
            />
          </fieldset>

          {parsed ? (
            <p className="mt-4 text-xs leading-relaxed text-ink-muted" aria-live="polite">
              Crops {describeMargins(parsed)}. Every selected page must keep at least 72 × 72 pt
              (about 25.4 × 25.4 mm) of page.
            </p>
          ) : (
            <Alert tone="warning" className="mt-4">
              Enter a margin of 0 mm or more for each edge.
            </Alert>
          )}

          {selection.error ? (
            <Alert tone="warning" className="mt-3">
              {selection.error}
            </Alert>
          ) : null}
        </>
      )}
    </SimplePdfTool>
  );
}
