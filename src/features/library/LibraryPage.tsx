import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Icon,
  SectionLabel,
  Skeleton,
} from '../../components/ui';
import { TOPICS, VIDEO_LANGUAGES } from '../../lib/constants';
import type { PublicVideoRow } from '../../lib/database.types';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../auth/useAuth';
import type { DownloadedVideoRecord } from '../offline/offlineDb';
import {
  listDownloadedVideos,
  readLibraryCache,
  saveLibraryCache,
} from '../offline/offlineStorage';
import {
  isLikelyNetworkError,
  reportNetworkOffline,
  useOnlineStatus,
} from '../offline/useOnlineStatus';
import { fetchPublicVideos } from './libraryService';
import { VideoCard } from './VideoCard';

const CORE_LANGUAGE_CODES = new Set(['ku', 'tr', 'ar', 'en', 'ru']);
const CORE_VIDEO_LANGUAGES = VIDEO_LANGUAGES.filter((l) =>
  CORE_LANGUAGE_CODES.has(l.code),
);
const EXTRA_VIDEO_LANGUAGES = VIDEO_LANGUAGES.filter(
  (l) => !CORE_LANGUAGE_CODES.has(l.code),
);

export function LibraryPage() {
  const { t, i18n } = useTranslation();
  const { isOnline } = useOnlineStatus();
  const { session, role } = useAuth();
  const isStudent = role === 'student';

  const [videos, setVideos] = useState<PublicVideoRow[]>([]);
  const [downloadsMap, setDownloadsMap] = useState<
    Map<string, DownloadedVideoRecord>
  >(() => new Map());
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFromCache, setIsFromCache] = useState(false);
  const [cacheUpdatedAt, setCacheUpdatedAt] = useState<string | null>(null);
  const [offlineEmpty, setOfflineEmpty] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');

  const loadDownloads = useCallback(async () => {
    if (!isStudent) {
      setDownloadsMap(new Map());
      return;
    }
    try {
      const records = await listDownloadedVideos();
      setDownloadsMap(new Map(records.map((item) => [item.id, item])));
    } catch {
      // Ignore Dexie read failure when displaying online catalog.
    }
  }, [isStudent]);

  const applyCacheFallback = useCallback(async (): Promise<boolean> => {
    const cached = await readLibraryCache();
    if (cached && cached.videos.length > 0) {
      setVideos(cached.videos);
      setIsFromCache(true);
      setCacheUpdatedAt(cached.fetched_at);
      setErrorMessage(null);
      setOfflineEmpty(false);
      return true;
    }
    return false;
  }, []);

  const fetchVideos = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    setOfflineEmpty(false);

    await loadDownloads();

    if (!isSupabaseConfigured) {
      const usedCache = await applyCacheFallback();
      if (!usedCache) {
        setVideos([]);
      }
      setLoading(false);
      return;
    }

    if (!isOnline) {
      const usedCache = await applyCacheFallback();
      if (!usedCache) {
        setVideos([]);
        setIsFromCache(false);
        setCacheUpdatedAt(null);
        setOfflineEmpty(true);
      }
      setLoading(false);
      return;
    }

    try {
      const normalized = await fetchPublicVideos();
      setVideos(normalized);
      setIsFromCache(false);
      setCacheUpdatedAt(null);
      void saveLibraryCache(normalized);
    } catch (error) {
      console.error('Failed to load Open Library:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
      }
      const usedCache = await applyCacheFallback();
      if (!usedCache) {
        if (isLikelyNetworkError(error)) {
          setOfflineEmpty(true);
        } else {
          setErrorMessage(t('library.errorBody'));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [applyCacheFallback, isOnline, loadDownloads, t]);

  useEffect(() => {
    void fetchVideos();
  }, [fetchVideos]);

  const filteredVideos = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return videos.filter((video) => {
      if (selectedLanguage && video.language !== selectedLanguage) {
        return false;
      }
      if (selectedTopic && video.topic !== selectedTopic) {
        return false;
      }
      if (query && !video.title.toLocaleLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [videos, searchQuery, selectedLanguage, selectedTopic]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || selectedLanguage || selectedTopic,
  );

  const isExtraLanguageSelected =
    Boolean(selectedLanguage) && !CORE_LANGUAGE_CODES.has(selectedLanguage);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedLanguage('');
    setSelectedTopic('');
  };

  const formattedCacheTime = cacheUpdatedAt
    ? new Date(cacheUpdatedAt).toLocaleString(i18n.language, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  if (!isSupabaseConfigured && !isFromCache) {
    return (
      <Alert variant="warning" title={t('routes.libraryTitle')}>
        {t('auth.notConfiguredBody')}
      </Alert>
    );
  }

  return (
    <section className="space-y-6 text-start">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1.5">
          <SectionLabel>{t('app.name')}</SectionLabel>
          <h1 className="heading-page text-ink">{t('routes.libraryTitle')}</h1>
          <p className="text-sm text-muted sm:text-base">
            {t('library.subtitle')}
          </p>
        </div>

        {!loading && !errorMessage && !offlineEmpty && videos.length > 0 && (
          <Badge variant="neutral">
            {t('library.resultsCount', { count: filteredVideos.length })}
          </Badge>
        )}
      </div>

      {/* Offline cache banner */}
      {isFromCache && (
        <Alert
          variant="warning"
          icon="clock"
          title={t('offline.cachedLibraryNotice')}
          actions={
            isOnline ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void fetchVideos()}
              >
                {t('library.retry')}
              </Button>
            ) : undefined
          }
        >
          {formattedCacheTime
            ? t('offline.lastUpdated', { time: formattedCacheTime })
            : undefined}
        </Alert>
      )}

      {/* Sticky search + scrollable filter chips (uses --header-h, solid opaque bg) */}
      <div className="sticky top-[var(--header-h)] z-30 -mx-4 border-y border-border bg-bg px-4 py-3 sm:-mx-6 sm:px-6">
        <div className="space-y-3">
          {/* Search input row */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <label htmlFor="library-search" className="sr-only">
                {t('library.searchLabel')}
              </label>
              <Icon
                name="search"
                size={17}
                className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-muted"
              />
              <input
                id="library-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={t('library.searchPlaceholder')}
                className="block min-h-11 w-full rounded-xl border border-border-strong bg-surface ps-10 pe-10 text-sm text-ink placeholder:text-muted/80 focus:border-accent focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('library.clearSearchAriaLabel')}
                  className="absolute top-1/2 end-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-ink"
                >
                  <Icon name="x" size={16} />
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <Button
                variant="secondary"
                size="sm"
                onClick={clearFilters}
                className="shrink-0"
              >
                <Icon name="x" size={14} />
                <span className="hidden sm:inline">
                  {t('library.clearFilters')}
                </span>
              </Button>
            )}
          </div>

          {/* Language filter chips + extra languages select */}
          <div
            role="group"
            aria-label={t('library.languageFilterLabel')}
            className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
          >
            <button
              type="button"
              aria-pressed={selectedLanguage === ''}
              onClick={() => setSelectedLanguage('')}
              className={[
                'min-h-11 shrink-0 rounded-full border ps-3.5 pe-3.5 text-xs font-semibold transition-colors',
                selectedLanguage === ''
                  ? 'border-transparent bg-accent text-on-accent font-bold'
                  : 'border-border bg-surface text-ink hover:border-border-strong hover:bg-raised',
              ].join(' ')}
            >
              {t('library.allLanguages')}
            </button>

            {CORE_VIDEO_LANGUAGES.map((lang) => {
              const active = selectedLanguage === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  lang={lang.code}
                  aria-pressed={active}
                  onClick={() =>
                    setSelectedLanguage(active ? '' : lang.code)
                  }
                  className={[
                    'min-h-11 shrink-0 rounded-full border ps-3.5 pe-3.5 text-xs font-semibold transition-colors',
                    active
                      ? 'border-transparent bg-accent text-on-accent font-bold'
                      : 'border-border bg-surface text-ink hover:border-border-strong hover:bg-raised',
                  ].join(' ')}
                >
                  {lang.nativeName}
                </button>
              );
            })}

            {EXTRA_VIDEO_LANGUAGES.length > 0 && (
              <div
                className={[
                  'flex h-11 shrink-0 items-center rounded-full border ps-3.5 pe-2.5 transition-colors focus-within:border-accent',
                  isExtraLanguageSelected
                    ? 'border-transparent bg-accent text-on-accent'
                    : 'border-border bg-surface text-muted hover:border-border-strong hover:text-ink',
                ].join(' ')}
              >
                <select
                  aria-label={t('library.moreLanguages')}
                  value={isExtraLanguageSelected ? selectedLanguage : ''}
                  onChange={(event) => setSelectedLanguage(event.target.value)}
                  className={[
                    'cursor-pointer bg-transparent py-1 text-xs font-semibold focus:outline-none',
                    isExtraLanguageSelected
                      ? 'font-bold text-on-accent'
                      : 'text-current',
                  ].join(' ')}
                >
                  <option value="" className="bg-surface text-ink">
                    {t('library.moreLanguages')}
                  </option>
                  {EXTRA_VIDEO_LANGUAGES.map((lang) => (
                    <option
                      key={lang.code}
                      value={lang.code}
                      lang={lang.code}
                      className="bg-surface text-ink"
                    >
                      {lang.nativeName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Topic filter chips */}
          <div
            role="group"
            aria-label={t('library.topicFilterLabel')}
            className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
          >
            <button
              type="button"
              aria-pressed={selectedTopic === ''}
              onClick={() => setSelectedTopic('')}
              className={[
                'min-h-11 shrink-0 rounded-full border ps-3.5 pe-3.5 text-xs font-semibold transition-colors',
                selectedTopic === ''
                  ? 'border-accent-border bg-accent-soft text-accent-ink'
                  : 'border-border bg-surface text-muted hover:border-border-strong hover:text-ink',
              ].join(' ')}
            >
              {t('library.allTopics')}
            </button>

            {TOPICS.map((topic) => {
              const active = selectedTopic === topic;
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedTopic(active ? '' : topic)}
                  className={[
                    'min-h-11 shrink-0 rounded-full border ps-3.5 pe-3.5 text-xs font-semibold transition-colors',
                    active
                      ? 'border-accent-border bg-accent-soft text-accent-ink'
                      : 'border-border bg-surface text-muted hover:border-border-strong hover:text-ink',
                  ].join(' ')}
                >
                  {t(`topics.${topic}`)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Loading skeleton grid */}
      {loading && (
        <div
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label={t('library.loading')}
        >
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <Card key={idx} padding="none" className="overflow-hidden">
              <Skeleton className="aspect-video w-full rounded-none" />
              <div className="space-y-3 p-4">
                <Skeleton className="h-5 w-4/5" />
                <Skeleton className="h-3.5 w-1/2" />
                <div className="flex items-center justify-between pt-2">
                  <Skeleton className="h-6 w-24 rounded-full" />
                  <Skeleton className="h-4 w-20" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Offline with no cache */}
      {!loading && offlineEmpty && (
        <EmptyState
          icon="wifi-off"
          title={t('offline.needsInternetTitle')}
          description={
            isStudent
              ? t('offline.libraryNoCacheBody')
              : t('offline.libraryNoCacheSignedOutBody')
          }
          actions={
            isStudent ? (
              <>
                <ButtonLink to="/downloads" variant="primary" size="md">
                  <Icon name="download" size={16} />
                  <span>{t('nav.downloads')}</span>
                </ButtonLink>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => void fetchVideos()}
                >
                  {t('library.retry')}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void fetchVideos()}
                >
                  {t('library.retry')}
                </Button>
                {!session && (
                  <ButtonLink to="/login" variant="secondary" size="md">
                    <Icon name="user" size={16} />
                    <span>{t('nav.login')}</span>
                  </ButtonLink>
                )}
              </>
            )
          }
        />
      )}

      {/* Error */}
      {!loading && errorMessage && (
        <Alert
          variant="danger"
          title={t('library.errorTitle')}
          actions={
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void fetchVideos()}
              >
                {t('library.retry')}
              </Button>
              {isStudent && (
                <ButtonLink to="/downloads" variant="secondary" size="sm">
                  {t('nav.downloads')}
                </ButtonLink>
              )}
            </>
          }
        >
          {errorMessage}
        </Alert>
      )}

      {/* Empty catalog */}
      {!loading && !errorMessage && !offlineEmpty && videos.length === 0 && (
        <EmptyState
          icon="library"
          title={t('library.emptyTitle')}
          description={t('library.emptySubtitle')}
        />
      )}

      {/* No filter matches */}
      {!loading &&
        !errorMessage &&
        !offlineEmpty &&
        videos.length > 0 &&
        filteredVideos.length === 0 && (
          <EmptyState
            icon="search"
            title={t('library.noMatchesTitle')}
            description={t('library.noMatchesSubtitle')}
            actions={
              <Button variant="primary" size="md" onClick={clearFilters}>
                {t('library.clearFilters')}
              </Button>
            }
          />
        )}

      {/* Responsive video grid */}
      {!loading &&
        !errorMessage &&
        !offlineEmpty &&
        filteredVideos.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredVideos.map((video) => {
              const downloaded = isStudent
                ? downloadsMap.get(video.id)
                : undefined;
              return (
                <VideoCard
                  key={video.id}
                  video={video}
                  isDownloaded={Boolean(downloaded)}
                  localThumbnailBlob={downloaded?.thumbnail ?? null}
                />
              );
            })}
          </div>
        )}
    </section>
  );
}
