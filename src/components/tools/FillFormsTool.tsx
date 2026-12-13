'use client';

import { useEffect, useState } from 'react';
import { FilePenLine } from 'lucide-react';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { Alert, Card, Checkbox, Field, Input } from '@/components/ui';
import { ResultPanel } from '@/components/tools/ResultPanel';
import { RunBar } from '@/components/tools/RunBar';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { useTaskRunner } from '@/hooks/use-task-runner';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { fillPdfForm, inspectFormFields, type FormFieldInfo } from '@/lib/pdf/forms';

export function FillFormsTool() {
  const single = useSinglePdf();
  const { busy, error, result, run, reset } = useTaskRunner('fill-forms');
  const [fields, setFields] = useState<FormFieldInfo[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [flatten, setFlatten] = useState(true);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    if (!single.file) {
      setFields([]);
      setValues({});
      return;
    }
    let cancelled = false;
    setReading(true);
    void inspectFormFields(single.file.data)
      .then((found) => {
        if (cancelled) return;
        setFields(found);
        setValues(
          Object.fromEntries(found.map((field) => [field.name, field.value])),
        );
      })
      .catch(() => {
        if (!cancelled) setFields([]);
      })
      .finally(() => {
        if (!cancelled) setReading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [single.file]);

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
    if (!single.file || !fields.length) return;
    const file = single.file;
    single.setFileError(null);

    await run('fill-forms', async () => {
      const bytes = await fillPdfForm(file, values, flatten);
      return {
        name: `${safeBaseName(file.name)}-filled.pdf`,
        blob: bytesToBlob(bytes),
        meta: `${fields.length} ${fields.length === 1 ? 'field' : 'fields'} · ${flatten ? 'flattened' : 'editable'} · ${formatBytes(bytes.byteLength)}`,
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

          {!reading && fields.length ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink">{fields.length} fillable fields found</p>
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
                  ) : field.type === 'dropdown' || field.type === 'radio' ? (
                    <Input
                      value={values[field.name] ?? ''}
                      onChange={(event) =>
                        setValues((current) => ({ ...current, [field.name]: event.target.value }))
                      }
                      placeholder="Choose an option"
                      disabled={busy}
                    />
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

          {!reading && !fields.length ? (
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
        disabled={!single.file || reading || !fields.length}
        busy={busy}
        icon={<FilePenLine className="h-4 w-4" aria-hidden="true" />}
        note="Filled locally with pdf-lib. Flattened copies cannot be edited again."
      />
    </Card>
  );
}
