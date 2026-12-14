'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Alert, Button, Checkbox, Field, Input } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { PdfError } from '@/lib/pdf/errors';
import { protectPdf } from '@/lib/pdf/protect';

function passwordProblem(password: string, confirmation: string): string | null {
  if (!password) return 'Choose a password with at least 8 characters.';
  if (password.length < 8) return 'Use at least 8 characters for the password.';
  if (!password.trim()) return 'Include at least one character that is not a space.';
  if (!confirmation) return 'Re-enter the password to confirm it.';
  if (password !== confirmation) return 'The two passwords do not match.';
  return null;
}

export function ProtectTool() {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(true);
  const [allowModifying, setAllowModifying] = useState(true);
  const [allowAnnotating, setAllowAnnotating] = useState(true);

  const problem = passwordProblem(password, confirmation);
  const inputType = showPasswords ? 'text' : 'password';

  function resetOptions() {
    setPassword('');
    setConfirmation('');
    setOwnerPassword('');
    setShowPasswords(false);
    setAllowPrinting(true);
    setAllowCopying(true);
    setAllowModifying(true);
    setAllowAnnotating(true);
  }

  return (
    <SimplePdfTool
      tool="protect"
      batch
      runLabel="Protect PDFs"
      disabled={Boolean(problem)}
      onReset={resetOptions}
      runNote="AES-256 encryption runs in this tab. Permission settings are a request to the PDF reader, not a hard guarantee."
      action={async (file) => {
        if (problem) throw new PdfError(problem, 'invalid');
        const bytes = await protectPdf(
          { name: file.name, data: file.data },
          {
            userPassword: password,
            ownerPassword: ownerPassword.trim() ? ownerPassword : undefined,
            allowPrinting,
            allowCopying,
            allowModifying,
            allowAnnotating,
          },
        );
        return {
          name: `${safeBaseName(file.name)}-protected.pdf`,
          blob: bytesToBlob(bytes),
          meta: `AES-256 · ${formatBytes(bytes.byteLength)}`,
          note: 'Recipients need the password to open this file. Printing and copying limits are stored as PDF permissions; some readers ignore them, and screenshots are always possible.',
        };
      }}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-ink">Passwords</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={showPasswords}
            onClick={() => setShowPasswords((current) => !current)}
          >
            {showPasswords ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
            {showPasswords ? 'Hide passwords' : 'Show passwords'}
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Open password"
            htmlFor="protect-password"
            hint="At least 8 characters. Recipients need this to open the file."
          >
            <Input
              id="protect-password"
              type={inputType}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
          </Field>

          <Field label="Confirm password" htmlFor="protect-confirmation">
            <Input
              id="protect-confirmation"
              type={inputType}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="new-password"
              placeholder="Type it again"
            />
          </Field>
        </div>

        <Field
          label="Owner password (optional)"
          htmlFor="protect-owner-password"
          hint="Leave blank to use the open password. The owner password can change permissions in readers that enforce them."
        >
          <Input
            id="protect-owner-password"
            type={inputType}
            value={ownerPassword}
            onChange={(event) => setOwnerPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Same as the open password"
          />
        </Field>

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-ink">Allow recipients to</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Checkbox
              label="Print the document"
              checked={allowPrinting}
              onChange={(event) => setAllowPrinting(event.target.checked)}
            />
            <Checkbox
              label="Copy text and images"
              checked={allowCopying}
              onChange={(event) => setAllowCopying(event.target.checked)}
            />
            <Checkbox
              label="Edit the content"
              checked={allowModifying}
              onChange={(event) => setAllowModifying(event.target.checked)}
            />
            <Checkbox
              label="Add comments and annotations"
              checked={allowAnnotating}
              onChange={(event) => setAllowAnnotating(event.target.checked)}
            />
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">
            These flags are widely respected but not enforced by every reader. They cannot stop a
            screenshot or a camera.
          </p>
        </fieldset>

        {problem ? (
          <Alert tone={password || confirmation ? 'error' : 'info'}>{problem}</Alert>
        ) : null}
      </div>
    </SimplePdfTool>
  );
}
