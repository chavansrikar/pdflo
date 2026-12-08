'use client';

import { useEffect, useRef, useState } from 'react';
import { ListChecks, Loader2 } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { Alert, Badge, Button, Card, Checkbox, Field, Input, Select } from '@/components/ui';
import { FileSummary } from './FileSummary';
import { ResultPanel } from './ResultPanel';
import { RunBar } from './RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { friendlyError } from '@/lib/pdf/errors';
import { bytesToBlob } from '@/lib/pdf/download';
import { fillFormFields, listFormFields, type FormField } from '@/lib/pdf/forms';

function initialValue(field: FormField): string | boolean {
  if (field.type === 'checkbox') return Boolean(field.value);
  return typeof field.value === 'string' ? field.value : '';
}

export function FillFormTool() {
  const single = useSinglePdf();
  const runner = useTaskRunner('fill-forms');
  const file = single.file;

  const [fields, setFields] = useState<FormField[] | null>(null);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [loadingFields, setLoadingFields] = useState(false);
  const [fieldsError, setFieldsError] = useState<string | null>(null);
  const [flatten, setFlatten] = useState(true);
  const generation = useRef(0);

  useEffect(() => {
    if (!file) {
      setFields(null);
      setValues({});
      setFieldsError(null);
      setLoadingFields(false);
      return;
    }

    const current = ++generation.current;
    setLoadingFields(true);
    setFieldsError(null);
    setFields(null);

    (async () => {
      try {
        const list = await listFormFields({ name: file.name, data: file.data });
        if (current !== generation.current) return;
        setFields(list);
        setValues(Object.fromEntries(list.map((field) => [field.name, initialValue(field)])));
      } catch (caught) {
        if (current === generation.current) setFieldsError(friendlyError(caught));
      } finally {
        if (current === generation.current) setLoadingFields(false);
      }
    })();

    return () => {
      generation.current += 1;
    };
  }, [file]);

  function resetAll() {
    runner.reset();
    single.clear();
    setFields(null);
    setValues({});
    setFieldsError(null);
  }

  function setValue(name: string, value: string | boolean) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function run() {
    if (!file || !fields) return;
    await runner.run('fill-forms', async () => {
      const bytes = await fillFormFields({ name: file.name, data: file.data }, values, { flatten });
      return {
        name: `${safeBaseName(file.name)}-filled.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${fields.length} ${fields.length === 1 ? 'field' : 'fields'} · ${formatBytes(bytes.byteLength)}`,
        note: flatten
          ? 'The filled fields were flattened into the page so they display everywhere.'
          : 'The fields stay editable in a PDF reader.',
      };
    });
  }

  const error = single.fileError ?? fieldsError;
  const fillable = fields?.filter((field) => field.type !== 'unknown') ?? [];

  return (
    <Card className="p-4 sm:p-6">
      {!file ? (
        <Dropzone
          onFiles={(files) => {
            runner.reset();
            void single.addFiles(files);
          }}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop a fillable PDF here"
          hint="AcroForm text boxes, checkboxes, radios, and menus are detected in your browser."
          disabled={runner.busy}
        />
      ) : (
        <FileSummary
          name={file.name}
          size={file.size}
          meta={`${file.pages} ${file.pages === 1 ? 'page' : 'pages'}`}
          onRemove={resetAll}
          disabled={runner.busy}
        />
      )}

      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      {file ? (
        <div className="mt-5 space-y-5">
          {loadingFields ? (
            <p className="flex items-center gap-2 text-sm text-ink-muted" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Looking for form fields…
            </p>
          ) : null}

          {fields && fields.length === 0 && !fieldsError ? (
            <Alert tone="warning">
              <strong className="font-medium">No fillable fields found.</strong> This PDF is flat, or
              it uses the older XFA format. Use Annotate to add a text note, or fill the form in the
              app that created it.
            </Alert>
          ) : null}

          {fillable.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-ink">
                  <ListChecks className="h-4 w-4 text-mint-700" aria-hidden="true" />
                  {fillable.length} {fillable.length === 1 ? 'field' : 'fields'} detected
                </p>
                <Badge tone="neutral">Nothing uploaded</Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {fillable.map((field, index) => {
                  const id = `form-field-${index}`;
                  if (field.type === 'checkbox') {
                    return (
                      <div key={`${field.name}-${index}`} className="rounded-xl border border-line bg-cream px-3.5 py-3">
                        <Checkbox
                          label={field.name}
                          checked={Boolean(values[field.name])}
                          onChange={(event) => setValue(field.name, event.target.checked)}
                          disabled={runner.busy}
                        />
                        {field.required ? <p className="mt-1 pl-7 text-xs text-ink-muted">Required</p> : null}
                      </div>
                    );
                  }

                  if (
                    field.type === 'radio' ||
                    field.type === 'dropdown' ||
                    field.type === 'optionlist'
                  ) {
                    return (
                      <Field key={`${field.name}-${index}`} label={field.name} htmlFor={id} hint={field.required ? 'Required' : undefined}>
                        <Select
                          id={id}
                          value={typeof values[field.name] === 'string' ? String(values[field.name]) : ''}
                          onChange={(event) => setValue(field.name, event.target.value)}
                          disabled={runner.busy}
                        >
                          <option value="">Choose an option</option>
                          {(field.options ?? []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    );
                  }

                  return (
                    <Field key={`${field.name}-${index}`} label={field.name} htmlFor={id} hint={field.required ? 'Required' : undefined}>
                      <Input
                        id={id}
                        value={typeof values[field.name] === 'string' ? String(values[field.name]) : ''}
                        onChange={(event) => setValue(field.name, event.target.value)}
                        disabled={runner.busy}
                        autoComplete="off"
                      />
                    </Field>
                  );
                })}
              </div>

              <Checkbox
                checked={flatten}
                onChange={(event) => setFlatten(event.target.checked)}
                label="Flatten after filling"
                description="Flattening makes the values visible in every viewer. Turn this off to keep the form editable."
              />
            </div>
          ) : null}

          {fields && fields.some((field) => field.type === 'unknown') ? (
            <p className="text-xs text-ink-muted">
              {fields.filter((field) => field.type === 'unknown').length} field
              {fields.filter((field) => field.type === 'unknown').length === 1 ? '' : 's'} use a
              type Sheaf cannot write to (such as a signature or barcode field). They are left
              untouched.
            </p>
          ) : null}

          {runner.error ? <Alert tone="error">{runner.error}</Alert> : null}
          {runner.result ? <ResultPanel result={runner.result} onReset={resetAll} tool="fill-forms" /> : null}

          <RunBar
            label="Fill PDF"
            onRun={run}
            disabled={!fields || fillable.length === 0}
            busy={runner.busy}
            note="Field values are written in this tab. The PDF is never uploaded."
          />
        </div>
      ) : null}
    </Card>
  );
}
