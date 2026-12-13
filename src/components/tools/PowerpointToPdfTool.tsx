'use client';

import { SimpleFileTool } from './SimpleFileTool';
import { bytesToBlob } from '@/lib/pdf/download';
import { formatBytes, safeBaseName } from '@/lib/format';
import { pptxToPdfDetailed } from '@/lib/convert/pptx-to-pdf';

export function PowerpointToPdfTool() {
  return (
    <SimpleFileTool
      tool="powerpoint-to-pdf"
      extensions={['.pptx', '.pptm']}
      accept=".pptx,.pptm,application/vnd.openxmlformats-officedocument.presentationml.presentation"
      dropTitle="Drop a presentation here"
      dropHint="PowerPoint .pptx files are read in this tab. Slides become PDF pages."
      runLabel="Convert to PDF"
      runNote="Text, pictures, slide backgrounds, and notes-free layouts are kept. Animations are flattened."
      action={async (item) => {
        const { bytes, warnings } = await pptxToPdfDetailed(item.file);
        return {
          name: `${safeBaseName(item.name)}.pdf`,
          blob: bytesToBlob(bytes),
          meta: formatBytes(bytes.byteLength),
          note:
            'Theme effects, charts, SmartArt, and transitions are not expanded. Text and pictures are placed on slide-sized pages.' +
            (warnings.length ? ` Note: ${warnings.join(' ')}` : ''),
        };
      }}
    />
  );
}
