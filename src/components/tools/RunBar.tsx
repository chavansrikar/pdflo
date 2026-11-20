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
  const { pro, unlimited, creditsRemaining, remaining, dailyLimit, openUpgrade } = useLicense();
  const blocked = !pro && remaining <= 0;

  const defaultNote = pro ? (
    unlimited ? (
      'Pass active · unlimited tasks · no ads.'
    ) : (
      <>
        <strong className="font-medium text-ink-soft">{creditsRemaining}</strong> pass tasks left · they
        do not expire.
      </>
    )
  ) : (
    <>
      <strong className="font-medium text-ink-soft">{remaining}</strong> of {dailyLimit} free tasks left
      today. Resets at midnight.
    </>
  );

  return (
    <div className="sticky bottom-0 z-20 -mx-4 -mb-4 mt-6 border-t border-line bg-paper/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md sm:static sm:mx-0 sm:mb-0 sm:mt-5 sm:border-0 sm:bg-transparent sm:p-0 sm:pt-5 sm:backdrop-blur-none">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
          {blocked ? 'Get a pass to continue' : label}
        </Button>
      </div>
    </div>
  );
}
