'use client';

import { useState } from 'react';
import { Alert, Button, Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { createFormFields, type FormFieldSpec } from '@/lib/pdf/form-create';

const TEXT_WIDTH = '300';
const TEXT_HEIGHT = '24';
const CHECKBOX_SIZE = '16';

/** Suggests the next name after adding one: `fullName` → `fullName2`, `field1` → `field2`. */
function nextFieldName(name: string): string {
  const trimmed = name.trim();
  const match = /^(.*?)(\d+)$/.exec(trimmed);
  if (match) return `${match[1]}${Number(match[2]) + 1}`;
  return `${trimmed}2`;
}

export function CreateFormTool() {
  const [fields, setFields] = useState<FormFieldSpec[]>([]);
  const [draftType, setDraftType] = useState<FormFieldSpec['type']>('text');
  const [draftName, setDraftName] = useState('');
  const [draftPage, setDraftPage] = useState('1');
  const [draftX, setDraftX] = useState('72');
  const [draftY, setDraftY] = useState('700');
  const [draftWidth, setDraftWidth] = useState(TEXT_WIDTH);
  const [draftHeight, setDraftHeight] = useState(TEXT_HEIGHT);

  function resetDraft() {
    setDraftType('text');
    setDraftName('');
    setDraftPage('1');
    setDraftX('72');
    setDraftY('700');
    setDraftWidth(TEXT_WIDTH);
    setDraftHeight(TEXT_HEIGHT);
  }

  function resetAll() {
    setFields([]);
    resetDraft();
  }

  function chooseType(next: FormFieldSpec['type']) {
    setDraftType(next);
    // Keep the box a sane size when switching between the untouched defaults.
    if (next === 'checkbox' && draftWidth === TEXT_WIDTH && draftHeight === TEXT_HEIGHT) {
      setDraftWidth(CHECKBOX_SIZE);
      setDraftHeight(CHECKBOX_SIZE);
    } else if (next === 'text' && draftWidth === CHECKBOX_SIZE && draftHeight === CHECKBOX_SIZE) {
      setDraftWidth(TEXT_WIDTH);
      setDraftHeight(TEXT_HEIGHT);
    }
  }

  function addField(pageCount: number) {
    const page = Number(draftPage);
    const x = Number(draftX);
    const y = Number(draftY);
    const width = Number(draftWidth);
    const height = Number(draftHeight);
    if (
      !draftName.trim() ||
      !Number.isInteger(page) ||
      page < 1 ||
      (pageCount > 0 && page > pageCount) ||
      ![x, y, width, height].every(Number.isFinite) ||
      x < 0 ||
      y < 0 ||
      width <= 0 ||
      height <= 0
    ) {
      return;
    }
    setFields((current) => [
      ...current,
      { pageIndex: page - 1, x, y, width, height, type: draftType, name: draftName.trim() },
    ]);
    setDraftName(nextFieldName(draftName));
  }

  function removeField(index: number) {
    setFields((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  return (
    <SimplePdfTool
      tool="create-fillable-form"
      runLabel="Create fillable form"
      runNote="New fields stay editable AcroForm fields in the copy. Coordinates are points from the bottom-left corner."
      disabled={fields.length === 0}
      onReset={resetAll}
      action={async (file) => {
        if (!fields.length) {
          throw new RangeError('Add at least one field before creating the form.');
        }
        const snapshot = [...fields];
        const bytes = await createFormFields({ name: file.name, data: file.data }, snapshot);
        const pages = [...new Set(snapshot.map((field) => field.pageIndex + 1))].sort(
          (a, b) => a - b,
        );
        const pageLabel = pages.length === 1 ? `page ${pages[0]}` : `pages ${pages.join(', ')}`;
        return {
          name: `${safeBaseName(file.name)}-fillable-form.pdf`,
          blob: bytesToBlob(bytes),
          meta: `${snapshot.length} ${snapshot.length === 1 ? 'field' : 'fields'} added · ${pageLabel} · ${formatBytes(bytes.byteLength)}`,
          note: 'The new fields stay editable. Open the downloaded copy in a PDF reader to fill them in.',
        };
      }}
    >
      {(file) => {
        const pageNumber = Number(draftPage);
        const pageValid =
          Number.isInteger(pageNumber) &&
          pageNumber >= 1 &&
          (file.pages === 0 || pageNumber <= file.pages);
        const geometryValid =
          [draftX, draftY, draftWidth, draftHeight].every((value) => Number.isFinite(Number(value))) &&
          Number(draftX) >= 0 &&
          Number(draftY) >= 0 &&
          Number(draftWidth) > 0 &&
          Number(draftHeight) > 0;
        const canAdd = Boolean(draftName.trim()) && pageValid && geometryValid;

        return (
          <div className="space-y-4">
            <Field
              label="Field type"
              hint="Text fields take typed answers. Checkboxes are ticked or unticked."
            >
              <SegmentedControl label="Field type">
                <RadioPill
                  name="create-form-field-type"
                  value="text"
                  checked={draftType === 'text'}
                  onChange={(value) => chooseType(value as FormFieldSpec['type'])}
                >
                  Text
                </RadioPill>
                <RadioPill
                  name="create-form-field-type"
                  value="checkbox"
                  checked={draftType === 'checkbox'}
                  onChange={(value) => chooseType(value as FormFieldSpec['type'])}
                >
                  Checkbox
                </RadioPill>
              </SegmentedControl>
            </Field>

            <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
              <Field
                label="Field name"
                htmlFor="create-form-name"
                hint="The name readers and fill tools use for this field. Duplicates get a -2 suffix."
              >
                <Input
                  id="create-form-name"
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  placeholder="fullName"
                  maxLength={80}
                  autoComplete="off"
                />
              </Field>
              <Field
                label="Page number"
                htmlFor="create-form-page"
                hint={file.pages > 0 ? `This PDF has ${file.pages} ${file.pages === 1 ? 'page' : 'pages'}.` : undefined}
              >
                <Input
                  id="create-form-page"
                  type="number"
                  min={1}
                  max={file.pages > 0 ? file.pages : undefined}
                  step={1}
                  value={draftPage}
                  onChange={(event) => setDraftPage(event.target.value)}
                  inputMode="numeric"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="X (points)" htmlFor="create-form-x">
                <Input
                  id="create-form-x"
                  type="number"
                  min={0}
                  step="any"
                  value={draftX}
                  onChange={(event) => setDraftX(event.target.value)}
                  inputMode="decimal"
                />
              </Field>
              <Field label="Y (points)" htmlFor="create-form-y">
                <Input
                  id="create-form-y"
                  type="number"
                  min={0}
                  step="any"
                  value={draftY}
                  onChange={(event) => setDraftY(event.target.value)}
                  inputMode="decimal"
                />
              </Field>
              <Field label="Width (points)" htmlFor="create-form-width">
                <Input
                  id="create-form-width"
                  type="number"
                  min={0}
                  step="any"
                  value={draftWidth}
                  onChange={(event) => setDraftWidth(event.target.value)}
                  inputMode="decimal"
                />
              </Field>
              <Field label="Height (points)" htmlFor="create-form-height">
                <Input
                  id="create-form-height"
                  type="number"
                  min={0}
                  step="any"
                  value={draftHeight}
                  onChange={(event) => setDraftHeight(event.target.value)}
                  inputMode="decimal"
                />
              </Field>
            </div>

            <p className="text-xs leading-relaxed text-ink-muted">
              Coordinates are points (72 pt = 1 inch) from the bottom-left corner. A4 is about
              595 × 842 pt, so x 72, y 700 starts near the top of the page.
            </p>

            <div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => addField(file.pages)}
                disabled={!canAdd}
              >
                Add field
              </Button>
            </div>

            {fields.length ? (
              <ul className="max-h-48 space-y-2 overflow-auto rounded-xl border border-line bg-cream p-2">
                {fields.map((field, index) => (
                  <li
                    key={`${field.name}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm"
                  >
                    <span className="min-w-0 truncate text-ink-muted">
                      <span className="font-medium text-ink">{field.name}</span> ·{' '}
                      {field.type === 'text' ? 'Text' : 'Checkbox'} · page {field.pageIndex + 1} ·
                      x {field.x}, y {field.y}, {field.width}×{field.height} pt
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => removeField(index)}
                      aria-label={`Remove ${field.name}`}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <Alert tone="info">
                No fields yet. Set the type, name, page, and position, then choose “Add field” for
                each field you want to create.
              </Alert>
            )}
          </div>
        );
      }}
    </SimplePdfTool>
  );
}
