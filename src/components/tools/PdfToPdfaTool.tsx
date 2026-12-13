'use client';

import { useState } from 'react';
import { Alert, Field, Select } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { pdfToPdfA } from '@/lib/pdf/pdfa';

type Conformance = '2B' | '3B';

export function PdfToPdfaTool() {
  const [conformance, setConformance] = useState<Conformance>('2B');

  return (
    <SimplePdfTool
      tool="pdf-to-pdfa"
      batch
      runLabel="Convert to PDF/A"
      onReset={() => setConformance('2B')}
      runNote="PDF/A is an archival profile. Validate the result before it becomes your record copy."
      action={async (file) => {
        const result = await pdfToPdfA({ name: file.name, data: file.data }, conformance);
        return {
          name: `${safeBaseName(file.name)}-pdfa.pdf`,
          blob: bytesToBlob(result.bytes),
          meta: `PDF/A-${conformance} · ${formatBytes(result.bytes.byteLength)}`,
          note: result.note,
        };
      }}
    >
      <div className="space-y-4">
        <Field
          label="Conformance level"
          htmlFor="pdfa-conformance"
          hint="PDF/A-2B is the usual choice for ordinary documents. PDF/A-3B can embed arbitrary files when an archive requires it."
        >
          <Select
            id="pdfa-conformance"
            value={conformance}
            onChange={(event) => setConformance(event.target.value as Conformance)}
          >
            <option value="2B">PDF/A-2B (recommended)</option>
            <option value="3B">PDF/A-3B</option>
          </Select>
        </Field>

        <Alert tone="info">
          Conversion adds archival metadata and an sRGB output intent. It does not rebuild pages or
          embed fonts, so run the result through a PDF/A validator if compliance is critical.
        </Alert>
      </div>
    </SimplePdfTool>
  );
}
