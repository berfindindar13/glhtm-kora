import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router';
import { HomePage } from './components/HomePage';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Icon,
  KoraLogoMark,
  type IconName,
} from './components/ui';
import { AuthProvider } from './features/auth/AuthProvider';
import { LoginPage } from './features/auth/LoginPage';
import { RequireRole } from './features/auth/RequireRole';
import { useAuth } from './features/auth/useAuth';
import { LibraryPage } from './features/library/LibraryPage';
import { WatchPage } from './features/library/WatchPage';
import { ModeratePage } from './features/moderation/ModeratePage';
import { DownloadsPage } from './features/offline/DownloadsPage';
import { OfflineBanner } from './features/offline/OfflineBanner';
import { usePwaInstall } from './features/offline/pwaInstall';
import { MyVideosPage } from './features/upload/MyVideosPage';
import { UploadPage } from './features/upload/UploadPage';
import { SUPPORTED_LOCALES } from './i18n';
import { useTheme } from './lib/theme';

interface NavItem {
  to: string;
  key: string;
  mobileKey?: string;
  icon: IconName;
  end: boolean;
}

/**
 * Temporary light surface wrapper for Round B routes so their existing
 * slate-on-white typography stays legible in Dark Mode until Round B redesign.
 */
function LegacyLightSurface({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-white p-4 text-slate-900 sm:p-6">
      {children}
    </div>
  );
}

function AppShell() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const {
    session,
    profile,
    profileError,
    profileMissing,
    role,
    isConfigured,
    signOut,
    refreshProfile,
  } = useAuth();

  const [accountOpen, setAccountOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  // Close account popover on route change.
  useEffect(() => {
    setAccountOpen(false);
  }, [location.pathname]);

  // Close account popover on outside click or Escape key.
  useEffect(() => {
    if (!accountOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountOpen]);

  const primaryNavItems: NavItem[] = [
    { to: '/', key: 'nav.home', icon: 'home', end: true },
    {
      to: '/library',
      key: 'nav.library',
      mobileKey: 'nav.libraryShort',
      icon: 'library',
      end: false,
    },
  ];

  // Downloads is public for signed-out users and students; hidden for teachers & moderators.
  if (!session || role === 'student') {
    primaryNavItems.push({
      to: '/downloads',
      key: 'nav.downloads',
      icon: 'download',
      end: false,
    });
  }
  if (role === 'teacher') {
    primaryNavItems.push({
      to: '/upload',
      key: 'nav.upload',
      icon: 'upload',
      end: false,
    });
    primaryNavItems.push({
      to: '/my-videos',
      key: 'nav.myVideos',
      icon: 'book',
      end: false,
    });
  }
  if (role === 'moderator') {
    primaryNavItems.push({
      to: '/moderate',
      key: 'nav.moderate',
      icon: 'shield',
      end: false,
    });
  }

  const displayName =
    profile?.display_name || session?.user.email || t('auth.unknownUser');

  const handleSignOut = async () => {
    setAccountOpen(false);
    await signOut();
    void navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <header className="sticky top-0 z-40 h-[var(--header-h)] border-b border-border bg-bg">
        <div className="mx-auto flex h-full max-w-[1100px] items-center justify-between gap-2 px-3 sm:px-6">
          {/* Brand + desktop navigation */}
          <div className="flex min-w-0 items-center gap-5">
            <Link
              to="/"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl text-ink"
            >
              <KoraLogoMark size={28} />
              <span className="text-lg font-extrabold tracking-tight">
                {t('app.name')}
              </span>
            </Link>

            <nav
              aria-label={t('nav.primaryAriaLabel')}
              className="hidden items-center gap-1 md:flex"
            >
              {primaryNavItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    [
                      'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl ps-3 pe-3 text-sm font-semibold transition-colors',
                      isActive
                        ? 'bg-raised text-accent'
                        : 'text-muted hover:bg-surface hover:text-ink',
                    ].join(' ')
                  }
                >
                  <Icon name={item.icon} size={16} />
                  <span>{t(item.key)}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Compact utilities: install (md+), language picker, theme toggle, account */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!isInstalled && canInstall && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void promptInstall()}
                className="hidden md:inline-flex"
              >
                <Icon name="download" size={15} />
                <span>{t('pwa.installButton')}</span>
              </Button>
            )}

            {/* Compact globe language select */}
            <div className="relative flex items-center">
              <Icon
                name="globe"
                size={15}
                className="pointer-events-none absolute start-2.5 text-muted"
              />
              <select
                id="language-picker"
                aria-label={t('language.label')}
                value={i18n.language}
                onChange={(event) => void i18n.changeLanguage(event.target.value)}
                className="min-h-11 max-w-[104px] appearance-none rounded-xl border border-border bg-surface ps-8 pe-6 text-xs font-semibold text-ink transition-colors hover:border-border-strong sm:max-w-[148px] sm:text-sm"
              >
                {SUPPORTED_LOCALES.map((locale) => (
                  <option
                    key={locale.code}
                    value={locale.code}
                    lang={locale.code}
                  >
                    {locale.nativeName}
                  </option>
                ))}
              </select>
              <Icon
                name="chevron-down"
                size={14}
                className="pointer-events-none absolute end-2 text-muted"
              />
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() => toggleTheme()}
              aria-label={
                isDark ? t('theme.switchToLight') : t('theme.switchToDark')
              }
              title={
                isDark ? t('theme.switchToLight') : t('theme.switchToDark')
              }
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-surface text-ink transition-colors hover:border-border-strong hover:bg-raised"
            >
              <Icon name={isDark ? 'sun' : 'moon'} size={18} />
            </button>

            {/* Account menu or Sign in */}
            {session ? (
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  aria-label={t('nav.accountMenuAriaLabel')}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface ps-2.5 pe-2.5 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-raised"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-on-accent">
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-24 truncate sm:inline">
                    {displayName}
                  </span>
                  <Icon name="chevron-down" size={14} className="text-muted" />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    className="absolute end-0 top-[calc(100%+0.5rem)] z-50 w-60 rounded-2xl border border-border bg-surface p-3 text-start shadow-lg"
                  >
                    <div className="space-y-1.5 border-b border-border pb-3">
                      <p className="truncate text-sm font-bold text-ink">
                        {displayName}
                      </p>
                      <Badge variant={role ? 'accent' : 'danger'}>
                        {role
                          ? t(`roles.${role}`)
                          : t('auth.profileMissingBadge')}
                      </Badge>
                    </div>
                    <div className="pt-2.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth
                        onClick={() => void handleSignOut()}
                      >
                        <Icon name="log-out" size={15} />
                        <span>{t('auth.signOut')}</span>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                aria-label={t('nav.login')}
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface ps-2.5 pe-2.5 text-xs font-semibold text-ink transition-colors hover:bg-raised sm:ps-3.5 sm:pe-3.5 sm:text-sm"
              >
                <Icon name="user" size={17} />
                <span className="hidden sm:inline">{t('nav.login')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <OfflineBanner />

      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-5 pb-24 sm:px-6 md:pt-7 md:pb-12">
        {!isConfigured && (
          <div className="mb-5">
            <Alert variant="warning">{t('auth.notConfiguredBody')}</Alert>
          </div>
        )}

        {session && (profileError || profileMissing) && (
          <div className="mb-5">
            <Alert
              variant="danger"
              actions={
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void refreshProfile()}
                  >
                    {t('library.retry')}
                  </Button>
                  <ButtonLink to="/downloads" variant="primary" size="sm">
                    {t('nav.downloads')}
                  </ButtonLink>
                </>
              }
            >
              {profileMissing
                ? t('auth.profileNotReady')
                : t('auth.profileLoadError')}
            </Alert>
          </div>
        )}

        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/watch/:id" element={<WatchPage />} />
          <Route
            path="/downloads"
            element={
              <LegacyLightSurface>
                <DownloadsPage />
              </LegacyLightSurface>
            }
          />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/upload"
            element={
              <RequireRole allowedRoles={['teacher']}>
                <LegacyLightSurface>
                  <UploadPage />
                </LegacyLightSurface>
              </RequireRole>
            }
          />
          <Route
            path="/my-videos"
            element={
              <RequireRole allowedRoles={['teacher']}>
                <LegacyLightSurface>
                  <MyVideosPage />
                </LegacyLightSurface>
              </RequireRole>
            }
          />
          <Route
            path="/moderate"
            element={
              <RequireRole allowedRoles={['moderator']}>
                <LegacyLightSurface>
                  <ModeratePage />
                </LegacyLightSurface>
              </RequireRole>
            }
          />
          <Route
            path="/moderate/:id"
            element={
              <RequireRole allowedRoles={['moderator']}>
                <LegacyLightSurface>
                  <ModeratePage />
                </LegacyLightSurface>
              </RequireRole>
            }
          />
        </Routes>
      </main>

      {/* Mobile fixed bottom navigation bar (< 768px), solid opaque surface */}
      <nav
        aria-label={t('nav.mobileAriaLabel')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div
          className="mx-auto grid max-w-[1100px] px-1"
          style={{
            gridTemplateColumns: `repeat(${primaryNavItems.length}, minmax(0, 1fr))`,
          }}
        >
          {primaryNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                [
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-semibold transition-colors',
                  isActive ? 'text-accent' : 'text-muted hover:text-ink',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={[
                      'flex h-7 w-11 items-center justify-center rounded-full',
                      isActive ? 'bg-accent-soft' : '',
                    ].join(' ')}
                  >
                    <Icon name={item.icon} size={19} />
                  </span>
                  <span className="max-w-full truncate">
                    {t(item.mobileKey ?? item.key)}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
