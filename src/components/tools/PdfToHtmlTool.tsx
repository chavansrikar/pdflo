'use client';

import { Alert } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { pdfToHtmlDetailed } from '@/lib/convert/pdf-to-html';

export function PdfToHtmlTool() {
  return (
    <SimplePdfTool
      tool="pdf-to-html"
      batch
      runLabel="Convert to HTML"
      runNote="Layout is transcribed from the text layer in this tab. No upload, no server copy."
      action={async (file) => {
        const result = await pdfToHtmlDetailed({ name: file.name, data: file.data });
        return {
          name: `${safeBaseName(file.name)}.html`,
          blob: bytesToBlob(result.bytes, 'text/html;charset=utf-8'),
          meta: `${result.pageCount} ${result.pageCount === 1 ? 'page' : 'pages'} · ${result.lineCount} ${result.lineCount === 1 ? 'line' : 'lines'} · ${formatBytes(result.bytes.byteLength)}`,
          note: 'A layout transcription, not the original page: text lines keep their position and approximate size, but original fonts, colours, images, and graphics are not carried over. Review the HTML before publishing.',
        };
      }}
    >
      <Alert tone="info">
        Each page becomes a fixed-size section with its text lines positioned where the PDF placed
        them. Original fonts, colours, images, and graphics are not reproduced, and scanned PDFs
        without a text layer need <strong>Make PDF searchable</strong> (OCR) first.
      </Alert>
    </SimplePdfTool>
  );
}
