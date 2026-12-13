'use client';

import { useState } from 'react';
import { Alert, Checkbox } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { pdfToXlsxDetailed } from '@/lib/convert/pdf-to-xlsx';
import { bytesToBlob } from '@/lib/pdf/download';
import { formatBytes, safeBaseName } from '@/lib/format';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function PdfToExcelTool() {
  const [oneSheetPerPage, setOneSheetPerPage] = useState(true);

  return (
    <SimplePdfTool
      tool="pdf-to-excel"
      batch
      runLabel="Create spreadsheets"
      runNote="Columns are inferred from text spacing. Keep the PDF for the original layout."
      action={async (file) => {
        const { bytes, warnings } = await pdfToXlsxDetailed(file, { oneSheetPerPage, splitColumns: true });
        return {
          name: `${safeBaseName(file.name)}.xlsx`,
          blob: bytesToBlob(bytes, XLSX_MIME),
          meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
          note:
            'Table structure is inferred from text spacing. Complex tables, merged cells, and scanned pages may not align.' +
            (warnings.length ? ` Note: ${warnings.join(' ')}` : ''),
        };
      }}
    >
      <div className="space-y-4">
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-ink">Sheet layout</legend>
          <Checkbox
            label="Put each PDF page on its own sheet"
            description="Turn this off to keep every page in one sheet with page markers between them."
            checked={oneSheetPerPage}
            onChange={(event) => setOneSheetPerPage(event.target.checked)}
          />
        </fieldset>
        <Alert tone="info">
          Columns come from tabs and wide gaps in the extracted text. Complex tables may not line up.
        </Alert>
      </div>
    </SimplePdfTool>
  );
}
