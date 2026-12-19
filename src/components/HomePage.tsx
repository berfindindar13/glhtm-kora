import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useAuth } from '../features/auth/useAuth';
import { usePwaInstall } from '../features/offline/pwaInstall';

const SERVED_CARDS = [
  {
    id: 'noInternet',
    titleKey: 'home.cards.noInternetTitle',
    bodyKey: 'home.cards.noInternetBody',
  },
  {
    id: 'rural',
    titleKey: 'home.cards.ruralTitle',
    bodyKey: 'home.cards.ruralBody',
  },
  {
    id: 'language',
    titleKey: 'home.cards.languageTitle',
    bodyKey: 'home.cards.languageBody',
  },
  {
    id: 'lowEndPhone',
    titleKey: 'home.cards.lowEndPhoneTitle',
    bodyKey: 'home.cards.lowEndPhoneBody',
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    number: '1',
    titleKey: 'home.steps.uploadTitle',
    bodyKey: 'home.steps.uploadBody',
  },
  {
    number: '2',
    titleKey: 'home.steps.approveTitle',
    bodyKey: 'home.steps.approveBody',
  },
  {
    number: '3',
    titleKey: 'home.steps.learnOfflineTitle',
    bodyKey: 'home.steps.learnOfflineBody',
  },
] as const;

export function HomePage() {
  const { t } = useTranslation();
  const { session, role } = useAuth();
  const { canInstall, isInstalled, isIosSafari, isOfflineReady, promptInstall } =
    usePwaInstall();

  const showDownloads = !session || role === 'student';

  return (
    <div className="space-y-6 text-start">
      {/* Hero */}
      <section className="rounded-2xl bg-slate-900 p-5 text-white shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t('app.name')}
          </h1>

          {isOfflineReady && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 ps-3 pe-3 py-1 text-xs font-medium text-emerald-200"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-emerald-400"
              />
              {t('pwa.offlineReady')}
            </span>
          )}
        </div>

        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
          {t('home.heroSubtitle')}
        </p>

        {!isInstalled && canInstall && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-sky-400 ps-4 pe-4 text-sm font-semibold text-slate-950 hover:bg-sky-300"
            >
              {t('pwa.installButton')}
            </button>
          </div>
        )}

        {!isInstalled && !canInstall && isIosSafari && (
          <p className="mt-4 rounded-lg border border-slate-700 bg-slate-800/80 ps-3 pe-3 py-2 text-xs text-slate-200">
            {t('pwa.iosHint')}
          </p>
        )}
      </section>

      {/* Who is left out? — 4 cards */}
      <section aria-labelledby="home-who-heading" className="space-y-3">
        <h2
          id="home-who-heading"
          className="text-base font-semibold text-slate-900 sm:text-lg"
        >
          {t('home.whoIsLeftOutTitle')}
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SERVED_CARDS.map((card) => (
            <article
              key={card.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <h3 className="text-sm font-semibold text-slate-900">
                {t(card.titleKey)}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                {t(card.bodyKey)}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Three primary actions */}
      <section aria-label={t('home.actionsAriaLabel')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            to="/library"
            className="flex min-h-12 items-center justify-center rounded-xl bg-slate-900 ps-4 pe-4 py-3 text-center text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800"
          >
            {t('home.actions.browseLibrary')}
          </Link>

          {showDownloads && (
            <Link
              to="/downloads"
              className="flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white ps-4 pe-4 py-3 text-center text-sm font-semibold text-slate-900 shadow-xs transition-colors hover:bg-slate-50"
            >
              {t('home.actions.myDownloads')}
            </Link>
          )}

          {!session && (
            <Link
              to="/login"
              state={{ initialMode: 'signup', initialRole: 'teacher' }}
              className="flex min-h-12 items-center justify-center rounded-xl border border-sky-700 bg-sky-50 ps-4 pe-4 py-3 text-center text-sm font-semibold text-sky-950 shadow-xs transition-colors hover:bg-sky-100"
            >
              {t('home.actions.teachWithKora')}
            </Link>
          )}
        </div>
      </section>

      {/* How it works strip */}
      <section
        aria-labelledby="home-how-heading"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <h2
          id="home-how-heading"
          className="text-sm font-semibold uppercase tracking-wide text-slate-700"
        >
          {t('home.howItWorksTitle')}
        </h2>

        <ol className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <li
              key={step.number}
              className="flex items-start gap-3 rounded-lg bg-slate-50 p-3"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
              >
                {step.number}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  {t(step.titleKey)}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                  {t(step.bodyKey)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
