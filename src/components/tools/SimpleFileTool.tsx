'use client';

import type { ReactNode } from 'react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Card, Progress } from '@/components/ui';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useFileItem, type FileItem } from '@/hooks/use-file-item';
import { useTaskRunner } from '@/hooks/use-task-runner';
import type { ToolResult } from '@/types/pdf';

export function SimpleFileTool({
  tool,
  extensions,
  accept,
  dropTitle,
  dropHint,
  runLabel,
  runNote,
  disabled = false,
  children,
  action,
  onReset,
}: {
  tool: string;
  extensions: string[];
  accept: string;
  dropTitle: string;
  dropHint: string;
  runLabel: string | ((item: FileItem) => string);
  runNote?: ReactNode | ((item: FileItem) => ReactNode);
  disabled?: boolean;
  children?: ReactNode | ((item: FileItem) => ReactNode);
  action: (
    item: FileItem,
    progress: (done: number, total: number, label?: string) => void,
  ) => Promise<ToolResult>;
  onReset?: () => void;
}) {
  const input = useFileItem(extensions);
  const runner = useTaskRunner(tool);
  const item = input.item;

  async function run() {
    if (!item) return;
    await runner.run(tool, () =>
      action(item, (done, total, label) => runner.setProgress({ done, total, label })),
    );
  }

  function reset() {
    runner.reset();
    input.clear();
    onReset?.();
  }

  const error = runner.error ?? input.error;
  const label = typeof runLabel === 'function' ? (item ? runLabel(item) : 'Choose a file') : runLabel;
  const note = typeof runNote === 'function' ? (item ? runNote(item) : undefined) : runNote;

  return (
    <Card className="p-4 sm:p-6">
      {!item ? (
        <Dropzone
          onFiles={(files) => {
            runner.reset();
            input.addFiles(files);
          }}
          accept={accept}
          multiple={false}
          title={dropTitle}
          hint={dropHint}
          disabled={runner.busy}
        />
      ) : (
        <FileSummary name={item.name} size={item.size} onRemove={reset} disabled={runner.busy} />
      )}

      {item && children ? (
        <div className="mt-5">{typeof children === 'function' ? children(item) : children}</div>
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
        disabled={!item || disabled}
        busy={runner.busy}
        note={note}
      />
    </Card>
  );
}
