interface ProgressBarProps {
  value: number;
  label?: string;
  tone?: 'accent' | 'success';
  className?: string;
}

export function ProgressBar({
  value,
  label,
  tone = 'accent',
  className = '',
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className={[
        'h-2.5 w-full overflow-hidden rounded-full bg-bg border border-border',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className={[
          'h-full rounded-full transition-[width] duration-150',
          tone === 'success' ? 'bg-success-ink' : 'bg-accent',
        ].join(' ')}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
