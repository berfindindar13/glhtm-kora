import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

function getRouteTitleKey(pathname: string): string | null {
  if (pathname === '/') return null;
  if (pathname === '/library') return 'routes.libraryTitle';
  if (pathname.startsWith('/watch/')) return 'routes.watchTitle';
  if (pathname === '/downloads') return 'routes.downloadsTitle';
  if (pathname === '/login') return 'routes.loginTitle';
  if (pathname === '/upload') return 'routes.uploadTitle';
  if (pathname === '/my-videos') return 'routes.myVideosTitle';
  if (pathname === '/moderate' || pathname.startsWith('/moderate/')) {
    return 'routes.moderateTitle';
  }
  return null;
}

export function usePageTitle() {
  const { pathname } = useLocation();
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const appName = t('app.name');
    const titleKey = getRouteTitleKey(pathname);
    document.title = titleKey
      ? `${t(titleKey)} — ${appName}`
      : `${appName} — ${t('app.tagline')}`;
  }, [pathname, t, i18n.language]);
}
