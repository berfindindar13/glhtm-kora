import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';
import { Alert, Button, ButtonLink, Card, Skeleton } from '../../components/ui';
import type { UserRole } from '../../lib/database.types';
import { useOnlineStatus } from '../offline/useOnlineStatus';
import { useAuth } from './useAuth';

interface RequireRoleProps {
  allowedRoles?: readonly UserRole[];
  children: ReactNode;
}

export interface LoginRedirectState {
  from?: string;
  requiredRoles?: readonly UserRole[];
  roleMismatch?: boolean;
}

export function RequireRole({ allowedRoles, children }: RequireRoleProps) {
  const { t } = useTranslation();
  const { isOnline } = useOnlineStatus();
  const {
    session,
    profile,
    profileError,
    profileMissing,
    role,
    loading,
    refreshProfile,
    signOut,
  } = useAuth();
  const location = useLocation();

  if (
    loading ||
    (isOnline && session && !profile && !profileError && !profileMissing)
  ) {
    return (
      <Card padding="lg" className="space-y-3" aria-busy="true">
        <Skeleton className="h-5 w-48" />
        <p className="text-sm text-muted">{t('auth.loadingSession')}</p>
      </Card>
    );
  }

  if (!session) {
    const state: LoginRedirectState = {
      from: location.pathname,
      requiredRoles: allowedRoles,
    };
    return <Navigate to="/login" state={state} replace />;
  }

  if (!profile) {
    if (!isOnline && !profileError && !profileMissing) {
      return (
        <Alert
          variant="warning"
          icon="wifi-off"
          title={t('offline.needsInternetTitle')}
          actions={
            <>
              <ButtonLink to="/downloads" variant="primary" size="sm">
                {t('nav.downloads')}
              </ButtonLink>
              <ButtonLink to="/library" variant="secondary" size="sm">
                {t('nav.library')}
              </ButtonLink>
            </>
          }
        >
          {t('offline.needsInternetBody')}
        </Alert>
      );
    }

    return (
      <Alert
        variant="danger"
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void refreshProfile()}
            >
              {t('library.retry')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void signOut()}
            >
              {t('auth.signOut')}
            </Button>
            <ButtonLink to="/downloads" variant="ghost" size="sm">
              {t('nav.downloads')}
            </ButtonLink>
          </>
        }
      >
        {profileMissing
          ? t('auth.profileNotReady')
          : t('auth.profileLoadError')}
      </Alert>
    );
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    (!role || !allowedRoles.includes(role))
  ) {
    const state: LoginRedirectState = {
      from: location.pathname,
      requiredRoles: allowedRoles,
      roleMismatch: true,
    };
    return <Navigate to="/login" state={state} replace />;
  }

  return <>{children}</>;
}
