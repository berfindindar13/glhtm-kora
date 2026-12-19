import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation } from 'react-router';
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
      <section className="rounded-xl border border-slate-200 bg-white p-5 text-start shadow-xs">
        <p className="text-sm text-slate-600">{t('auth.loadingSession')}</p>
      </section>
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
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
          <h1 className="text-base font-semibold text-amber-950">
            {t('offline.needsInternetTitle')}
          </h1>
          <p className="mt-1 text-sm text-amber-900">
            {t('offline.needsInternetBody')}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/downloads"
              className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
            >
              {t('nav.downloads')}
            </Link>
            <Link
              to="/library"
              className="inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white ps-4 pe-4 text-sm font-medium text-amber-950 hover:bg-amber-100"
            >
              {t('nav.library')}
            </Link>
          </div>
        </section>
      );
    }

    return (
      <section
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-start shadow-xs"
      >
        <p className="text-sm text-rose-900">
          {profileMissing
            ? t('auth.profileNotReady')
            : t('auth.profileLoadError')}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void refreshProfile()}
            className="min-h-11 rounded-lg bg-rose-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-rose-800"
          >
            {t('library.retry')}
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="min-h-11 rounded-lg border border-rose-300 bg-white ps-4 pe-4 text-sm font-medium text-rose-900 hover:bg-rose-100"
          >
            {t('auth.signOut')}
          </button>
          <Link
            to="/downloads"
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white ps-4 pe-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {t('nav.downloads')}
          </Link>
        </div>
      </section>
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
