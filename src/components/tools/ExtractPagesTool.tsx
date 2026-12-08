'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { resolvePageSelection, type PageSelectionMode } from '@/lib/pdf/page-selection';
import { extractPages } from '@/lib/pdf/pages';
import { PageRangeField } from './PageRangeField';
import { SimplePdfTool } from './SimplePdfTool';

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

export function ExtractPagesTool() {
  const [mode, setMode] = useState<PageSelectionMode>('custom');
  const [custom, setCustom] = useState('');
  const [selection, setSelection] = useState<Selection>({ pages: [], error: null });
  const [working, setWorking] = useState(false);

  const handleSelection = useCallback((next: Selection) => setSelection(next), []);
  const disabled = working || Boolean(selection.error) || selection.pages.length === 0;

  return (
    <SimplePdfTool
      tool="extract-pages"
      dropTitle="Drop one PDF here"
      dropHint="Keep the pages you need and leave the rest behind. Nothing is uploaded."
      runLabel={() =>
        selection.pages.length
          ? `Extract ${selection.pages.length} ${selection.pages.length === 1 ? 'page' : 'pages'}`
          : 'Extract pages'
      }
      runNote="Pages are copied into a new PDF in the order you list them. Page quality is unchanged."
      disabled={disabled}
      action={async (file) => {
        const pages = resolvePageSelection(mode, custom, file.pages);
        if (!pages.length) {
          throw new RangeError('Choose at least one page to extract.');
        }

        setWorking(true);
        try {
          const bytes = await extractPages(file, pages);
          return {
            name: `${safeBaseName(file.name)}-extracted.pdf`,
            blob: bytesToBlob(bytes),
            meta: `${pages.length} ${pages.length === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
            note: 'Pages were copied in the order you listed. Repeated page numbers are included once.',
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

          <fieldset disabled={working}>
            <PageRangeField
              pageCount={file.pages}
              mode={mode}
              onModeChange={setMode}
              custom={custom}
              onCustomChange={setCustom}
              name="extract-pages"
              label="Pages to keep"
              hint={`Type the pages you want in the new PDF, for example 1-3, 5, 8-. This PDF has ${file.pages} pages.`}
            />
          </fieldset>

          {selection.error ? (
            <Alert tone="warning" className="mt-4">
              {selection.error}
            </Alert>
          ) : (
            <p className="mt-4 text-xs text-mint-700" role="status">
              {selection.pages.length} of {file.pages} pages will be copied, in the order listed.
            </p>
          )}
        </>
      )}
    </SimplePdfTool>
  );
}
