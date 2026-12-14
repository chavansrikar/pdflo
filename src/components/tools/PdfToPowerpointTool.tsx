'use client';

import { useState } from 'react';
import { Alert, Field, Select } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { pdfToPptx } from '@/lib/convert/pdf-to-pptx';
import { bytesToBlob } from '@/lib/pdf/download';
import { formatBytes, safeBaseName } from '@/lib/format';

const PPTX_MIME =
  'application/vnd.openxmlformats-officedocument.presentationml.presentation';

export function PdfToPowerpointTool() {
  const [dpi, setDpi] = useState('150');

  return (
    <SimplePdfTool
      tool="pdf-to-powerpoint"
      batch
      runLabel="Create PowerPoint decks"
      runNote="Rendering pages is memory-heavy. 300 pages max per file; files are processed one at a time and downloaded as one ZIP. Keep this tab open."
      action={async (file, progress) => {
        const bytes = await pdfToPptx(file, {
          dpi: Number(dpi),
          onProgress: (done, total) =>
            progress(done, total, `Rendering page ${done} of ${total}…`),
        });
        return {
          name: `${safeBaseName(file.name)}.pptx`,
          blob: bytesToBlob(bytes, PPTX_MIME),
          meta: `${file.pages} ${file.pages === 1 ? 'slide' : 'slides'} · ${dpi} DPI · ${formatBytes(bytes.byteLength)}`,
          note: 'Each PDF page becomes a picture slide. Text is not editable or searchable in the deck.',
        };
      }}
    >
      <div className="space-y-4">
        <Field
          label="Slide resolution"
          htmlFor="pptx-dpi"
          hint="Higher DPI is sharper and larger."
          className="max-w-xs"
        >
          <Select id="pptx-dpi" value={dpi} onChange={(event) => setDpi(event.target.value)}>
            <option value="96">96 DPI — small file</option>
            <option value="150">150 DPI — recommended</option>
            <option value="200">200 DPI — sharper</option>
            <option value="220">220 DPI — maximum</option>
          </Select>
        </Field>
        <Alert tone="info">
          Pages become images. Text is not editable or searchable in the deck.
        </Alert>
      </div>
    </SimplePdfTool>
  );
}
