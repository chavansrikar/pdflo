import { Cpu, Gauge, HardDrive, ShieldCheck } from 'lucide-react';
import { cx } from '@/lib/format';

/**
 * Shared promise shown on tool and result screens. It explains the model in
 * one place: the browser does the work on files from the user's own storage,
 * while PDFNest only supplies the processing logic and libraries.
 */
export function ProcessingNote({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cx(
        'rounded-xl border border-mint-200 bg-mint-50/70',
        compact ? 'p-3' : 'p-5 sm:p-6',
      )}
    >
      <div className="flex items-start gap-2.5">
        <ShieldCheck
          className={cx('mt-0.5 shrink-0 text-mint-700', compact ? 'h-4 w-4' : 'h-5 w-5')}
          aria-hidden="true"
        />
        <div>
          <h3 className={cx('font-semibold text-ink', compact ? 'text-[11px]' : 'text-sm')}>
            Secure. Private. In your control.
          </h3>
          <p
            className={cx(
              'mt-1 leading-relaxed text-ink-muted',
              compact ? 'text-[10px]' : 'text-xs',
            )}
          >
            Faster processing, conversion, and export from your own storage. We only provide the
            logic and libraries — your files are never uploaded or stored by us.
          </p>
        </div>
      </div>

      {!compact ? (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-mint-200/80 pt-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-medium text-ink-soft ring-1 ring-mint-200">
            <Gauge className="h-3 w-3 text-mint-700" aria-hidden="true" />
            Faster processing
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-medium text-ink-soft ring-1 ring-mint-200">
            <HardDrive className="h-3 w-3 text-mint-700" aria-hidden="true" />
            From your storage
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-medium text-ink-soft ring-1 ring-mint-200">
            <Cpu className="h-3 w-3 text-mint-700" aria-hidden="true" />
            Logic & libraries only
          </span>
        </div>
      ) : null}
    </div>
  );
}
