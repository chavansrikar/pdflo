'use client';

import { Field, Input, RadioPill, SegmentedControl } from '@/components/ui';
import { PAGE_SELECTION_LABELS, type PageSelectionMode } from '@/lib/pdf/page-selection';

const MODES: PageSelectionMode[] = ['all', 'first', 'last', 'odd', 'even', 'custom'];

export function PageRangeField({
  pageCount,
  mode,
  onModeChange,
  custom,
  onCustomChange,
  name,
  label = 'Pages',
  hint,
}: {
  pageCount: number;
  mode: PageSelectionMode;
  onModeChange: (mode: PageSelectionMode) => void;
  custom: string;
  onCustomChange: (value: string) => void;
  name: string;
  label?: string;
  hint?: string;
}) {
  return (
    <Field
      label={label}
      hint={
        hint ??
        (mode === 'custom'
          ? `Type pages or ranges, for example 1-3, 5, 8-. This PDF has ${pageCount} pages.`
          : `This PDF has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`)
      }
      htmlFor={mode === 'custom' ? `${name}-custom` : undefined}
    >
      <SegmentedControl label={label}>
        {MODES.map((option) => (
          <RadioPill
            key={option}
            name={name}
            value={option}
            checked={mode === option}
            onChange={(value) => onModeChange(value as PageSelectionMode)}
          >
            {PAGE_SELECTION_LABELS[option]}
          </RadioPill>
        ))}
      </SegmentedControl>
      {mode === 'custom' ? (
        <Input
          id={`${name}-custom`}
          value={custom}
          onChange={(event) => onCustomChange(event.target.value)}
          placeholder="1-3, 5, 8-"
          inputMode="numeric"
          autoComplete="off"
          className="mt-2"
        />
      ) : null}
    </Field>
  );
}
