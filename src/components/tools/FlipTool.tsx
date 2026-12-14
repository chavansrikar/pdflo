'use client';

import { useState } from 'react';
import { FlipHorizontal2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Field, RadioPill, SegmentedControl } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { flipPdf, type FlipAxis } from '@/lib/pdf/flip';

const AXIS_LABELS: Record<FlipAxis, string> = {
  horizontal: 'Horizontal',
  vertical: 'Vertical',
  both: 'Both',
};

export function FlipTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('flip');
  const [axis, setAxis] = useState<FlipAxis>('horizontal');

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function flip() {
    if (!single.file) return;
    const file = single.file;
    const chosenAxis = axis;
    single.setFileError(null);

    await run('flip', async () => {
      const bytes = await flipPdf({ name: file.name, data: file.data }, { axis: chosenAxis });
      return {
        name: `${safeBaseName(file.name)}-flipped.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${AXIS_LABELS[chosenAxis].toLowerCase()} flip · ${formatBytes(bytes.byteLength)}`,
        note: 'Pages are re-laid-out as embedded content on new same-size pages and mirrored. Text remains in the file, but editing tools may treat flipped text specially.',
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!single.file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Mirror every page left-right, top-bottom, or both. Everything happens in this tab."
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

          <Field label="Flip direction">
            <SegmentedControl label="Flip direction" className="[&>label]:min-h-[44px]">
              <RadioPill
                name="flip-axis"
                value="horizontal"
                checked={axis === 'horizontal'}
                onChange={() => setAxis('horizontal')}
              >
                Horizontal
              </RadioPill>
              <RadioPill
                name="flip-axis"
                value="vertical"
                checked={axis === 'vertical'}
                onChange={() => setAxis('vertical')}
              >
                Vertical
              </RadioPill>
              <RadioPill name="flip-axis" value="both" checked={axis === 'both'} onChange={() => setAxis('both')}>
                Both
              </RadioPill>
            </SegmentedControl>
          </Field>

          <Alert tone="info">
            Flipping mirrors each page — it does not rotate it. Pages are re-laid-out on new
            same-size pages, so the text remains in the file but editing tools may treat flipped
            text specially.
          </Alert>
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading PDF…
        </p>
      ) : null}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="flip" /> : null}

      <RunBar
        label="Flip pages"
        onRun={flip}
        disabled={!single.file || single.loadingFile}
        busy={busy}
        icon={<FlipHorizontal2 className="h-4 w-4" aria-hidden="true" />}
        note="Pages are mirrored into a new copy in your browser. Your original file is untouched."
      />
    </Card>
  );
}
