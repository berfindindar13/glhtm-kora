import { useTranslation } from 'react-i18next';
import { useAuth } from '../features/auth/useAuth';
import { usePwaInstall } from '../features/offline/pwaInstall';
import { HeroIllustration } from './HeroIllustration';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Icon,
  Logo,
  SectionLabel,
  type IconName,
} from './ui';

const SERVED_CARDS: readonly {
  id: string;
  icon: IconName;
  titleKey: string;
  bodyKey: string;
}[] = [
  {
    id: 'noInternet',
    icon: 'wifi-off',
    titleKey: 'home.cards.noInternetTitle',
    bodyKey: 'home.cards.noInternetBody',
  },
  {
    id: 'rural',
    icon: 'map-pin',
    titleKey: 'home.cards.ruralTitle',
    bodyKey: 'home.cards.ruralBody',
  },
  {
    id: 'language',
    icon: 'language',
    titleKey: 'home.cards.languageTitle',
    bodyKey: 'home.cards.languageBody',
  },
  {
    id: 'lowEndPhone',
    icon: 'smartphone',
    titleKey: 'home.cards.lowEndPhoneTitle',
    bodyKey: 'home.cards.lowEndPhoneBody',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    icon: 'upload' as IconName,
    titleKey: 'home.steps.uploadTitle',
    bodyKey: 'home.steps.uploadBody',
  },
  {
    number: '02',
    icon: 'shield' as IconName,
    titleKey: 'home.steps.approveTitle',
    bodyKey: 'home.steps.approveBody',
  },
  {
    number: '03',
    icon: 'download' as IconName,
    titleKey: 'home.steps.learnOfflineTitle',
    bodyKey: 'home.steps.learnOfflineBody',
  },
] as const;

export function HomePage() {
  const { t } = useTranslation();
  const { session, role } = useAuth();
  const { canInstall, isInstalled, isIosSafari, isOfflineReady, promptInstall } =
    usePwaInstall();

  return (
    <div className="space-y-12 text-start sm:space-y-16">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-border border-t-4 border-t-accent bg-surface p-6 sm:p-10 lg:p-12">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              <Logo variant="mark" size="lg" />
              <SectionLabel>{t('home.heroKicker')}</SectionLabel>
              {isOfflineReady && (
                <Badge variant="success" role="status">
                  <Icon name="check-circle" size={14} />
                  <span>{t('pwa.offlineReady')}</span>
                </Badge>
              )}
            </div>

            <div className="space-y-4">
              <h1 className="heading-hero text-ink">
                {t('home.heroTitle')}
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                {t('home.heroSubtitle')}
              </p>
            </div>

            {/* Primary & Secondary CTAs */}
            <div
              aria-label={t('home.actionsAriaLabel')}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <ButtonLink to="/library" variant="primary" size="lg">
                <Icon name="library" size={18} />
                <span>{t('home.actions.browseLibrary')}</span>
              </ButtonLink>

              {role === 'teacher' && (
                <ButtonLink to="/upload" variant="secondary" size="lg">
                  <Icon name="upload" size={18} />
                  <span>{t('nav.upload')}</span>
                </ButtonLink>
              )}

              {role === 'moderator' && (
                <ButtonLink to="/moderate" variant="secondary" size="lg">
                  <Icon name="shield" size={18} />
                  <span>{t('nav.moderate')}</span>
                </ButtonLink>
              )}
            </div>

            {/* Install chip / iOS hint */}
            {!isInstalled && canInstall && (
              <div className="pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void promptInstall()}
                  className="border border-accent-border bg-accent-soft text-ink hover:bg-raised"
                >
                  <Icon name="smartphone" size={16} className="text-accent-ink" />
                  <span>{t('pwa.installButton')}</span>
                </Button>
              </div>
            )}

            {!isInstalled && !canInstall && isIosSafari && (
              <Alert variant="info" icon="smartphone">
                {t('pwa.iosHint')}
              </Alert>
            )}
          </div>

          <div className="lg:col-span-5">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* Who is left out? — 4 icon cards */}
      <section aria-labelledby="home-who-heading" className="space-y-6">
        <div className="space-y-2">
          <SectionLabel>{t('home.whoKicker')}</SectionLabel>
          <h2 id="home-who-heading" className="heading-section text-ink">
            {t('home.whoIsLeftOutTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {SERVED_CARDS.map((card) => (
            <Card
              key={card.id}
              padding="md"
              className="flex flex-col gap-4 transition-colors hover:border-border-strong"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-border bg-accent-soft text-accent-ink">
                <Icon name={card.icon} size={22} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold tracking-tight text-ink">
                  {t(card.titleKey)}
                </h3>
                <p className="text-sm leading-relaxed text-muted sm:text-[15px]">
                  {t(card.bodyKey)}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works — 3-step horizontal timeline (vertical on mobile) */}
      <section aria-labelledby="home-how-heading" className="space-y-6">
        <div className="space-y-2">
          <SectionLabel>{t('home.howKicker')}</SectionLabel>
          <h2 id="home-how-heading" className="heading-section text-ink">
            {t('home.howItWorksTitle')}
          </h2>
        </div>

        <ol className="relative grid grid-cols-1 gap-5 border-s-2 border-border ps-6 md:grid-cols-3 md:gap-6 md:border-s-0 md:ps-0">
          {HOW_IT_WORKS_STEPS.map((step, index) => (
            <li key={step.number} className="relative flex flex-col">
              {/* Horizontal connector on desktop between step badges */}
              {index < HOW_IT_WORKS_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-6 start-12 hidden h-0.5 w-[calc(100%-1.5rem)] bg-border md:block"
                />
              )}

              <Card padding="md" className="relative flex h-full flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-sm font-extrabold text-on-accent"
                  >
                    {step.number}
                  </span>
                  <Icon name={step.icon} size={20} className="text-muted" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-ink sm:text-lg">
                    {t(step.titleKey)}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">
                    {t(step.bodyKey)}
                  </p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Final Call-to-Action Band */}
      <section
        aria-labelledby="home-cta-heading"
        className="rounded-3xl border border-accent-border bg-raised p-6 sm:p-10"
      >
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl space-y-2">
            <SectionLabel>{t('app.name')}</SectionLabel>
            <h2 id="home-cta-heading" className="heading-section text-ink">
              {t('home.ctaBandTitle')}
            </h2>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              {t('home.ctaBandBody')}
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
            <ButtonLink to="/library" variant="primary" size="lg">
              <Icon name="library" size={18} />
              <span>{t('home.actions.browseLibrary')}</span>
            </ButtonLink>

            {role === 'student' && (
              <ButtonLink to="/downloads" variant="secondary" size="lg">
                <Icon name="download" size={18} />
                <span>{t('home.actions.myDownloads')}</span>
              </ButtonLink>
            )}

            {!session && (
              <ButtonLink
                to="/login"
                state={{ initialMode: 'signup', initialRole: 'teacher' }}
                variant="secondary"
                size="lg"
              >
                <Icon name="upload" size={18} />
                <span>{t('home.actions.teachWithKora')}</span>
              </ButtonLink>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
