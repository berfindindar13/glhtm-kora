import { useTranslation } from 'react-i18next';
import { BrowserRouter, NavLink, Route, Routes, useParams } from 'react-router';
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

function WatchPlaceholder() {
  const { id } = useParams();
  return <PlaceholderPage titleKey="routes.watchTitle" detail={id ? `ID: ${id}` : undefined} />;
}

const NAV_ITEMS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/library', key: 'nav.library', end: false },
  { to: '/downloads', key: 'nav.downloads', end: false },
  { to: '/upload', key: 'nav.upload', end: false },
  { to: '/moderate', key: 'nav.moderate', end: false },
  { to: '/login', key: 'nav.login', end: false },
] as const;

function AppShell() {
  const { t, i18n } = useTranslation();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="text-start">
            <span className="text-lg font-bold tracking-tight text-slate-900">
              {t('app.name')}
            </span>
            <p className="text-xs text-slate-600">{t('app.tagline')}</p>
          </div>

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
        </div>

        <nav
          aria-label="Primary"
          className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4 pb-2"
        >
          {NAV_ITEMS.map((item) => (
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
        <p className="mb-4 rounded-lg border border-sky-200 bg-sky-50 ps-3 pe-3 py-2 text-start text-xs text-sky-900">
          {t('status.foundationNotice')}
        </p>

        <Routes>
          <Route path="/" element={<PlaceholderPage titleKey="routes.homeTitle" />} />
          <Route
            path="/library"
            element={<PlaceholderPage titleKey="routes.libraryTitle" />}
          />
          <Route path="/watch/:id" element={<WatchPlaceholder />} />
          <Route
            path="/login"
            element={<PlaceholderPage titleKey="routes.loginTitle" />}
          />
          <Route
            path="/upload"
            element={<PlaceholderPage titleKey="routes.uploadTitle" />}
          />
          <Route
            path="/moderate"
            element={<PlaceholderPage titleKey="routes.moderateTitle" />}
          />
          <Route
            path="/downloads"
            element={<PlaceholderPage titleKey="routes.downloadsTitle" />}
          />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
