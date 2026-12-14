'use client';

import { useState } from 'react';
import { Alert, Field, Select } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { pdfToEpub } from '@/lib/convert/pdf-to-epub';

export function PdfToEpubTool() {
  const [pagesPerChapter, setPagesPerChapter] = useState(1);

  return (
    <SimplePdfTool
      tool="pdf-to-epub"
      batch
      runLabel="Convert to EPUB"
      onReset={() => setPagesPerChapter(1)}
      runNote="Text reflows to your e-reader. Layout, tables, and images are not reproduced — the result is a readable text edition, not a facsimile."
      action={async (file) => {
        const bytes = await pdfToEpub(
          { name: file.name, data: file.data },
          { pagesPerChapter },
        );
        return {
          name: `${safeBaseName(file.name)}.epub`,
          blob: bytesToBlob(bytes, 'application/epub+zip'),
          meta: `EPUB · ${formatBytes(bytes.byteLength)}`,
          note: 'One chapter per page by default. Scanned PDFs without a text layer cannot be converted — run Make PDF searchable (OCR) first.',
        };
      }}
    >
      <div className="space-y-4">
        <Field
          label="Pages per chapter"
          htmlFor="epub-pages-per-chapter"
          hint="One chapter per page keeps the conversion predictable. Larger groups make fewer, longer chapters."
        >
          <Select
            id="epub-pages-per-chapter"
            value={pagesPerChapter}
            onChange={(event) => setPagesPerChapter(Number(event.target.value))}
          >
            <option value={1}>1 page per chapter (recommended)</option>
            <option value={5}>5 pages per chapter</option>
            <option value={10}>10 pages per chapter</option>
          </Select>
        </Field>

        <Alert tone="info">
          EPUB text reflows to fit your reader, so paragraph breaks are inferred from line spacing
          and exact PDF layout is not preserved. Images, columns, and tables come out as plain
          text. Scanned PDFs have no text layer to convert — run Make PDF searchable (OCR) first.
        </Alert>
      </div>
    </SimplePdfTool>
  );
}
