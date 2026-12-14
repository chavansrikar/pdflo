'use client';

import { useState } from 'react';
import { Alert, Field, Input, Select } from '@/components/ui';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { batesLabel, stampBates, type BatesPosition } from '@/lib/pdf/bates';
import { SimplePdfTool } from './SimplePdfTool';

const POSITIONS: Array<{ value: BatesPosition; label: string }> = [
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
];

export function BatesTool() {
  const [start, setStart] = useState('1');
  const [padTo, setPadTo] = useState(6);
  const [prefix, setPrefix] = useState('BATES-');
  const [position, setPosition] = useState<BatesPosition>('bottom-right');
  const [fontSize, setFontSize] = useState(10);
  const [working, setWorking] = useState(false);

  const startNumber = Math.max(0, Math.round(Number(start) || 0));

  return (
    <SimplePdfTool
      tool="bates-numbering"
      dropTitle="Drop one PDF here"
      dropHint="Stamp sequential Bates numbers (for legal discovery productions) on every page, in order."
      runLabel="Stamp Bates numbers"
      runNote="Labels are drawn on top of each page; your original text stays selectable and searchable."
      disabled={working}
      action={async (file) => {
        setWorking(true);
        try {
          const bytes = await stampBates(file, {
            start: startNumber,
            padTo,
            prefix,
            position,
            fontSize,
          });
          const first = batesLabel(0, { start: startNumber, padTo, prefix });
          const last = batesLabel(Math.max(0, file.pages - 1), {
            start: startNumber,
            padTo,
            prefix,
          });
          return {
            name: `${safeBaseName(file.name)}-bates.pdf`,
            blob: bytesToBlob(bytes),
            meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
            note:
              file.pages > 1
                ? `Stamped ${first} to ${last}, one number per page in order. Original text is untouched.`
                : `Stamped ${first}. Original text is untouched.`,
          };
        } finally {
          setWorking(false);
        }
      }}
    >
      {(file) => (
        <>
          <fieldset disabled={working} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Start number"
                htmlFor="bates-start"
                hint="The counter stamped on page 1. Use a later number when this PDF continues an earlier production."
              >
                <Input
                  id="bates-start"
                  type="number"
                  min={0}
                  max={999999999}
                  value={start}
                  onChange={(event) => setStart(event.target.value)}
                  inputMode="numeric"
                />
              </Field>

              <Field
                label="Digits"
                htmlFor="bates-pad"
                hint="Zero-padding width. The counter widens past it instead of truncating."
              >
                <Select
                  id="bates-pad"
                  value={padTo}
                  onChange={(event) => setPadTo(Number(event.target.value))}
                >
                  <option value={4}>4 digits · 0001</option>
                  <option value={6}>6 digits · 000001</option>
                  <option value={8}>8 digits · 00000001</option>
                  <option value={10}>10 digits</option>
                </Select>
              </Field>

              <Field
                label="Prefix"
                htmlFor="bates-prefix"
                hint="Case name, firm initials, or a production label. Leave blank for numbers only."
              >
                <Input
                  id="bates-prefix"
                  value={prefix}
                  onChange={(event) => setPrefix(event.target.value)}
                  maxLength={24}
                  placeholder="BATES-"
                />
              </Field>

              <Field label="Position" htmlFor="bates-position" hint="Corner the stamp is drawn in.">
                <Select
                  id="bates-position"
                  value={position}
                  onChange={(event) => setPosition(event.target.value as BatesPosition)}
                >
                  {POSITIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label="Text size"
                htmlFor="bates-size"
                hint={`${fontSize} pt — small enough to sit in a margin without covering content.`}
              >
                <input
                  id="bates-size"
                  type="range"
                  min={8}
                  max={20}
                  step={1}
                  value={fontSize}
                  onChange={(event) => setFontSize(Number(event.target.value))}
                  className="w-full accent-mint-600"
                />
              </Field>
            </div>
          </fieldset>

          <Alert tone="info" className="mt-4">
            Labels increment by one per page:{' '}
            <span className="font-mono">
              {batesLabel(0, { start: startNumber, padTo, prefix })}
            </span>{' '}
            on page 1 through{' '}
            <span className="font-mono">
              {batesLabel(Math.max(0, file.pages - 1), { start: startNumber, padTo, prefix })}
            </span>{' '}
            on page {file.pages}. One PDF at a time — split a production into files first if you
            need separate ranges.
          </Alert>
        </>
      )}
    </SimplePdfTool>
  );
}
