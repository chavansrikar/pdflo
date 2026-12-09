'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Alert, Field, Input } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { formatBytes, safeBaseName } from '@/lib/format';
import { bytesToBlob } from '@/lib/pdf/download';
import { getPageCount } from '@/lib/pdf/io';
import { unlockPdf } from '@/lib/pdf/unlock';

export function UnlockTool() {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  return (
    <SimplePdfTool
      tool="unlock"
      runLabel="Unlock PDF"
      allowEncrypted
      onReset={() => {
        setPassword('');
        setShowPassword(false);
      }}
      runNote="A wrong password stops the run and refunds the task. The password is used only in this tab and is never stored."
      action={async (file) => {
        const bytes = await unlockPdf({ name: file.name, data: file.data }, password);
        const pages = await getPageCount(bytes);
        return {
          name: `${safeBaseName(file.name)}-unlocked.pdf`,
          blob: bytesToBlob(bytes),
          meta: `${pages} ${pages === 1 ? 'page' : 'pages'} · ${formatBytes(bytes.byteLength)}`,
          note: 'The result opens without a password. If the original had no open password, this is a clean re-saved copy.',
        };
      }}
    >
      <div className="space-y-4">
        <Field
          label="Password"
          htmlFor="unlock-password"
          hint="Leave blank if the file opens without a password but still has copying or printing restrictions."
        >
          <div className="relative">
            <Input
              id="unlock-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="Current PDF password"
              className="pr-12"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((current) => !current)}
              className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </Field>

        <Alert tone="info">
          A file with no open password still gets a clean, re-saved copy. Use this only on documents
          you own or have permission to modify.
        </Alert>
      </div>
    </SimplePdfTool>
  );
}
