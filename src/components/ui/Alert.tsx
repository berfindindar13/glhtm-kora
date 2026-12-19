import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger';

const VARIANT_CLASSES: Record<AlertVariant, string> = {
  info: 'border-info-border bg-info-bg text-info-ink',
  success: 'border-success-border bg-success-bg text-success-ink',
  warning: 'border-warning-border bg-warning-bg text-warning-ink',
  danger: 'border-danger-border bg-danger-bg text-danger-ink',
};

const VARIANT_ICONS: Record<AlertVariant, IconName> = {
  info: 'info',
  success: 'check-circle',
  warning: 'alert-triangle',
  danger: 'alert-triangle',
};

interface AlertProps {
  variant?: AlertVariant;
  icon?: IconName;
  title?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  role?: 'alert' | 'status';
  className?: string;
}

export function Alert({
  variant = 'info',
  icon,
  title,
  children,
  actions,
  role,
  className = '',
}: AlertProps) {
  const resolvedRole =
    role ?? (variant === 'danger' || variant === 'warning' ? 'alert' : 'status');

  return (
    <div
      role={resolvedRole}
      className={[
        'rounded-2xl border p-4 text-start text-sm',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-start gap-3">
        <Icon
          name={icon ?? VARIANT_ICONS[variant]}
          size={18}
          className="mt-0.5 shrink-0"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          {title && <p className="font-bold leading-snug">{title}</p>}
          {children && (
            <div className="text-xs leading-relaxed opacity-95 sm:text-sm">
              {children}
            </div>
          )}
          {actions && (
            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              {actions}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
