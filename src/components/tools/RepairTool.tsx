'use client';

import { Dropzone } from '@/components/Dropzone';
import { Alert, Card } from '@/components/ui';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { repairPdf } from '@/lib/pdf/repair';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';

/**
 * Deliberately not built on SimplePdfTool: that shell strict-loads the file
 * to count pages, which rejects exactly the damaged files this tool exists
 * to fix. Here the file is accepted tolerantly (pages: 0 = unknown) and the
 * real page count only appears in the result, from the repair output.
 */
export function RepairTool() {
  const single = useSinglePdf({ tolerant: true });
  const runner = useTaskRunner('repair');
  const file = single.file;

  function reset() {
    runner.reset();
    single.clear();
  }

  async function run() {
    if (!file) return;
    const source = file;
    await runner.run('repair', async () => {
      const report = await repairPdf(source);
      return {
        name: `${safeBaseName(source.name)}-repaired.pdf`,
        blob: bytesToBlob(report.bytes),
        meta: `${report.pages} ${report.pages === 1 ? 'page' : 'pages'} · ${formatBytes(report.bytes.byteLength)}`,
        note: report.note,
      };
    });
  }

  const error = runner.error ?? single.fileError;

  return (
    <Card className="p-4 sm:p-6">
      {!file ? (
        <Dropzone
          onFiles={(files) => {
            runner.reset();
            void single.addFiles(files);
          }}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Rebuild a PDF that will not open or has a broken file structure. Nothing is uploaded."
          disabled={runner.busy}
        />
      ) : (
        <FileSummary
          name={file.name}
          size={file.size}
          meta="Page count unknown until repaired"
          onRemove={reset}
          disabled={runner.busy}
        />
      )}

      {file ? (
        <Alert tone="info" className="mt-5">
          Repair is a structural rebuild. It can fix a broken cross-reference table and minor object
          damage, but it cannot recover pages or images that are missing from the file. Keep the
          original until you have checked the result.
        </Alert>
      ) : null}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading the PDF…
        </p>
      ) : null}

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {runner.result ? <ResultPanel result={runner.result} onReset={reset} tool="repair" /> : null}

      <RunBar
        label="Repair PDF"
        onRun={() => void run()}
        disabled={!file}
        busy={runner.busy}
        note="Best effort: PDFNest rebuilds the file structure, but it cannot recover page content that is missing from the source."
      />
    </Card>
  );
}
