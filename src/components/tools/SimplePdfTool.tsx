'use client';

import type { ReactNode } from 'react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Card, Progress } from '@/components/ui';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useSinglePdf, type PdfItem } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import type { ToolResult } from '@/types/pdf';

export function SimplePdfTool({
  tool,
  dropTitle = 'Drop one PDF here',
  dropHint = 'The file is read from your device and processed in this tab. Nothing is uploaded.',
  runLabel,
  runNote,
  disabled = false,
  allowEncrypted = false,
  children,
  action,
  onReset,
}: {
  tool: string;
  dropTitle?: string;
  dropHint?: string;
  runLabel: string | ((file: PdfItem) => string);
  runNote?: ReactNode | ((file: PdfItem) => ReactNode);
  disabled?: boolean;
  allowEncrypted?: boolean;
  children?: ReactNode | ((file: PdfItem) => ReactNode);
  action: (
    file: PdfItem,
    progress: (done: number, total: number, label?: string) => void,
  ) => Promise<ToolResult>;
  onReset?: () => void;
}) {
  const pdf = useSinglePdf({ allowEncrypted });
  const runner = useTaskRunner(tool);
  const file = pdf.file;

  async function run() {
    if (!file) return;
    await runner.run(tool, () =>
      action(file, (done, total, label) => runner.setProgress({ done, total, label })),
    );
  }

  function reset() {
    runner.reset();
    pdf.clear();
    onReset?.();
  }

  const error = runner.error ?? pdf.fileError;
  const label = typeof runLabel === 'function' ? (file ? runLabel(file) : 'Choose a PDF') : runLabel;
  const note = typeof runNote === 'function' ? (file ? runNote(file) : undefined) : runNote;

  return (
    <Card className="p-4 sm:p-6">
      {!file ? (
        <Dropzone
          onFiles={(files) => {
            runner.reset();
            void pdf.addFiles(files);
          }}
          accept="application/pdf,.pdf"
          multiple={false}
          title={dropTitle}
          hint={dropHint}
          disabled={runner.busy}
        />
      ) : (
        <FileSummary
          name={file.name}
          size={file.size}
          meta={file.pages > 0 ? `${file.pages} ${file.pages === 1 ? 'page' : 'pages'}` : 'Encrypted PDF'}
          onRemove={reset}
          disabled={runner.busy}
        />
      )}

      {file && children ? (
        <div className="mt-5">{typeof children === 'function' ? children(file) : children}</div>
      ) : null}

      {pdf.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading the PDF…
        </p>
      ) : null}

      {runner.progress ? (
        <div className="mt-4">
          <Progress
            value={runner.progress.total > 0 ? (runner.progress.done / runner.progress.total) * 100 : 0}
            label={
              runner.progress.label ??
              `Working… ${runner.progress.done} of ${runner.progress.total}`
            }
          />
        </div>
      ) : null}

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {runner.result ? (
        <ResultPanel result={runner.result} onReset={reset} tool={tool} />
      ) : null}

      <RunBar
        label={label}
        onRun={run}
        disabled={!file || disabled}
        busy={runner.busy}
        note={note}
      />
    </Card>
  );
}
