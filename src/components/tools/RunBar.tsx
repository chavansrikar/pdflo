'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui';

/**
 * Shared run action. On large screens the button is portalled into the tool's
 * right-hand action panel, like a conversion workspace. On small screens it
 * stays inline above the content so it is always reachable.
 */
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
  note?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setSlot(document.getElementById('tool-action-slot'));
  }, []);

  const button = (
    <Button
      type="button"
      variant="secondary"
      size="lg"
      loading={busy}
      disabled={disabled}
      onClick={onRun}
      className="w-full sm:w-auto sm:min-w-[190px]"
    >
      {!busy ? icon : null}
      {label}
    </Button>
  );

  return (
    <>
      <div className="sticky bottom-0 z-20 -mx-4 -mb-4 mt-6 border-t border-line bg-paper/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md sm:static sm:mx-0 sm:mb-0 sm:mt-5 sm:border-0 sm:bg-transparent sm:p-0 sm:pt-5 sm:backdrop-blur-none lg:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-ink-muted">
            {note ?? 'Unlimited tasks · always free · no ads · no account.'}
          </p>
          {button}
        </div>
      </div>

      {slot
        ? createPortal(
            <div className="hidden flex-col gap-3 lg:flex">
              <p className="text-xs leading-relaxed text-ink-muted">
                {note ?? 'Unlimited tasks · always free · no ads · no account.'}
              </p>
              {button}
            </div>,
            slot,
          )
        : null}
    </>
  );
}
