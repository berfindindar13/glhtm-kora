import { useTranslation } from 'react-i18next';
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
} from 'react-router';
import { AuthProvider } from './features/auth/AuthProvider';
import { LoginPage } from './features/auth/LoginPage';
import { RequireRole } from './features/auth/RequireRole';
import { useAuth } from './features/auth/useAuth';
import { LibraryPage } from './features/library/LibraryPage';
import { WatchPage } from './features/library/WatchPage';
import { ModeratePage } from './features/moderation/ModeratePage';
import { MyVideosPage } from './features/upload/MyVideosPage';
import { UploadPage } from './features/upload/UploadPage';
import { SUPPORTED_LOCALES } from './i18n';

interface PlaceholderPageProps {
  titleKey: string;
  detail?: string;
}

function PlaceholderPage({ titleKey, detail }: PlaceholderPageProps) {
  const { t } = useTranslation();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 text-start shadow-xs">
      <h1 className="text-xl font-semibold text-slate-900">{t(titleKey)}</h1>
      {detail && (
        <p className="mt-1 text-sm font-mono text-slate-500">{detail}</p>
      )}
      <p className="mt-2 text-sm text-slate-600">{t('routes.placeholder')}</p>
    </section>
  );
}

function HomePage() {
  const { t } = useTranslation();
  const { session } = useAuth();

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 text-start shadow-xs">
      <h1 className="text-xl font-semibold text-slate-900">
        {t('routes.homeTitle')}
      </h1>
      <p className="mt-2 text-sm text-slate-600">{t('app.tagline')}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          to="/library"
          className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
        >
          {t('nav.library')}
        </Link>
        {!session && (
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white ps-4 pe-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('nav.login')}
          </Link>
        )}
      </div>
    </section>
  );
}

interface NavItem {
  to: string;
  key: string;
  end: boolean;
}

function AppShell() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const {
    session,
    profile,
    profileError,
    profileMissing,
    role,
    isConfigured,
    signOut,
  } = useAuth();

  const navItems: NavItem[] = [
    { to: '/', key: 'nav.home', end: true },
    { to: '/library', key: 'nav.library', end: false },
  ];

  if (role === 'student') {
    navItems.push({ to: '/downloads', key: 'nav.downloads', end: false });
  }
  if (role === 'teacher') {
    navItems.push({ to: '/upload', key: 'nav.upload', end: false });
    navItems.push({ to: '/my-videos', key: 'nav.myVideos', end: false });
  }
  if (role === 'moderator') {
    navItems.push({ to: '/moderate', key: 'nav.moderate', end: false });
  }
  if (!session) {
    navItems.push({ to: '/login', key: 'nav.login', end: false });
  }

  const handleSignOut = async () => {
    await signOut();
    void navigate('/');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="text-start">
            <Link
              to="/"
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              {t('app.name')}
            </Link>
            <p className="text-xs text-slate-600">{t('app.tagline')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor="language-picker"
                className="text-xs font-medium text-slate-600"
              >
                {t('language.label')}
              </label>
              <select
                id="language-picker"
                value={i18n.language}
                onChange={(event) => void i18n.changeLanguage(event.target.value)}
                className="min-h-11 rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm font-medium text-slate-900"
              >
                {SUPPORTED_LOCALES.map((locale) => (
                  <option key={locale.code} value={locale.code}>
                    {locale.nativeName}
                  </option>
                ))}
              </select>
            </div>

            {session && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 ps-3 pe-2 py-1.5">
                <span className="max-w-32 truncate text-xs font-semibold text-slate-900">
                  {profile?.display_name ||
                    session.user.email ||
                    t('auth.unknownUser')}
                </span>
                <span className="rounded-full bg-slate-900 ps-2 pe-2 py-0.5 text-[11px] font-medium text-white">
                  {role ? t(`roles.${role}`) : t('auth.profileMissingBadge')}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="min-h-8 rounded-md border border-slate-300 bg-white ps-2.5 pe-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {t('auth.signOut')}
                </button>
              </div>
            )}
          </div>
        </div>

        <nav
          aria-label="Primary"
          className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4 pb-2"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                [
                  'min-h-10 shrink-0 rounded-lg ps-3 pe-3 flex items-center text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100',
                ].join(' ')
              }
            >
              {t(item.key)}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5">
        {!isConfigured && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 ps-3 pe-3 py-2 text-start text-xs text-amber-900">
            {t('auth.notConfiguredBody')}
          </p>
        )}

        {session && (profileError || profileMissing) && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 ps-3 pe-3 py-2 text-start text-xs text-rose-900"
          >
            {profileMissing
              ? t('auth.profileNotReady')
              : t('auth.profileLoadError', { error: profileError })}
          </p>
        )}

        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/watch/:id" element={<WatchPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/upload"
            element={
              <RequireRole allowedRoles={['teacher']}>
                <UploadPage />
              </RequireRole>
            }
          />
          <Route
            path="/my-videos"
            element={
              <RequireRole allowedRoles={['teacher']}>
                <MyVideosPage />
              </RequireRole>
            }
          />
          <Route
            path="/moderate"
            element={
              <RequireRole allowedRoles={['moderator']}>
                <ModeratePage />
              </RequireRole>
            }
          />
          <Route
            path="/moderate/:id"
            element={
              <RequireRole allowedRoles={['moderator']}>
                <ModeratePage />
              </RequireRole>
            }
          />
          <Route
            path="/downloads"
            element={
              <RequireRole allowedRoles={['student']}>
                <PlaceholderPage titleKey="routes.downloadsTitle" />
              </RequireRole>
            }
          />
        </Routes>
      </main>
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
