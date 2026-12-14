'use client';

import { useState } from 'react';
import { Alert, Field, Select } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { flattenPdf } from '@/lib/pdf/flatten';
import { SimplePdfTool } from './SimplePdfTool';

const DPI_OPTIONS = [110, 150, 220] as const;
const QUALITY_OPTIONS = [0.7, 0.8, 0.9] as const;

type Dpi = (typeof DPI_OPTIONS)[number];
type Quality = (typeof QUALITY_OPTIONS)[number];

export function FlattenTool() {
  const [dpi, setDpi] = useState<Dpi>(150);
  const [quality, setQuality] = useState<Quality>(0.8);
  const [working, setWorking] = useState(false);

  return (
    <SimplePdfTool
      tool="flatten"
      batch
      dropTitle="Drop PDFs here"
      dropHint="Turn every page into a single flat image. Forms, annotations, and layers are merged into the page. Add several PDFs to flatten them all as one ZIP."
      runLabel="Flatten PDFs"
      runNote="Every page is rasterized at the chosen DPI. Text and form fields become part of the image."
      disabled={working}
      action={async (file, progress) => {
        setWorking(true);
        try {
          const bytes = await flattenPdf(
            file,
            { dpi, quality },
            (done, total) => progress(done, total, `Flattening page ${done} of ${total}…`),
          );
          return {
            name: `${safeBaseName(file.name)}-flattened.pdf`,
            blob: bytesToBlob(bytes),
            meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
            note: `Rasterized at ${dpi} DPI. Text is no longer selectable or searchable, and forms are part of the page image.`,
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
                label="Resolution"
                htmlFor="flatten-dpi"
                hint="Higher DPI keeps more detail and makes a larger file."
              >
                <Select
                  id="flatten-dpi"
                  value={dpi}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (value === 110 || value === 150 || value === 220) setDpi(value);
                  }}
                >
                  <option value={110}>110 DPI — smaller file</option>
                  <option value={150}>150 DPI — balanced</option>
                  <option value={220}>220 DPI — sharpest</option>
                </Select>
              </Field>

              <Field
                label="JPEG quality"
                htmlFor="flatten-quality"
                hint="Lower quality makes a smaller file. Text is rasterized either way."
              >
                <Select
                  id="flatten-quality"
                  value={quality}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (value === 0.7 || value === 0.8 || value === 0.9) setQuality(value);
                  }}
                >
                  <option value={0.7}>0.7 — smaller</option>
                  <option value={0.8}>0.8 — balanced</option>
                  <option value={0.9}>0.9 — higher quality</option>
                </Select>
              </Field>
            </div>
          </fieldset>

          <Alert tone="warning" className="mt-4">
            Flattening renders every page as an image. Text stops being selectable or searchable,
            links stop working, and form fields become part of the image. Keep the original if you
            need editable text.
          </Alert>
        </>
      )}
    </SimplePdfTool>
  );
}
