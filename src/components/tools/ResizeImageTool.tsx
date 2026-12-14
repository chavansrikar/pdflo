'use client';

import { useState } from 'react';
import { Field, Input, RadioPill, SegmentedControl, Select } from '@/components/ui';
import { SimpleFileTool } from './SimpleFileTool';
import { formatBytes } from '@/lib/format';
import { convertedName, type ImageFormat } from '@/lib/image/convert';
import {
  resizeImageBlob,
  resizeImageToTargetBytes,
  type ResizeMode,
} from '@/lib/image/resize';
import type { FileItem } from '@/hooks/use-file-item';

const ACCEPT =
  'image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/svg+xml,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.svg,.gif,.bmp';

const EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.heic',
  '.heif',
  '.svg',
  '.gif',
  '.bmp',
];

const FORMAT_LABEL: Record<ImageFormat, string> = { png: 'PNG', jpg: 'JPG', webp: 'WebP' };

const MODE_LABEL: Record<ResizeMode, string> = {
  width: 'Width',
  height: 'Height',
  longest: 'Longest edge',
  percent: 'Percent',
};

const MODE_HINT: Record<ResizeMode, string> = {
  width: 'The width becomes this many pixels; height follows the aspect ratio.',
  height: 'The height becomes this many pixels; width follows the aspect ratio.',
  longest: 'The longer side becomes this many pixels; the other side follows.',
  percent: 'Scale the whole image. 50 gives half size; over 100 enlarges.',
};

/** UI mode: the pixel modes from `ResizeMode`, plus the exact-file-size mode. */
type UiMode = ResizeMode | 'target';

const KB = 1024;
const MIN_TARGET_KB = 10;
const MAX_TARGET_KB = 10000;

/** Sensible default output: keep the source format when it is one we save. */
function suggestedFormat(file: File): ImageFormat {
  const type = (file.type ?? '').toLowerCase();
  if (type === 'image/png' || /\.png$/i.test(file.name)) return 'png';
  if (type === 'image/webp' || /\.webp$/i.test(file.name)) return 'webp';
  if (type === 'image/svg+xml' || /\.svg$/i.test(file.name)) return 'png';
  if (type === 'image/gif' || /\.gif$/i.test(file.name)) return 'png';
  return 'jpg';
}

export function ResizeImageTool() {
  const [mode, setMode] = useState<UiMode>('longest');
  const [valueText, setValueText] = useState('1600');
  const [targetKbText, setTargetKbText] = useState('500');
  const [formatChoice, setFormatChoice] = useState<ImageFormat | null>(null);

  const value = Number(valueText);
  const valueValid = Number.isFinite(value) && value > 0;
  const targetKb = Number(targetKbText);
  const targetBytes = Math.round(targetKb * KB);
  const targetKbValid =
    Number.isFinite(targetKb) && targetKb >= MIN_TARGET_KB && targetKb <= MAX_TARGET_KB;
  const inputValid = mode === 'target' ? targetKbValid : valueValid;

  function resolveFormat(item: FileItem): ImageFormat {
    return formatChoice ?? suggestedFormat(item.file);
  }

  function chooseMode(next: UiMode) {
    setMode(next);
    // The exact-size mode has its own KB field, so switching to or from it
    // leaves the pixel/percent value untouched.
    if (next === 'target') return;
    // Keep the number in a sane range for the new unit without erasing a
    // value the user just typed for a pixel mode.
    if (next === 'percent' && value > 100) setValueText('50');
    if (next !== 'percent' && value <= 100) setValueText('1600');
  }

  return (
    <SimpleFileTool
      tool="resize-image"
      extensions={EXTENSIONS}
      accept={ACCEPT}
      dropTitle="Drop an image here"
      dropHint="JPG, PNG, WebP, AVIF, GIF, BMP, or SVG — HEIC where your browser can decode it. One image at a time."
      runLabel="Resize image"
      runNote="The aspect ratio is kept. Resizing runs locally in your browser; nothing is uploaded."
      disabled={!inputValid}
      onReset={() => setFormatChoice(null)}
      action={async (item, progress) => {
        const format = resolveFormat(item);
        if (mode === 'target') {
          // Original pixel dimensions: JPG/WebP then only step quality down,
          // while PNG (lossless) steps the dimensions down instead.
          const outcome = await resizeImageToTargetBytes(
            item.file,
            { mode: 'percent', value: 100 },
            format,
            targetBytes,
            (info) => progress(info.iteration, info.maxIterations),
          );
          const where =
            format === 'png'
              ? `at ${Math.round(outcome.qualityOrScale * 100)}% of the original dimensions`
              : `at ${Math.round(outcome.qualityOrScale * 100)}% quality`;
          return {
            name: convertedName(item.name, format),
            blob: outcome.blob,
            meta: `${FORMAT_LABEL[format]} · ${formatBytes(outcome.blob.size)} · target ${formatBytes(targetBytes)} · ${
              outcome.targetMet ? 'target met' : 'not met — smallest possible'
            }`,
            note: outcome.targetMet
              ? `Sized locally in your browser to fit ${formatBytes(targetBytes)}, ${where}.${format === 'jpg' ? ' JPG has no transparency, so transparent areas were filled white.' : ''}`
              : `This is the smallest possible result ${where} — it is still larger than the ${formatBytes(targetBytes)} target. Sized locally in your browser.${format === 'jpg' ? ' JPG has no transparency, so transparent areas were filled white.' : ''}`,
          };
        }
        const blob = await resizeImageBlob(item.file, { mode, value }, format);
        return {
          name: convertedName(item.name, format),
          blob,
          meta: `${FORMAT_LABEL[format]} · ${formatBytes(blob.size)}`,
          note:
            format === 'jpg'
              ? 'Sized locally in your browser. JPG has no transparency, so transparent areas were filled white.'
              : 'Sized locally in your browser.',
        };
      }}
    >
      {(item) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Resize by">
            <SegmentedControl label="Resize by">
              {(Object.keys(MODE_LABEL) as ResizeMode[]).map((option) => (
                <RadioPill
                  key={option}
                  name="resize-image-mode"
                  value={option}
                  checked={mode === option}
                  onChange={(next) => chooseMode(next as ResizeMode)}
                >
                  {MODE_LABEL[option]}
                </RadioPill>
              ))}
              <RadioPill
                name="resize-image-mode"
                value="target"
                checked={mode === 'target'}
                onChange={() => chooseMode('target')}
              >
                Exact size (KB)
              </RadioPill>
            </SegmentedControl>
          </Field>

          <Field
            label={
              mode === 'target'
                ? 'Target size (KB)'
                : mode === 'percent'
                  ? 'Scale (%)'
                  : 'Size (px)'
            }
            htmlFor="resize-image-value"
            hint={
              mode === 'target'
                ? targetKbValid
                  ? resolveFormat(item) === 'png'
                    ? 'PNG is lossless, so the dimensions shrink (to at most 20% of the original) until the file fits — or the smallest possible result is returned.'
                    : 'The original dimensions are kept; quality steps down until the file fits — or the smallest possible result is returned.'
                  : `Enter a target between ${MIN_TARGET_KB} KB and ${MAX_TARGET_KB.toLocaleString()} KB.`
                : valueValid
                  ? MODE_HINT[mode]
                  : 'Enter a number larger than 0.'
            }
          >
            <Input
              id="resize-image-value"
              type="number"
              inputMode="numeric"
              min={mode === 'target' ? MIN_TARGET_KB : 1}
              max={mode === 'target' ? MAX_TARGET_KB : undefined}
              step={1}
              value={mode === 'target' ? targetKbText : valueText}
              onChange={(event) =>
                mode === 'target'
                  ? setTargetKbText(event.target.value)
                  : setValueText(event.target.value)
              }
              aria-invalid={!inputValid}
            />
          </Field>

          <Field
            label="Save as"
            htmlFor="resize-image-format"
            hint="Starts with the format you dropped. JPG flattens transparency onto white."
          >
            <Select
              id="resize-image-format"
              value={resolveFormat(item)}
              onChange={(event) => setFormatChoice(event.target.value as ImageFormat)}
            >
              <option value="jpg">JPG</option>
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
            </Select>
          </Field>
        </div>
      )}
    </SimpleFileTool>
  );
}
