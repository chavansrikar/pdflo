'use client';

import { useEffect, useState } from 'react';
import { FilePenLine } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Input, Select } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { friendlyError } from '@/lib/pdf/errors';
import { bytesToBlob } from '@/lib/pdf/download';
import { fillPdfForm, inspectFormFields, isFillableField, type FormFieldInfo } from '@/lib/pdf/forms';

export function FillFormsTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('fill-forms');
  const [fields, setFields] = useState<FormFieldInfo[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [flatten, setFlatten] = useState(true);
  const [reading, setReading] = useState(false);
  // Kept separate from "no fields": a failed inspection is an error the user
  // should see, not the same thing as a PDF that simply has no form.
  const [inspectError, setInspectError] = useState<string | null>(null);

  useEffect(() => {
    if (!single.file) {
      setFields([]);
      setValues({});
      setInspectError(null);
      return;
    }
    let cancelled = false;
    setReading(true);
    setInspectError(null);
    void inspectFormFields(single.file.data)
      .then((found) => {
        if (cancelled) return;
        setFields(found);
        setValues(
          Object.fromEntries(found.map((field) => [field.name, field.value])),
        );
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setFields([]);
        setInspectError(
          friendlyError(caught) === 'This PDF could not be read as a form.'
            ? 'These form fields could not be read. The PDF may be damaged or use a form format this tool cannot open.'
            : friendlyError(caught),
        );
      })
      .finally(() => {
        if (!cancelled) setReading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [single.file]);

  const fillableFields = fields.filter(isFillableField);
  const skippedFields = fields.filter((field) => !isFillableField(field));

  const errorMessage = error ?? single.fileError;

  function addFiles(files: File[]) {
    reset();
    void single.addFiles(files);
  }

  function startOver() {
    reset();
    single.clear();
  }

  async function fill() {
    if (!single.file || !fillableFields.length) return;
    const file = single.file;
    const skipped = skippedFields;
    single.setFileError(null);

    await run('fill-forms', async () => {
      const bytes = await fillPdfForm(file, values, flatten);
      const skippedNote = skipped.length
        ? ` ${skipped.length} ${skipped.length === 1 ? 'field was' : 'fields were'} not filled because they cannot be edited here (signature, button, or unsupported type): ${skipped.map((field) => field.name).join(', ')}.`
        : '';
      return {
        name: `${safeBaseName(file.name)}-filled.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${fillableFields.length} ${fillableFields.length === 1 ? 'field' : 'fields'} filled${skipped.length ? ` · ${skipped.length} skipped` : ''} · ${flatten ? 'flattened' : 'editable'} · ${formatBytes(bytes.byteLength)}`,
        note: skippedNote || undefined,
      };
    });
  }

  return (
    <Card className="p-4 sm:p-6" data-has-result={result ? 'true' : undefined}>
      {!single.file ? (
        <Dropzone
          onFiles={addFiles}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop a fillable PDF here"
          hint="We read AcroForm fields locally. Nothing is uploaded and the original file stays untouched."
          disabled={busy}
        />
      ) : (
        <div className="space-y-5">
          <FileList
            items={[
              {
                id: single.file.id,
                name: single.file.name,
                size: single.file.size,
                data: single.file.data,
                meta: `${single.file.pages} ${single.file.pages === 1 ? 'page' : 'pages'}`,
              },
            ]}
            onRemove={startOver}
            showOrder={false}
            disabled={busy}
            onReplace={(_id, next) => {
              reset();
              single.replace(next);
            }}
          />

          {reading ? (
            <p className="text-xs text-ink-muted" role="status">Reading form fields…</p>
          ) : null}

          {!reading && inspectError ? (
            <Alert tone="error">{inspectError}</Alert>
          ) : null}

          {!reading && !inspectError && fields.length ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink">
                {fillableFields.length} fillable {fillableFields.length === 1 ? 'field' : 'fields'} found
                {skippedFields.length
                  ? ` · ${skippedFields.length} not fillable`
                  : ''}
              </p>
              {fields.map((field) => (
                <Field key={field.name} label={field.name}>
                  {field.type === 'checkbox' ? (
                    <Checkbox
                      label="Checked"
                      checked={values[field.name] === 'true'}
                      onChange={(event) =>
                        setValues((current) => ({
                          ...current,
                          [field.name]: event.target.checked ? 'true' : 'false',
                        }))
                      }
                    />
                  ) : field.type === 'dropdown' ? (
                    <Select
                      value={values[field.name] ?? ''}
                      onChange={(event) =>
                        setValues((current) => ({ ...current, [field.name]: event.target.value }))
                      }
                      disabled={busy || !field.options?.length}
                      aria-label={field.name}
                    >
                      <option value="">Choose an option</option>
                      {(field.options ?? []).map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </Select>
                  ) : field.type === 'radio' ? (
                    field.options?.length ? (
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={field.name}>
                        {field.options.map((option) => (
                          <label
                            key={option}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-sm text-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-mint-500/40"
                          >
                            <input
                              type="radio"
                              name={field.name}
                              value={option}
                              checked={(values[field.name] ?? '') === option}
                              onChange={() =>
                                setValues((current) => ({ ...current, [field.name]: option }))
                              }
                              disabled={busy}
                              className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-mint-600"
                            />
                            {option}
                          </label>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-muted">Not fillable — this choice has no options.</p>
                    )
                  ) : field.type === 'signature' || field.type === 'button' || field.type === 'other' ? (
                    <div className="space-y-1">
                      <Input value="" disabled placeholder="Not fillable" aria-label={`${field.name} (not fillable)`} />
                      <p className="text-xs text-ink-muted">
                        Not fillable
                        {field.type === 'signature'
                          ? ' — signature fields cannot be filled in here'
                          : field.type === 'button'
                            ? ' — buttons cannot be filled in here'
                            : ' — this field type is not supported here'}
                        . It will be skipped.
                      </p>
                    </div>
                  ) : (
                    <Input
                      value={values[field.name] ?? ''}
                      onChange={(event) =>
                        setValues((current) => ({ ...current, [field.name]: event.target.value }))
                      }
                      placeholder="Enter a value"
                      disabled={busy}
                    />
                  )}
                </Field>
              ))}
              <Checkbox
                label="Flatten the filled copy"
                description="Make the answers permanent. Turn this off if you need the fields to stay editable."
                checked={flatten}
                onChange={(event) => setFlatten(event.target.checked)}
              />
            </div>
          ) : null}

          {!reading && !inspectError && !fields.length ? (
            <Alert tone="warning">
              No fillable AcroForm fields were found. Scanned forms and XFA forms cannot be filled
              here — try the Edit action on the file card instead.
            </Alert>
          ) : null}
        </div>
      )}

      {errorMessage ? (
        <Alert tone="error" className="mt-4">
          {errorMessage}
        </Alert>
      ) : null}

      {result ? <ResultPanel result={result} onReset={startOver} tool="fill-forms" /> : null}

      <RunBar
        label="Fill PDF form"
        onRun={fill}
        disabled={!single.file || reading || !fillableFields.length}
        busy={busy}
        icon={<FilePenLine className="h-4 w-4" aria-hidden="true" />}
        note="Filled locally with pdf-lib. Flattened copies cannot be edited again."
      />
    </Card>
  );
}
