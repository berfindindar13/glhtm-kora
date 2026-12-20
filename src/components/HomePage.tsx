import { useTranslation } from 'react-i18next';
import { useAuth } from '../features/auth/useAuth';
import { HeroIllustration } from './HeroIllustration';
import {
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
  const { role } = useAuth();

  return (
    <div className="space-y-12 text-start sm:space-y-16">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-border border-t-4 border-t-accent bg-surface p-6 sm:p-10 lg:p-12">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <Logo variant="mark" size="lg" />
              <SectionLabel>{t('app.tagline')}</SectionLabel>
            </div>

            <div className="space-y-4">
              <h1 className="heading-hero text-ink">
                {t('home.heroTitle')}
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                {t('home.heroSubtitle')}
              </p>
            </div>

            {(role === 'teacher' || role === 'moderator') && (
              <div
                aria-label={t('home.actionsAriaLabel')}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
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
            )}
          </div>

          <div className="lg:col-span-5">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* Who does Kora reach? — 4 icon cards */}
      <section aria-labelledby="home-who-heading" className="space-y-6">
        <h2 id="home-who-heading" className="heading-section text-ink">
          {t('home.whoIsLeftOutTitle')}
        </h2>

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
    </div>
  );
}
