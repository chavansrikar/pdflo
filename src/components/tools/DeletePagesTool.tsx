'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { resolvePageSelection, type PageSelectionMode } from '@/lib/pdf/page-selection';
import { deletePages } from '@/lib/pdf/pages';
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
      const pages = resolvePageSelection(mode, custom, pageCount);
      if (pages.length === pageCount) {
        return {
          pages,
          error: 'You cannot delete every page. Keep at least one page.',
        };
      }
      return { pages, error: null };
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

export function DeletePagesTool() {
  const [mode, setMode] = useState<PageSelectionMode>('custom');
  const [custom, setCustom] = useState('');
  const [selection, setSelection] = useState<Selection>({ pages: [], error: null });
  const [working, setWorking] = useState(false);

  const handleSelection = useCallback((next: Selection) => setSelection(next), []);
  const disabled = working || Boolean(selection.error) || selection.pages.length === 0;

  return (
    <SimplePdfTool
      tool="delete-pages"
      dropTitle="Drop one PDF here"
      dropHint="Remove blank pages, attachments, or sections you do not need. The file stays in this tab."
      runLabel={() =>
        selection.pages.length
          ? `Delete ${selection.pages.length} ${selection.pages.length === 1 ? 'page' : 'pages'}`
          : 'Delete pages'
      }
      runNote="The pages you list are removed. Everything else keeps its original order and quality."
      disabled={disabled}
      action={async (file) => {
        const pages = resolvePageSelection(mode, custom, file.pages);
        if (!pages.length) {
          throw new RangeError('Choose at least one page to delete.');
        }
        if (pages.length >= file.pages) {
          throw new RangeError('You cannot delete every page. Keep at least one page.');
        }

        setWorking(true);
        try {
          const bytes = await deletePages(file, pages);
          const remaining = file.pages - pages.length;
          return {
            name: `${safeBaseName(file.name)}-pages-removed.pdf`,
            blob: bytesToBlob(bytes),
            meta: `${remaining} ${remaining === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
            note: `Removed ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}. The remaining pages keep their original order and quality.`,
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
              name="delete-pages"
              label="Pages to delete"
              hint={`Type the pages you want removed, for example 2, 5-7. This PDF has ${file.pages} pages.`}
            />
          </fieldset>

          {selection.error ? (
            <Alert tone="warning" className="mt-4">
              {selection.error}
            </Alert>
          ) : (
            <p className="mt-4 text-xs text-mint-700" role="status">
              Removes {selection.pages.length} of {file.pages} pages. {file.pages - selection.pages.length}{' '}
              {file.pages - selection.pages.length === 1 ? 'page' : 'pages'} will remain.
            </p>
          )}
        </>
      )}
    </SimplePdfTool>
  );
}
