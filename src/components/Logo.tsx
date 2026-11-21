import { cx } from '@/lib/format';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="sheaf PDF Nest">
      <rect width="32" height="32" rx="9" fill="#178A60" />
      <path
        d="M10.5 7.5h7.2l4.8 4.8v10.2a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2V9.5a2 2 0 0 1 2-2Z"
        fill="#FBFAF5"
      />
      <path d="M17.7 7.5v4.8h4.8" fill="none" stroke="#178A60" strokeWidth="1.5" strokeLinejoin="round" />
      <path
        d="M12.8 16.2h6.4M12.8 19.2h4.6"
        stroke="#178A60"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <LogoMark className={cx('h-8 w-8 shrink-0', markClassName)} />
      <span className="font-display text-[23px] font-semibold leading-none tracking-tight text-ink">
        <span className="text-mint-700">sheaf</span>
        <span className="mx-1 text-ink-muted">-</span>
        PDF Nest
      </span>
    </span>
  );
}
