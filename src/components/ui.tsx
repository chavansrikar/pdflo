import Link from 'next/link';
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
} from 'lucide-react';
import { clamp, cx } from '@/lib/format';

/* -------------------------------------------------------------------------- */
/* Button                                                                     */
/* -------------------------------------------------------------------------- */

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'onDark' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const buttonBase =
  'inline-flex select-none items-center justify-center gap-2 rounded-xl font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-50';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-cream shadow-sm hover:bg-ink-soft active:bg-black',
  secondary: 'bg-mint-700 text-white shadow-sm hover:bg-mint-800 active:bg-mint-900',
  outline: 'border border-line bg-white text-ink hover:border-ink/25 hover:bg-cream',
  ghost: 'text-ink-soft hover:bg-ink/5 hover:text-ink',
  onDark: 'border border-white/20 bg-white/5 text-cream hover:bg-white/10 hover:text-white',
  danger: 'bg-rose-600 text-white shadow-sm hover:bg-rose-700',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-11 min-h-[44px] px-4 text-sm',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-12 px-6 text-base',
};

type CommonButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  className?: string;
  children: ReactNode;
};

type ButtonAsButton = CommonButtonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> & {
    href?: undefined;
  };

type ButtonAsLink = CommonButtonProps & {
  href: string;
  target?: string;
  rel?: string;
  onClick?: () => void;
  'aria-label'?: string;
};

export type ButtonProps = ButtonAsButton | ButtonAsLink;

export function Button(props: ButtonProps) {
  const { variant = 'primary', size = 'md', loading = false, className, children } = props;
  const classes = cx(buttonBase, buttonVariants[variant], buttonSizes[size], className);
  const content = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </>
  );

  if ('href' in props && props.href) {
    const { href, target, rel, onClick, 'aria-label': ariaLabel } = props;
    const external = /^(https?:|mailto:|tel:)/.test(href);
    if (external) {
      return (
        <a
          href={href}
          target={target}
          rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)}
          onClick={onClick}
          aria-label={ariaLabel}
          className={classes}
        >
          {content}
        </a>
      );
    }
    return (
      <Link href={href} target={target} onClick={onClick} aria-label={ariaLabel} className={classes}>
        {content}
      </Link>
    );
  }

  const {
    variant: _variant,
    size: _size,
    loading: _loading,
    className: _className,
    children: _children,
    ...buttonProps
  } = props;

  return (
    <button className={classes} aria-busy={loading || undefined} {...buttonProps}>
      {content}
    </button>
  );
}

export function IconButton({
  label,
  tone = 'neutral',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  tone?: 'neutral' | 'danger';
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-grid h-11 w-11 min-h-[44px] min-w-[44px] place-items-center rounded-lg text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-500 disabled:pointer-events-none disabled:opacity-30',
        tone === 'danger' && 'hover:bg-rose-50 hover:text-rose-600',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Surfaces                                                                   */
/* -------------------------------------------------------------------------- */

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('rounded-2xl border border-line bg-white shadow-card', className)} {...props}>
      {children}
    </div>
  );
}

export type BadgeTone = 'mint' | 'neutral' | 'amber' | 'rose' | 'outline' | 'ink';

const badgeTones: Record<BadgeTone, string> = {
  mint: 'border-mint-200 bg-mint-50 text-mint-800',
  neutral: 'border-line bg-cream text-ink-muted',
  amber: 'border-amber-100 bg-amber-50 text-amber-700',
  rose: 'border-rose-100 bg-rose-50 text-rose-700',
  outline: 'border-line bg-transparent text-ink-muted',
  ink: 'border-ink bg-ink text-cream',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Feedback                                                                   */
/* -------------------------------------------------------------------------- */

export type AlertTone = 'error' | 'info' | 'success' | 'warning';

const alertTones: Record<AlertTone, { wrap: string; icon: string; Icon: typeof Info }> = {
  error: { wrap: 'border-rose-100 bg-rose-50 text-rose-700', icon: 'text-rose-500', Icon: AlertCircle },
  info: { wrap: 'border-line bg-cream text-ink-soft', icon: 'text-ink-muted', Icon: Info },
  success: { wrap: 'border-mint-200 bg-mint-50 text-mint-800', icon: 'text-mint-600', Icon: CheckCircle2 },
  warning: { wrap: 'border-amber-100 bg-amber-50 text-amber-700', icon: 'text-amber-500', Icon: AlertTriangle },
};

export function Alert({
  tone = 'error',
  className,
  children,
}: {
  tone?: AlertTone;
  className?: string;
  children: ReactNode;
}) {
  const { wrap, icon, Icon } = alertTones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-relaxed', wrap, className)}
    >
      <Icon className={cx('mt-0.5 h-4 w-4 shrink-0', icon)} aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  const percent = clamp(value, 0, 100);
  return (
    <div>
      <div
        className="h-2 overflow-hidden rounded-full bg-mint-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-label={label ?? 'Progress'}
      >
        <div
          className="h-full rounded-full bg-mint-600 transition-[width] duration-300 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
      {label ? (
        <p className="mt-2 text-xs text-ink-muted" aria-live="polite">
          {label}
        </p>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Forms                                                                      */
/* -------------------------------------------------------------------------- */

export function Field({
  label,
  hint,
  htmlFor,
  className,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx('space-y-2', className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs leading-relaxed text-ink-muted">{hint}</p> : null}
    </div>
  );
}

const inputClasses =
  'w-full rounded-xl border border-line bg-white px-3.5 text-base text-ink placeholder:text-ink-muted/60 sm:text-[15px] shadow-inset transition-colors focus:border-mint-500 focus:outline-none focus:ring-2 focus:ring-mint-500/20 disabled:cursor-not-allowed disabled:bg-cream disabled:text-ink-muted';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(inputClasses, 'h-11', className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputClasses, 'h-11 cursor-pointer appearance-none pr-9', className)} {...props}>
      {children}
    </select>
  );
}

export function Checkbox({
  label,
  description,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  description?: string;
}) {
  return (
    <label className={cx('flex cursor-pointer items-start gap-3', className)}>
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-line accent-mint-600 focus:ring-mint-500"
        {...props}
      />
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">{description}</span> : null}
      </span>
    </label>
  );
}

/** Styled segmented control used for radio-card groups. */
export function SegmentedControl({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx('flex flex-wrap gap-2', className)} role="radiogroup" aria-label={label}>
      {children}
    </div>
  );
}

/** Radio styled as a pill. Keep the native input for keyboard + screen readers. */
export function RadioPill({
  name,
  value,
  checked,
  onChange,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cx(
        'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-mint-500 has-[:focus-visible]:ring-offset-2',
        checked
          ? 'border-mint-600 bg-mint-50 font-medium text-mint-800'
          : 'border-line bg-white text-ink-muted hover:border-ink/25 hover:text-ink',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-mint-600"
      />
      {children}
    </label>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cx('h-px w-full bg-line', className)} />;
}
