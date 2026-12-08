'use client';

import type { ToolResult } from '@/types/pdf';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { wordToPdf } from '@/lib/convert/word-to-pdf';
import { SimpleFileTool } from './SimpleFileTool';

function outputName(name: string): string {
  return `${safeBaseName(name.replace(/\.[^.]+$/, ''))}-converted.pdf`;
}

export function WordToPdfTool() {
  return (
    <SimpleFileTool
      tool="word-to-pdf"
      extensions={['.docx']}
      accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      dropTitle="Drop a Word file"
      dropHint="Only .docx files are supported. Save older .doc files as .docx in Word first."
      runLabel="Convert to PDF"
      runNote="Headings, lists, tables, and inline images are kept. Complex layouts, columns, and exact Word spacing are simplified."
      action={async (item): Promise<ToolResult> => {
        const bytes = await wordToPdf(item.file);
        return {
          name: outputName(item.name),
          blob: bytesToBlob(bytes),
          meta: `${formatBytes(bytes.byteLength)} PDF`,
          note: 'The layout is rebuilt from the document text. Check tables, footnotes, and floating images before sharing.',
        };
      }}
    />
  );
}
