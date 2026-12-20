import { useTranslation } from 'react-i18next';
import { useAuth } from '../features/auth/useAuth';
import { KangarooMascot } from './mascot/KangarooMascot';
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

const ORBIT_STEPS = [
  {
    number: '1',
    labelKey: 'home.steps.uploadShort',
    positionClass: 'top-0 inset-x-0 mx-auto w-fit max-w-[82%]',
    floatClass: 'kora-float-1',
  },
  {
    number: '2',
    labelKey: 'home.steps.approveShort',
    positionClass: 'bottom-0 end-0 max-w-[47%]',
    floatClass: 'kora-float-2',
  },
  {
    number: '3',
    labelKey: 'home.steps.learnOfflineShort',
    positionClass: 'bottom-0 start-0 max-w-[47%]',
    floatClass: 'kora-float-3',
  },
] as const;

export function HomePage() {
  const { t } = useTranslation();
  const { role } = useAuth();

  return (
    <div className="space-y-12 text-start sm:space-y-16">
      {/* Full-viewport Hero Card */}
      <section className="relative flex min-h-[calc(100svh-var(--header-h)-3.5rem-env(safe-area-inset-bottom)-2rem)] flex-col justify-between overflow-hidden rounded-3xl border border-border bg-surface px-4 py-4 sm:px-8 sm:py-8 md:min-h-[calc(100svh-var(--header-h)-3.5rem)] lg:px-12 lg:py-10">
        {/* Inner top accent bar clipped cleanly by the rounded card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-accent"
        />

        <div className="my-auto grid grid-cols-1 items-center gap-5 sm:gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Mascot + Dashed Triangle Stage (top on mobile, end side on desktop) */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="relative mx-auto aspect-[1/0.98] w-full max-w-[292px] sm:max-w-[390px] lg:max-w-[440px]">
              {/* Pre-baked soft radial red glow behind mascot (no expensive blur filter) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[15%] top-[10%] bottom-[22%] rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, color-mix(in srgb, var(--accent) 20%, transparent) 0%, color-mix(in srgb, var(--accent) 7%, transparent) 48%, transparent 72%)',
                }}
              />

              {/* Thin dashed rounded triangle outline (mirrored in RTL so flow stays 1 -> 2 -> 3) */}
              <svg
                viewBox="0 0 360 350"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full rtl:scale-x-[-1]"
              >
                <path
                  d="M164 44 Q180 20 196 44 L318 240 Q332 262 304 262 L56 262 Q28 262 42 240 Z"
                  stroke="var(--accent)"
                  strokeWidth="2.2"
                  strokeDasharray="7 8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.58"
                  className="kora-orbit-dash"
                />
              </svg>

              {/* Kangaroo Mascot centered inside triangle */}
              <div className="absolute inset-x-0 top-[15%] mx-auto w-[50%] sm:top-[15%] sm:w-[53%]">
                <KangarooMascot />
              </div>

              {/* Three floating "How it works" bubbles at triangle corners */}
              <ol
                aria-label={t('home.howItWorksTitle')}
                className="pointer-events-none absolute inset-0 list-none"
              >
                {ORBIT_STEPS.map((step) => (
                  <li
                    key={step.number}
                    className={['absolute', step.positionClass].join(' ')}
                  >
                    <div
                      className={[
                        'pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-border bg-surface px-2.5 py-1.5 shadow-md sm:gap-2 sm:px-3 sm:py-2',
                        step.floatClass,
                      ].join(' ')}
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-on-accent sm:h-6 sm:w-6"
                      >
                        {step.number}
                      </span>
                      <span className="text-xs font-bold leading-tight text-ink">
                        {t(step.labelKey)}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Copy column (below on mobile, start side on desktop) */}
          <div className="order-2 space-y-4 sm:space-y-5 lg:order-1 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <Logo variant="mark" size="md" />
              <SectionLabel>{t('app.tagline')}</SectionLabel>
            </div>

            <div className="space-y-3 sm:space-y-4">
              <h1 className="heading-hero text-ink">{t('home.heroTitle')}</h1>
              <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base lg:text-lg">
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
        </div>

        {/* Subtle scroll cue at bottom of hero */}
        <div className="flex justify-center pt-3 sm:pt-4">
          <a
            href="#home-who-heading"
            aria-label={t('home.scrollCueAriaLabel')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted transition-colors hover:bg-raised hover:text-accent-ink"
          >
            <Icon
              name="chevron-down"
              size={22}
              className="kora-scroll-cue"
            />
          </a>
        </div>
      </section>

      {/* Who does Kora reach? — 4 icon cards (unchanged, revealed on scroll) */}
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
    </div>
  );
}
