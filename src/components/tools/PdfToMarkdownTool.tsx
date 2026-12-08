'use client';

import { Alert } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { pdfToMarkdown } from '@/lib/convert/pdf-to-markdown';
import { bytesToBlob } from '@/lib/pdf/download';
import { safeBaseName } from '@/lib/format';

export function PdfToMarkdownTool() {
  return (
    <SimplePdfTool
      tool="pdf-to-markdown"
      runLabel="Create Markdown file"
      runNote="Markdown is plain text. Complex layouts are simplified."
      action={async (file) => {
        const markdown = await pdfToMarkdown(file);
        return {
          name: `${safeBaseName(file.name)}.md`,
          blob: bytesToBlob(new TextEncoder().encode(markdown), 'text/markdown'),
          meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${markdown.length.toLocaleString()} characters`,
          note: 'Headings are inferred from font size. Tables and multi-column layouts are flattened into reading order.',
        };
      }}
    >
      <Alert tone="info">
        Headings are inferred from font size. Tables become plain lines rather than markdown tables.
      </Alert>
    </SimplePdfTool>
  );
}
