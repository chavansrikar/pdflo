'use client';

import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card } from '@/components/ui';
import { Dropzone } from '@/components/Dropzone';
import { FileList } from '@/components/FileList';
import { useSinglePdf } from '@/hooks/use-pdf-files';
import { formatBytes, safeBaseName } from '@/lib/format';
import { downloadBytes } from '@/lib/pdf/download';
import { friendlyError } from '@/lib/pdf/errors';
import {
  inspectSignatures,
  signaturesToJson,
  type SignatureInfo,
} from '@/lib/pdf/signatures-inspect';
import { RunBar } from './RunBar';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-2 sm:grid-cols-[160px_1fr]">
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{value || '—'}</dd>
    </div>
  );
}

function formatSignedAt(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function SignatureCard({ signature }: { signature: SignatureInfo }) {
  return (
    <li className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 break-words text-base font-semibold text-ink">
          {signature.fieldName || 'Document signature'}
        </h3>
        {signature.coversWholeFile ? (
          <Badge tone="mint">Covers whole file</Badge>
        ) : (
          <Badge tone="amber">Partial coverage</Badge>
        )}
        {signature.signerCertificatePresent ? (
          <Badge tone="mint">Signature contents present</Badge>
        ) : (
          <Badge tone="rose">No signature contents</Badge>
        )}
        {signature.isDocMdp ? <Badge tone="ink">DocMDP</Badge> : null}
        {!signature.signed ? <Badge tone="neutral">Unsigned field</Badge> : null}
      </div>
      <dl className="mt-2 divide-y divide-line">
        <Row label="Filter" value={signature.filter ?? ''} />
        <Row label="SubFilter" value={signature.subFilter ?? ''} />
        <Row label="Signed" value={formatSignedAt(signature.signedAt)} />
        {signature.signerName ? <Row label="Signer name" value={signature.signerName} /> : null}
        {signature.reason ? <Row label="Reason" value={signature.reason} /> : null}
        {signature.location ? <Row label="Location" value={signature.location} /> : null}
        {signature.contactInfo ? (
          <Row label="Contact info" value={signature.contactInfo} />
        ) : null}
        <Row
          label="Byte range"
          value={signature.byteRange ? signature.byteRange.join(' · ') : ''}
        />
        <Row label="Contents size" value={formatBytes(signature.contentsLength)} />
      </dl>
    </li>
  );
}

export function SignatureInspectTool() {
  const single = useSinglePdf({ allowEncrypted: true });
  const [signatures, setSignatures] = useState<SignatureInfo[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const file = single.file;

  useEffect(() => {
    setSignatures(null);
    setError(null);
    setLoading(false);
  }, [file]);

  async function run() {
    if (!file || loading) return;
    setLoading(true);
    setError(null);
    try {
      setSignatures(await inspectSignatures({ name: file.name, data: file.data }));
    } catch (caught) {
      setSignatures(null);
      setError(friendlyError(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-4 sm:p-6">
      {!file ? (
        <Dropzone
          onFiles={(files) => void single.addFiles(files)}
          accept="application/pdf,.pdf"
          multiple={false}
          title="Drop one PDF here"
          hint="Check whether it carries digital signature fields, signing dates, and byte-range coverage — all locally, nothing uploaded."
        />
      ) : (
        <div className="space-y-5">
          <FileList
            items={[
              {
                id: file.id,
                name: file.name,
                size: file.size,
                data: file.data,
                meta:
                  file.pages > 0
                    ? `${file.pages} ${file.pages === 1 ? 'page' : 'pages'}`
                    : 'Encrypted PDF',
              },
            ]}
            onRemove={() => single.clear()}
            showOrder={false}
            onReplace={(_id, next) => single.replace(next)}
          />

          {single.fileError ? <Alert tone="error">{single.fileError}</Alert> : null}

          {loading ? (
            <p className="text-sm text-ink-muted" role="status">
              Inspecting signature fields…
            </p>
          ) : null}

          {error ? <Alert tone="error">{error}</Alert> : null}

          {signatures !== null && file ? (
            <div data-result-panel>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-ink">
                Digital signatures
              </h2>
              <Alert tone="info" className="mt-3">
                Presence and structure only — this does not check cryptographic validity. Whether
                a signature really proves who signed or that the file has not changed since
                signing needs a dedicated signature validator; text such as a signer name is
                whatever the file producer wrote.
              </Alert>

              {signatures.length === 0 ? (
                <Alert tone="warning" className="mt-3">
                  No digital signatures found — visual stamps, drawn scribbles, and typed names
                  are not digital signatures.
                </Alert>
              ) : (
                <ul className="mt-4 space-y-3">
                  {signatures.map((signature, index) => (
                    <SignatureCard
                      key={`${signature.fieldName}-${index}`}
                      signature={signature}
                    />
                  ))}
                </ul>
              )}

              <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="min-h-[44px]"
                  onClick={() =>
                    downloadBytes(
                      new TextEncoder().encode(signaturesToJson(file.name, signatures)),
                      `${safeBaseName(file.name)}-signatures.json`,
                      'application/json',
                    )
                  }
                >
                  Download JSON report
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {single.loadingFile ? (
        <p className="mt-3 text-xs text-ink-muted" role="status">
          Reading PDF…
        </p>
      ) : null}

      <RunBar
        label="Inspect signatures"
        onRun={() => void run()}
        disabled={!file || loading || single.loadingFile}
        busy={loading}
        note="Lists signature fields and byte-range coverage. Cryptographic validity is not checked."
      />
    </Card>
  );
}
