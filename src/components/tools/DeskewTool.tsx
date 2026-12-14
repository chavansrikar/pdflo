'use client';

import { useState } from 'react';
import { Alert, Field, Select } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { deskewPdf } from '@/lib/pdf/deskew';
import { SimplePdfTool } from './SimplePdfTool';

const MAX_ANGLE_OPTIONS = [5, 10, 15] as const;
const DPI_OPTIONS = [150, 200] as const;

type MaxAngle = (typeof MAX_ANGLE_OPTIONS)[number];
type Dpi = (typeof DPI_OPTIONS)[number];

function formatAngles(angles: readonly { page: number; angle: number }[]): string {
  if (!angles.length) return '';
  const parts = angles.map((entry) => {
    const sign = entry.angle > 0 ? '+' : '';
    return `p.${entry.page} ${sign}${entry.angle.toFixed(1)}°`;
  });
  const shown = parts.slice(0, 8).join(', ');
  const extra = parts.length > 8 ? `, +${parts.length - 8} more` : '';
  return `Corrections applied: ${shown}${extra}.`;
}

export function DeskewTool() {
  const [maxAngle, setMaxAngle] = useState<MaxAngle>(10);
  const [dpi, setDpi] = useState<Dpi>(200);
  const [working, setWorking] = useState(false);

  return (
    <SimplePdfTool
      tool="deskew-pdf"
      dropTitle="Drop one PDF here"
      dropHint="Straighten crooked scans page by page. Pages are measured, rotated, and rebuilt in this tab."
      runLabel="Deskew PDF"
      runNote="Each page is rendered, measured, and rebuilt as an image — text stops being selectable."
      disabled={working}
      action={async (file, progress) => {
        setWorking(true);
        try {
          const { bytes, angles } = await deskewPdf(
            file,
            { maxAngle, dpi },
            (done, total) => progress(done, total, `Deskewing page ${done} of ${total}…`),
          );
          return {
            name: `${safeBaseName(file.name)}-deskewed.pdf`,
            blob: bytesToBlob(bytes),
            meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
            note: `Pages were rebuilt as images at ${dpi} DPI, so text is no longer selectable or searchable. ${formatAngles(angles)}`,
          };
        } finally {
          setWorking(false);
        }
      }}
    >
      {() => (
        <>
          <fieldset disabled={working} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Largest skew to correct"
                htmlFor="deskew-max-angle"
                hint="Scans are usually out by a few degrees. 10° covers most feeds; 15° is for hand-placed pages."
              >
                <Select
                  id="deskew-max-angle"
                  value={maxAngle}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (value === 5 || value === 10 || value === 15) setMaxAngle(value);
                  }}
                >
                  <option value={5}>±5° — nearly straight</option>
                  <option value={10}>±10° — typical crooked scan</option>
                  <option value={15}>±15° — badly skewed</option>
                </Select>
              </Field>

              <Field
                label="Resolution"
                htmlFor="deskew-dpi"
                hint="Higher DPI keeps small print sharper and makes a larger file."
              >
                <Select
                  id="deskew-dpi"
                  value={dpi}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (value === 150 || value === 200) setDpi(value);
                  }}
                >
                  <option value={150}>150 DPI — smaller file</option>
                  <option value={200}>200 DPI — sharper</option>
                </Select>
              </Field>
            </div>
          </fieldset>

          <Alert tone="warning" className="mt-4">
            Deskewing renders every page as an image and rebuilds the PDF, so text stops being
            selectable or searchable and links stop working. Rotated pages gain a little white
            margin instead of being cropped. Keep the original if you need editable text — you
            can OCR the deskewed copy afterwards if it was a scan.
          </Alert>
        </>
      )}
    </SimplePdfTool>
  );
}
