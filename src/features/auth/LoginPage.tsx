import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Field,
  Icon,
  Input,
  Logo,
  type IconName,
} from '../../components/ui';
import type { UserRole } from '../../lib/database.types';
import { mapAuthErrorKey } from '../../lib/errorMessages';
import { useOnlineStatus } from '../offline/useOnlineStatus';
import type { SignUpRole } from './authContext';
import type { LoginRedirectState } from './RequireRole';
import { useAuth } from './useAuth';

type AuthMode = 'signin' | 'signup';

interface FieldErrors {
  displayName?: string;
  email?: string;
  password?: string;
}

const ROLE_CARDS: readonly {
  id: SignUpRole;
  icon: IconName;
  descKey: string;
}[] = [
  {
    id: 'student',
    icon: 'graduation-cap',
    descKey: 'auth.roleStudentDesc',
  },
  {
    id: 'teacher',
    icon: 'upload',
    descKey: 'auth.roleTeacherDesc',
  },
];

function getDefaultRouteForRole(role: UserRole | null | undefined): string {
  if (role === 'teacher') return '/my-videos';
  if (role === 'moderator') return '/moderate';
  return '/library';
}

function normalizeRedirectPath(
  from: LoginRedirectState['from'],
): string | null {
  if (!from) return null;
  if (typeof from === 'string') {
    return from.startsWith('/') ? from : null;
  }
  if (
    typeof from === 'object' &&
    typeof from.pathname === 'string' &&
    from.pathname.startsWith('/')
  ) {
    return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`;
  }
  return null;
}

function isRouteAllowedForRole(
  path: string,
  role: UserRole | null | undefined,
): boolean {
  const pathname = path.split(/[?#]/)[0] || '/';
  if (pathname === '/login') return false;
  if (pathname === '/downloads' || pathname.startsWith('/downloads/')) {
    return role === 'student';
  }
  if (
    pathname === '/upload' ||
    pathname.startsWith('/upload/') ||
    pathname === '/my-videos' ||
    pathname.startsWith('/my-videos/')
  ) {
    return role === 'teacher';
  }
  if (pathname === '/moderate' || pathname.startsWith('/moderate/')) {
    return role === 'moderator';
  }
  return true;
}

function resolvePostLoginTarget(
  from: LoginRedirectState['from'],
  role: UserRole | null | undefined,
): string {
  const normalized = normalizeRedirectPath(from);
  if (normalized && isRouteAllowedForRole(normalized, role)) {
    return normalized;
  }
  return getDefaultRouteForRole(role);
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (!isConfigured) {
    return (
      <div className="mx-auto max-w-md py-2 sm:py-6">
        <Alert
          variant="warning"
          title={t('auth.notConfiguredTitle')}
          actions={
            <ButtonLink to="/library" variant="primary" size="sm">
              <Icon name="library" size={15} />
              <span>{t('nav.library')}</span>
            </ButtonLink>
          }
        >
          {t('auth.notConfiguredBody')}
        </Alert>
      </div>
    );
  }

  const validateFields = (): boolean => {
    const nextErrors: FieldErrors = {};

    if (mode === 'signup' && !displayName.trim()) {
      nextErrors.displayName = t('auth.displayNameRequired');
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = t('auth.errors.invalidEmail');
    }

    if (password.length < 6) {
      nextErrors.password = t('auth.errors.weakPassword');
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
    setFieldErrors({});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!isOnline) {
      setErrorMessage(t('offline.needsInternetLogin'));
      return;
    }

    if (!validateFields()) {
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

      const target = resolvePostLoginTarget(redirectState?.from, result.role);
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

    const target = resolvePostLoginTarget(redirectState?.from, result.role);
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
      <div className="mx-auto max-w-md py-2 sm:py-6">
        <Card padding="lg" className="space-y-5">
          <div className="flex items-center gap-3">
            <Logo variant="mark" size="md" />
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-ink">
                {t('auth.alreadySignedInTitle')}
              </h1>
              {role && (
                <Badge variant="accent" className="mt-1">
                  {t(`roles.${role}`)}
                </Badge>
              )}
            </div>
          </div>

          {profile ? (
            <p className="text-sm leading-relaxed text-muted">
              {t('auth.signedInAs', {
                name: profile.display_name,
                role: role ? t(`roles.${role}`) : '',
              })}
            </p>
          ) : (
            <Alert variant="danger">
              {profileMissing
                ? t('auth.profileNotReady')
                : t('auth.profileLoadError')}
            </Alert>
          )}

          {redirectState?.roleMismatch && (
            <Alert variant="warning">{t('auth.roleMismatchNotice')}</Alert>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <ButtonLink
              to={getDefaultRouteForRole(role)}
              variant="primary"
              size="md"
            >
              {role === 'teacher'
                ? t('nav.myVideos')
                : role === 'moderator'
                  ? t('nav.moderate')
                  : t('nav.library')}
            </ButtonLink>
            <Button
              variant="secondary"
              size="md"
              onClick={() => void handleSignOut()}
            >
              <Icon name="log-out" size={16} />
              <span>{t('auth.signOut')}</span>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-2 sm:py-6">
      <Card padding="lg" className="space-y-6">
        {/* Brand header */}
        <div className="flex items-center gap-3">
          <Logo variant="mark" size="md" />
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {mode === 'signin'
                ? t('auth.signInTitle')
                : t('auth.registerTitle')}
            </h1>
            <p className="mt-0.5 text-xs leading-relaxed text-muted sm:text-sm">
              {mode === 'signin'
                ? t('auth.signInSubtitle')
                : t('auth.registerSubtitle')}
            </p>
          </div>
        </div>

        {/* Segmented sign in / register switch */}
        <div
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-bg p-1"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={[
              'min-h-11 rounded-lg ps-3 pe-3 text-sm font-bold transition-colors',
              mode === 'signin'
                ? 'bg-accent text-on-accent'
                : 'text-muted hover:bg-raised hover:text-ink',
            ].join(' ')}
          >
            {t('auth.signInTab')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={[
              'min-h-11 rounded-lg ps-3 pe-3 text-sm font-bold transition-colors',
              mode === 'signup'
                ? 'bg-accent text-on-accent'
                : 'text-muted hover:bg-raised hover:text-ink',
            ].join(' ')}
          >
            {t('auth.registerTab')}
          </button>
        </div>

        {!isOnline && (
          <Alert
            variant="warning"
            icon="wifi-off"
            actions={
              <ButtonLink to="/library" variant="primary" size="sm">
                <Icon name="library" size={15} />
                <span>{t('nav.library')}</span>
              </ButtonLink>
            }
          >
            {t('offline.needsInternetLogin')}
          </Alert>
        )}

        {errorMessage && <Alert variant="danger">{errorMessage}</Alert>}

        {infoMessage && <Alert variant="success">{infoMessage}</Alert>}

        <form
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
          className="space-y-4"
        >
          {mode === 'signup' && (
            <Field
              label={t('auth.displayNameLabel')}
              htmlFor="auth-display-name"
              error={fieldErrors.displayName}
            >
              <Input
                id="auth-display-name"
                type="text"
                required
                autoComplete="name"
                value={displayName}
                invalid={Boolean(fieldErrors.displayName)}
                onChange={(event) => {
                  setDisplayName(event.target.value);
                  if (fieldErrors.displayName) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      displayName: undefined,
                    }));
                  }
                }}
                placeholder={t('auth.displayNamePlaceholder')}
              />
            </Field>
          )}

          <Field
            label={t('auth.emailLabel')}
            htmlFor="auth-email"
            error={fieldErrors.email}
          >
            <Input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              invalid={Boolean(fieldErrors.email)}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              placeholder={t('auth.emailPlaceholder')}
            />
          </Field>

          <Field
            label={t('auth.passwordLabel')}
            htmlFor="auth-password"
            error={fieldErrors.password}
          >
            <Input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={
                mode === 'signin' ? 'current-password' : 'new-password'
              }
              value={password}
              invalid={Boolean(fieldErrors.password)}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder={t('auth.passwordPlaceholder')}
            />
          </Field>

          {/* Role selection as two big selectable cards */}
          {mode === 'signup' && (
            <fieldset className="space-y-2 pt-1">
              <legend className="block text-sm font-semibold text-ink">
                {t('auth.roleLabel')}
              </legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {ROLE_CARDS.map((option) => {
                  const isSelected = selectedRole === option.id;
                  return (
                    <label
                      key={option.id}
                      className={[
                        'relative flex min-h-24 cursor-pointer flex-col justify-between gap-2 rounded-2xl border p-4 text-start transition-colors focus-within:ring-2 focus-within:ring-accent',
                        isSelected
                          ? 'border-accent bg-accent-soft text-ink'
                          : 'border-border-strong bg-bg text-ink hover:bg-raised',
                      ].join(' ')}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={option.id}
                        checked={isSelected}
                        onChange={() => setSelectedRole(option.id)}
                        className="sr-only"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={[
                            'flex h-9 w-9 items-center justify-center rounded-xl',
                            isSelected
                              ? 'bg-accent text-on-accent'
                              : 'bg-raised text-muted',
                          ].join(' ')}
                        >
                          <Icon name={option.icon} size={18} />
                        </span>
                        {isSelected && (
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent">
                            <Icon name="check" size={14} />
                          </span>
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <span className="block text-sm font-bold text-ink">
                          {t(`roles.${option.id}`)}
                        </span>
                        <span className="block text-xs leading-snug text-muted">
                          {t(option.descKey)}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={!isOnline}
            >
              {submitting
                ? t('auth.submitting')
                : mode === 'signin'
                  ? t('auth.signInButton')
                  : t('auth.registerButton')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
