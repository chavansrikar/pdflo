'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Field, RadioPill, SegmentedControl } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { resolvePageSelection, type PageSelectionMode } from '@/lib/pdf/page-selection';
import { rotatePdf } from '@/lib/pdf/rotate';
import { PageRangeField } from './PageRangeField';
import { SimplePdfTool } from './SimplePdfTool';

const ANGLES = [90, 180, 270] as const;
type Angle = (typeof ANGLES)[number];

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

export function RotateTool() {
  const [angle, setAngle] = useState<Angle>(90);
  const [mode, setMode] = useState<PageSelectionMode>('all');
  const [custom, setCustom] = useState('');
  const [selection, setSelection] = useState<Selection>({ pages: [], error: null });
  const [working, setWorking] = useState(false);

  const handleSelection = useCallback((next: Selection) => setSelection(next), []);
  const disabled = working || Boolean(selection.error) || selection.pages.length === 0;

  return (
    <SimplePdfTool
      tool="rotate"
      dropTitle="Drop one PDF here"
      dropHint="Rotate a scan, a contract, or a single page. The file stays in this tab."
      runLabel={(file) =>
        selection.pages.length
          ? `Rotate ${selection.pages.length} ${selection.pages.length === 1 ? 'page' : 'pages'}`
          : 'Rotate PDF'
      }
      runNote="Pages turn clockwise. The chosen angle is added to any rotation a page already has."
      disabled={disabled}
      action={async (file) => {
        const pages = resolvePageSelection(mode, custom, file.pages);
        setWorking(true);
        try {
          const bytes = await rotatePdf(file, { angle, pages });
          return {
            name: `${safeBaseName(file.name)}-rotated.pdf`,
            blob: bytesToBlob(bytes),
            meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
            note:
              pages.length === file.pages
                ? `Rotated all ${file.pages} ${file.pages === 1 ? 'page' : 'pages'} by ${angle}°.`
                : `Rotated ${pages.length} of ${file.pages} pages by ${angle}°. The other pages are unchanged.`,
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
              label="Rotation"
              hint="Pages turn clockwise. Choose 90°, 180°, or 270°."
            >
              <SegmentedControl label="Rotation angle">
                {ANGLES.map((value) => (
                  <RadioPill
                    key={value}
                    name="rotate-angle"
                    value={String(value)}
                    checked={angle === value}
                    onChange={(next) => {
                      const parsed = Number(next);
                      if (parsed === 90 || parsed === 180 || parsed === 270) setAngle(parsed);
                    }}
                  >
                    {value}°
                  </RadioPill>
                ))}
              </SegmentedControl>
            </Field>

            <PageRangeField
              pageCount={file.pages}
              mode={mode}
              onModeChange={setMode}
              custom={custom}
              onCustomChange={setCustom}
              name="rotate-pages"
              label="Pages to rotate"
              hint="Only the pages you choose change. Other pages are copied unchanged."
            />
          </fieldset>

          {selection.error ? (
            <Alert tone="warning" className="mt-4">
              {selection.error}
            </Alert>
          ) : (
            <p className="mt-4 text-xs text-mint-700" role="status">
              {selection.pages.length} of {file.pages} pages selected.
            </p>
          )}
        </>
      )}
    </SimplePdfTool>
  );
}
