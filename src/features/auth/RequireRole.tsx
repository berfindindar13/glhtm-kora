import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';
import type { UserRole } from '../../lib/database.types';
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
  const { session, profile, profileError, profileMissing, role, loading } =
    useAuth();
  const location = useLocation();

  if (loading || (session && !profile && !profileError && !profileMissing)) {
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
    return (
      <section
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-start shadow-xs"
      >
        <p className="text-sm text-rose-900">
          {profileMissing
            ? t('auth.profileNotReady')
            : t('auth.profileLoadError', {
                error: profileError ?? 'UNKNOWN',
              })}
        </p>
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
