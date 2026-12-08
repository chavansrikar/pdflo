'use client';

import { Alert } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { repairPdf } from '@/lib/pdf/repair';
import { SimplePdfTool } from './SimplePdfTool';

export function RepairTool() {
  return (
    <SimplePdfTool
      tool="repair"
      dropTitle="Drop one PDF here"
      dropHint="Rebuild a PDF that will not open or has a broken file structure. Nothing is uploaded."
      runLabel="Repair PDF"
      runNote="Best effort: PDFNest rebuilds the file structure, but it cannot recover page content that is missing from the source."
      action={async (file) => {
        const report = await repairPdf(file);
        return {
          name: `${safeBaseName(file.name)}-repaired.pdf`,
          blob: bytesToBlob(report.bytes),
          meta: `${report.pages} ${report.pages === 1 ? 'page' : 'pages'} · ${formatBytes(report.bytes.byteLength)}`,
          note: report.note,
        };
      }}
    >
      {() => (
        <Alert tone="info">
          Repair is a structural rebuild. It can fix a broken cross-reference table and minor object
          damage, but it cannot recover pages or images that are missing from the file. Keep the
          original until you have checked the result.
        </Alert>
      )}
    </SimplePdfTool>
  );
}
