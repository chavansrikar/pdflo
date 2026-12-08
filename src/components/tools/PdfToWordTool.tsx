'use client';

import { useState } from 'react';
import { Alert, Checkbox } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { pdfToDocx } from '@/lib/convert/pdf-to-docx';
import { bytesToBlob } from '@/lib/pdf/download';
import { formatBytes, safeBaseName } from '@/lib/format';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function PdfToWordTool() {
  const [pageBreaks, setPageBreaks] = useState(true);
  const [detectHeadings, setDetectHeadings] = useState(true);

  return (
    <SimplePdfTool
      tool="pdf-to-word"
      runLabel="Create Word document"
      runNote="Word layout is approximate. Keep the PDF when exact placement matters."
      action={async (file) => {
        const bytes = await pdfToDocx(file, { pageBreaks, detectHeadings });
        return {
          name: `${safeBaseName(file.name)}.docx`,
          blob: bytesToBlob(bytes, DOCX_MIME),
          meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
          note: 'Layout is approximate: text is reflowed, and columns, tables, and exact spacing are simplified.',
        };
      }}
    >
      <div className="space-y-4">
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-ink">Word options</legend>
          <Checkbox
            label="Start each PDF page on a new Word page"
            description="Adds a page break before the first line of every PDF page after the first."
            checked={pageBreaks}
            onChange={(event) => setPageBreaks(event.target.checked)}
          />
          <Checkbox
            label="Detect headings from font size"
            description="Lines noticeably larger than the body text become Word heading styles."
            checked={detectHeadings}
            onChange={(event) => setDetectHeadings(event.target.checked)}
          />
        </fieldset>
        <Alert tone="info">
          Word is a flowing format. Columns, tables, and exact spacing are approximate.
        </Alert>
      </div>
    </SimplePdfTool>
  );
}
