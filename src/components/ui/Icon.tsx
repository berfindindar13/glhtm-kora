import type { SVGProps } from 'react';

export type IconName =
  | 'home'
  | 'library'
  | 'download'
  | 'user'
  | 'upload'
  | 'shield'
  | 'globe'
  | 'check'
  | 'check-circle'
  | 'x'
  | 'play'
  | 'wifi-off'
  | 'sun'
  | 'moon'
  | 'trash'
  | 'clock'
  | 'language'
  | 'menu'
  | 'search'
  | 'arrow-start'
  | 'book'
  | 'smartphone'
  | 'map-pin'
  | 'graduation-cap'
  | 'alert-triangle'
  | 'info'
  | 'chevron-down'
  | 'log-out'
  | 'film'
  | 'image'
  | 'refresh';

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  name: IconName;
  size?: number;
}

export function Icon({
  name,
  size = 18,
  className = '',
  ...rest
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={['shrink-0', className].filter(Boolean).join(' ')}
      {...rest}
    >
      {renderIconPaths(name)}
    </svg>
  );
}

function renderIconPaths(name: IconName) {
  switch (name) {
    case 'home':
      return (
        <>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5" />
        </>
      );
    case 'library':
      return (
        <>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 21V5.5Z" />
          <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 1V5.5Z" />
        </>
      );
    case 'download':
      return (
        <>
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M4 19h16" />
        </>
      );
    case 'user':
      return (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </>
      );
    case 'upload':
      return (
        <>
          <path d="M12 15V3" />
          <path d="m7 8 5-5 5 5" />
          <path d="M4 19h16" />
        </>
      );
    case 'shield':
      return (
        <>
          <path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z" />
          <path d="m9.5 12 1.8 1.8 3.7-3.8" />
        </>
      );
    case 'globe':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a13 13 0 0 1 3.5 9A13 13 0 0 1 12 21a13 13 0 0 1-3.5-9A13 13 0 0 1 12 3Z" />
        </>
      );
    case 'check':
      return <path d="m5 12.5 4.5 4.5L19 7.5" />;
    case 'check-circle':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12.2 2.3 2.3 4.7-4.8" />
        </>
      );
    case 'x':
      return (
        <>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </>
      );
    case 'play':
      return <polygon points="7 4 20 12 7 20 7 4" fill="currentColor" stroke="none" />;
    case 'wifi-off':
      return (
        <>
          <path d="M2 2 22 22" />
          <path d="M8.5 16.5a5 5 0 0 1 7 0" />
          <path d="M5 13a10 10 0 0 1 4.3-2.5" />
          <path d="M15 10.6A10 10 0 0 1 19 13" />
          <path d="M2 9.5a15 15 0 0 1 4.2-2.7" />
          <path d="M11 6.1A15 15 0 0 1 22 9.5" />
          <circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none" />
        </>
      );
    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" />
          <path d="M12 20v2" />
          <path d="m4.9 4.9 1.4 1.4" />
          <path d="m17.7 17.7 1.4 1.4" />
          <path d="M2 12h2" />
          <path d="M20 12h2" />
          <path d="m6.3 17.7-1.4 1.4" />
          <path d="m19.1 4.9-1.4 1.4" />
        </>
      );
    case 'moon':
      return <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11Z" />;
    case 'trash':
      return (
        <>
          <path d="M4 7h16" />
          <path d="M9 7V4h6v3" />
          <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
        </>
      );
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      );
    case 'language':
      return (
        <>
          <path d="m4 7 6 0" />
          <path d="M7 4v3" />
          <path d="M5 17c2.5-1.5 4.2-4.2 5-8" />
          <path d="M6 10c1 2.2 2.4 4.2 4.5 5.5" />
          <path d="m13 19 3.5-9L20 19" />
          <path d="M14.3 16h4.4" />
        </>
      );
    case 'menu':
      return (
        <>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.8-3.8" />
        </>
      );
    case 'arrow-start':
      return (
        <>
          <path d="M19 12H5" />
          <path d="m11 6-6 6 6 6" />
        </>
      );
    case 'book':
      return (
        <>
          <path d="M5 4h11a3 3 0 0 1 3 3v13H7a2 2 0 0 1-2-2V4Z" />
          <path d="M5 17h14" />
        </>
      );
    case 'smartphone':
      return (
        <>
          <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
          <path d="M11 18h2" />
        </>
      );
    case 'map-pin':
      return (
        <>
          <path d="M12 21s-6.5-5.5-6.5-11a6.5 6.5 0 1 1 13 0c0 5.5-6.5 11-6.5 11Z" />
          <circle cx="12" cy="10" r="2.5" />
        </>
      );
    case 'graduation-cap':
      return (
        <>
          <path d="M2 10 12 5l10 5-10 5-10-5Z" />
          <path d="M6 12v4.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V12" />
          <path d="M22 10v5" />
        </>
      );
    case 'alert-triangle':
      return (
        <>
          <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          <path d="M12 9v4.5" />
          <circle cx="12" cy="17" r="1" fill="currentColor" stroke="none" />
        </>
      );
    case 'info':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5" />
          <circle cx="12" cy="8" r="1" fill="currentColor" stroke="none" />
        </>
      );
    case 'chevron-down':
      return <path d="m6 9 6 6 6-6" />;
    case 'log-out':
      return (
        <>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5" />
          <path d="M21 12H9" />
        </>
      );
    case 'film':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M7 4v16" />
          <path d="M17 4v16" />
          <path d="M3 9h4" />
          <path d="M3 15h4" />
          <path d="M17 9h4" />
          <path d="M17 15h4" />
        </>
      );
    case 'image':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="m21 16-5.2-5.2a1.5 1.5 0 0 0-2.1 0L6 18.5" />
        </>
      );
    case 'refresh':
      return (
        <>
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </>
      );
  }
}

export function KoraLogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path
        d="M10 8.5v15M10 16l8.5-7.5M14.2 12.6 22 23.5"
        stroke="var(--on-accent)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
