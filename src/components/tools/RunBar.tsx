'use client';

import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { useLicense } from '@/components/LicenseProvider';
import { Button } from '@/components/ui';

export function RunBar({
  label,
  onRun,
  disabled = false,
  busy = false,
  note,
  icon,
}: {
  label: string;
  onRun: () => void;
  disabled?: boolean;
  busy?: boolean;
  note?: ReactNode;
  icon?: ReactNode;
}) {
  const { pro, remaining, dailyLimit, openUpgrade } = useLicense();
  const blocked = !pro && remaining <= 0;

  const defaultNote = pro ? (
    'Pro plan · no daily task limit.'
  ) : (
    <>
      <strong className="font-medium text-ink-soft">{remaining}</strong> of {dailyLimit} free tasks left
      today. Resets at midnight.
    </>
  );

  return (
    <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs leading-relaxed text-ink-muted">{note ?? defaultNote}</p>
      <Button
        type="button"
        variant={blocked ? 'primary' : 'secondary'}
        size="lg"
        loading={busy}
        disabled={disabled && !blocked}
        onClick={blocked ? openUpgrade : onRun}
        className="w-full sm:w-auto sm:min-w-[190px]"
      >
        {!busy ? (
          blocked ? (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          ) : (
            icon
          )
        ) : null}
        {blocked ? 'Upgrade to continue' : label}
      </Button>
    </div>
  );
}
