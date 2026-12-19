import type { HTMLAttributes, ReactNode } from 'react';

export type BadgeVariant =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'overlay';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-raised text-ink border border-border',
  accent: 'bg-accent text-on-accent border border-transparent font-bold',
  success: 'bg-success-bg text-success-ink border border-success-border',
  warning: 'bg-warning-bg text-warning-ink border border-warning-border',
  danger: 'bg-danger-bg text-danger-ink border border-danger-border',
  info: 'bg-info-bg text-info-ink border border-info-border',
  overlay: 'bg-[#111113]/90 text-[#f5f5f4] border border-white/15',
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  children: ReactNode;
}

export function Badge({
  variant = 'neutral',
  className = '',
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full ps-2.5 pe-2.5 py-0.5 text-xs font-semibold leading-5',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </span>
  );
}
