import type { ReactNode } from 'react';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';

interface EmptyStateProps {
  icon: IconName;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actions,
  className = '',
}: EmptyStateProps) {
  return (
    <Card
      padding="lg"
      className={['flex flex-col items-start gap-4 sm:items-center sm:text-center', className]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-raised text-accent-ink">
        <Icon name={icon} size={22} />
      </div>
      <div className="max-w-md space-y-1.5">
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {description && (
          <p className="text-sm leading-relaxed text-muted">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">{actions}</div>
      )}
    </Card>
  );
}
