'use client';

import { SimplePdfTool } from './SimplePdfTool';
import { bytesToBlob } from '@/lib/pdf/download';
import { bookletPdf } from '@/lib/pdf/booklet';
import { formatBytes, safeBaseName } from '@/lib/format';

export function BookletTool() {
  return (
    <SimplePdfTool
      tool="booklet-pdf"
      runLabel="Make booklet"
      runNote="Pages are imposed two-up for double-sided printing. Fold the printed sheets in half and staple on the fold — check “actual size / 100%” in your print dialog."
      action={async (file) => {
        const { bytes, sheets, paddedPages } = await bookletPdf({ name: file.name, data: file.data });
        return {
          name: `${safeBaseName(file.name)}-booklet.pdf`,
          blob: bytesToBlob(bytes),
          meta: `${sheets} double-sided sheet${sheets === 1 ? '' : 's'} · ${formatBytes(bytes.byteLength)}${paddedPages ? ` · ${paddedPages} blank padding page${paddedPages === 1 ? '' : 's'} added` : ''}`,
          note: 'Print double-sided, flip on the short edge (landscape sheets), then fold each sheet in half. Page size stays the same height; sheets are twice as wide.',
        };
      }}
    />
  );
}
