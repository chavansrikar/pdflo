'use client';

import { Alert } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { invertPdf } from '@/lib/pdf/invert';
import { SimplePdfTool } from './SimplePdfTool';

export function InvertTool() {
  return (
    <SimplePdfTool
      tool="invert"
      batch
      dropTitle="Drop PDFs here"
      dropHint="Invert every page for dark-mode reading. White backgrounds become black — best on screen, heavy on printer ink. Add several PDFs to invert them all as one ZIP."
      runLabel="Invert PDFs"
      runNote="Every page is rasterized and rebuilt as an image. Text is no longer selectable, and white backgrounds become black."
      action={async (file, progress) => {
        const bytes = await invertPdf(file, (done, total) =>
          progress(done, total, `Inverting page ${done} of ${total}…`),
        );
        return {
          name: `${safeBaseName(file.name)}-inverted.pdf`,
          blob: bytesToBlob(bytes),
          meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
          note: 'Pages were rebuilt as inverted images, so text is no longer selectable. White backgrounds are now black — this copy is for dark-mode reading on screen, not for printing.',
        };
      }}
    >
      <Alert tone="warning">
        Inverting renders every page as an image and flips its colours: white backgrounds become
        black, so this copy is for dark-mode reading on screen. It is ink-heavy if printed — print
        your original instead. Text stops being selectable or searchable. Keep the original if you
        need editable text.
      </Alert>
    </SimplePdfTool>
  );
}
