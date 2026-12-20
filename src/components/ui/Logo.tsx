import { useTranslation } from 'react-i18next';

export type LogoVariant = 'mark' | 'full';
export type LogoSize = 'sm' | 'md' | 'lg';

const SIZE_PX: Record<LogoSize, number> = {
  sm: 32,
  md: 40,
  lg: 48,
};

interface LogoProps {
  variant?: LogoVariant;
  size?: LogoSize;
  alt?: string;
  className?: string;
}

export function Logo({
  variant = 'mark',
  size = 'sm',
  alt,
  className = '',
}: LogoProps) {
  const { t } = useTranslation();
  const px = SIZE_PX[size];
  const appName = t('app.name');
  // In "full" variant, adjacent text provides the accessible name so img alt is empty.
  const imgAlt = alt ?? (variant === 'full' ? '' : appName);

  const picture = (
    <picture className="inline-flex shrink-0">
      <source
        type="image/webp"
        srcSet="/brand/logo-64.webp 1x, /brand/logo-128.webp 2x"
      />
      <img
        src="/brand/logo-128.png"
        width={px}
        height={px}
        alt={imgAlt}
        decoding="async"
        className="block shrink-0 rounded-full object-contain ring-1 ring-border/70"
      />
    </picture>
  );

  if (variant === 'mark') {
    return (
      <span
        className={['inline-flex shrink-0 items-center', className]
          .filter(Boolean)
          .join(' ')}
      >
        {picture}
      </span>
    );
  }

  return (
    <span
      className={['inline-flex shrink-0 items-center gap-2', className]
        .filter(Boolean)
        .join(' ')}
    >
      {picture}
      <span className="text-lg font-extrabold tracking-tight text-ink">
        {appName}
      </span>
    </span>
  );
}
