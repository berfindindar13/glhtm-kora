import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import type { UserRole } from '../../lib/database.types';
import { mapAuthErrorKey } from '../../lib/errorMessages';
import { useOnlineStatus } from '../offline/useOnlineStatus';
import type { SignUpRole } from './authContext';
import type { LoginRedirectState } from './RequireRole';
import { useAuth } from './useAuth';

type AuthMode = 'signin' | 'signup';

function getDefaultRouteForRole(role: UserRole | null | undefined): string {
  if (role === 'teacher') return '/my-videos';
  if (role === 'moderator') return '/moderate';
  return '/library';
}

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isOnline } = useOnlineStatus();
  const {
    session,
    profile,
    profileMissing,
    role,
    isConfigured,
    signIn,
    signUp,
    signOut,
  } = useAuth();

  const redirectState =
    (location.state as
      | (LoginRedirectState & {
          initialMode?: AuthMode;
          initialRole?: SignUpRole;
        })
      | null) ?? null;

  const [mode, setMode] = useState<AuthMode>(
    redirectState?.initialMode ?? 'signin',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [selectedRole, setSelectedRole] = useState<SignUpRole>(
    redirectState?.initialRole ?? 'student',
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (!isConfigured) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
        <h1 className="text-xl font-semibold text-amber-950">
          {t('auth.notConfiguredTitle')}
        </h1>
        <p className="mt-2 text-sm text-amber-900">
          {t('auth.notConfiguredBody')}
        </p>
        <div className="mt-4">
          <Link
            to="/downloads"
            className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            {t('nav.downloads')}
          </Link>
        </div>
      </section>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!isOnline) {
      setErrorMessage(t('offline.needsInternetLogin'));
      return;
    }

    setSubmitting(true);

    if (mode === 'signin') {
      const result = await signIn(email, password);
      setSubmitting(false);

      if (result.error) {
        console.error('Sign-in failed:', result.error);
        setErrorMessage(t(mapAuthErrorKey(result.error)));
        return;
      }

      const target =
        redirectState?.from && redirectState.from !== '/login'
          ? redirectState.from
          : getDefaultRouteForRole(result.role);
      void navigate(target, { replace: true });
      return;
    }

    const result = await signUp({
      email,
      password,
      displayName,
      role: selectedRole,
      preferredLanguage: i18n.language,
    });
    setSubmitting(false);

    if (result.error) {
      console.error('Sign-up failed:', result.error);
      setErrorMessage(t(mapAuthErrorKey(result.error)));
      return;
    }

    if (result.needsEmailConfirmation) {
      setInfoMessage(t('auth.checkEmailNotice'));
      return;
    }

    const target =
      redirectState?.from && redirectState.from !== '/login'
        ? redirectState.from
        : getDefaultRouteForRole(result.role);
    void navigate(target, { replace: true });
  };

  const handleSignOut = async () => {
    setErrorMessage(null);
    const result = await signOut();
    if (result.error) {
      console.error('Sign-out failed:', result.error);
      setErrorMessage(t(mapAuthErrorKey(result.error)));
    }
  };

  if (session) {
    return (
      <section className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-5 text-start shadow-xs">
        <h1 className="text-xl font-semibold text-slate-900">
          {t('auth.alreadySignedInTitle')}
        </h1>
        {profile ? (
          <p className="mt-2 text-sm text-slate-600">
            {t('auth.signedInAs', {
              name: profile.display_name,
              role: role ? t(`roles.${role}`) : '',
            })}
          </p>
        ) : (
          <p className="mt-2 text-sm text-rose-800">
            {profileMissing
              ? t('auth.profileNotReady')
              : t('auth.profileLoadError')}
          </p>
        )}

        {redirectState?.roleMismatch && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 ps-3 pe-3 py-2 text-xs text-amber-900">
            {t('auth.roleMismatchNotice')}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            to={getDefaultRouteForRole(role)}
            className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            {role === 'teacher'
              ? t('nav.myVideos')
              : role === 'moderator'
                ? t('nav.moderate')
                : t('nav.library')}
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="min-h-11 rounded-lg border border-slate-300 bg-white ps-4 pe-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('auth.signOut')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-5 text-start shadow-xs">
      <div className="flex gap-2 rounded-lg bg-slate-100 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          onClick={() => {
            setMode('signin');
            setErrorMessage(null);
            setInfoMessage(null);
          }}
          className={[
            'min-h-11 flex-1 rounded-md ps-3 pe-3 text-sm font-medium transition-colors',
            mode === 'signin'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900',
          ].join(' ')}
        >
          {t('auth.signInTab')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          onClick={() => {
            setMode('signup');
            setErrorMessage(null);
            setInfoMessage(null);
          }}
          className={[
            'min-h-11 flex-1 rounded-md ps-3 pe-3 text-sm font-medium transition-colors',
            mode === 'signup'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-700 hover:text-slate-900',
          ].join(' ')}
        >
          {t('auth.registerTab')}
        </button>
      </div>

      <h1 className="mt-4 text-xl font-semibold text-slate-900">
        {mode === 'signin' ? t('auth.signInTitle') : t('auth.registerTitle')}
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        {mode === 'signin'
          ? t('auth.signInSubtitle')
          : t('auth.registerSubtitle')}
      </p>

      {!isOnline && (
        <div
          role="alert"
          className="mt-3 space-y-2 rounded-lg border border-amber-200 bg-amber-50 ps-3 pe-3 py-2.5 text-xs text-amber-950"
        >
          <p>{t('offline.needsInternetLogin')}</p>
          <Link
            to="/downloads"
            className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-3.5 pe-3.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {t('nav.downloads')}
          </Link>
        </div>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 ps-3 pe-3 py-2 text-xs text-rose-800"
        >
          {errorMessage}
        </p>
      )}

      {infoMessage && (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 ps-3 pe-3 py-2 text-xs text-emerald-900">
          {infoMessage}
        </p>
      )}

      <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-4">
        {mode === 'signup' && (
          <div>
            <label
              htmlFor="auth-display-name"
              className="block text-sm font-medium text-slate-700"
            >
              {t('auth.displayNameLabel')}
            </label>
            <input
              id="auth-display-name"
              type="text"
              required
              autoComplete="name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder={t('auth.displayNamePlaceholder')}
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="auth-email"
            className="block text-sm font-medium text-slate-700"
          >
            {t('auth.emailLabel')}
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t('auth.emailPlaceholder')}
            className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="block text-sm font-medium text-slate-700"
          >
            {t('auth.passwordLabel')}
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={t('auth.passwordPlaceholder')}
            className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none"
          />
        </div>

        {mode === 'signup' && (
          <fieldset>
            <legend className="block text-sm font-medium text-slate-700">
              {t('auth.roleLabel')}
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['student', 'teacher'] as const).map((roleOption) => {
                const isSelected = selectedRole === roleOption;
                return (
                  <label
                    key={roleOption}
                    className={[
                      'flex min-h-11 cursor-pointer items-center justify-center rounded-lg border ps-3 pe-3 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-sky-600',
                      isSelected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={roleOption}
                      checked={isSelected}
                      onChange={() => setSelectedRole(roleOption)}
                      className="sr-only"
                    />
                    {t(`roles.${roleOption}`)}
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        <button
          type="submit"
          disabled={submitting || !isOnline}
          className="min-h-11 w-full rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting
            ? t('auth.submitting')
            : mode === 'signin'
              ? t('auth.signInButton')
              : t('auth.registerButton')}
        </button>
      </form>
    </section>
  );
}
