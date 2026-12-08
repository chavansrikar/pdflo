'use client';

import { Alert } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { pdfToText } from '@/lib/convert/pdf-to-text';
import { bytesToBlob } from '@/lib/pdf/download';
import { safeBaseName } from '@/lib/format';

export function PdfToTextTool() {
  return (
    <SimplePdfTool
      tool="pdf-to-text"
      runLabel="Extract text"
      runNote="Runs in this tab. Scans without a text layer have nothing to extract."
      action={async (file) => {
        const text = await pdfToText(file);
        const characters = text.replace(/\f/g, '').length;
        return {
          name: `${safeBaseName(file.name)}.txt`,
          blob: bytesToBlob(new TextEncoder().encode(text), 'text/plain'),
          meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${characters.toLocaleString()} characters`,
          note: 'Text is extracted in reading order. Columns and tables may come out in a different order than they appear.',
        };
      }}
    >
      <Alert tone="info">
        This reads the PDF’s existing text layer. For scans and photos, use OCR PDF first.
      </Alert>
    </SimplePdfTool>
  );
}
