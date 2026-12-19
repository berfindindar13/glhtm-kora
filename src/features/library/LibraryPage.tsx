import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { TOPICS, VIDEO_LANGUAGES } from '../../lib/constants';
import type { PublicVideoRow } from '../../lib/database.types';
import { isSupabaseConfigured } from '../../lib/supabase';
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

export function LibraryPage() {
  const { t, i18n } = useTranslation();
  const { isOnline } = useOnlineStatus();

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
    try {
      const records = await listDownloadedVideos();
      setDownloadsMap(new Map(records.map((item) => [item.id, item])));
    } catch {
      // Ignore Dexie read failure when displaying online catalog.
    }
  }, []);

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
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
        <h1 className="text-xl font-semibold text-amber-950">
          {t('routes.libraryTitle')}
        </h1>
        <p className="mt-2 text-sm text-amber-900">
          {t('auth.notConfiguredBody')}
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-4 text-start">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          {t('routes.libraryTitle')}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{t('library.subtitle')}</p>
      </div>

      {isFromCache && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 ps-4 pe-4 py-3 text-xs text-amber-950"
        >
          <div className="space-y-0.5">
            <p className="font-semibold">{t('offline.cachedLibraryNotice')}</p>
            {formattedCacheTime && (
              <p className="text-amber-900">
                {t('offline.lastUpdated', { time: formattedCacheTime })}
              </p>
            )}
          </div>
          {isOnline && (
            <button
              type="button"
              onClick={() => void fetchVideos()}
              className="min-h-11 rounded-lg border border-amber-300 bg-white ps-3 pe-3 text-xs font-medium text-amber-950 hover:bg-amber-100"
            >
              {t('library.retry')}
            </button>
          )}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label
              htmlFor="library-search"
              className="block text-xs font-medium text-slate-600"
            >
              {t('library.searchLabel')}
            </label>
            <input
              id="library-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t('library.searchPlaceholder')}
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="library-language"
              className="block text-xs font-medium text-slate-600"
            >
              {t('library.languageFilterLabel')}
            </label>
            <select
              id="library-language"
              value={selectedLanguage}
              onChange={(event) => setSelectedLanguage(event.target.value)}
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none"
            >
              <option value="">{t('library.allLanguages')}</option>
              {VIDEO_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="library-topic"
              className="block text-xs font-medium text-slate-600"
            >
              {t('library.topicFilterLabel')}
            </label>
            <select
              id="library-topic"
              value={selectedTopic}
              onChange={(event) => setSelectedTopic(event.target.value)}
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none"
            >
              <option value="">{t('library.allTopics')}</option>
              {TOPICS.map((topic) => (
                <option key={topic} value={topic}>
                  {t(`topics.${topic}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-11 rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              {t('library.clearFilters')}
            </button>
          </div>
        )}
      </div>

      {loading && (
        <div
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          aria-busy="true"
          aria-label={t('library.loading')}
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="aspect-video w-full animate-pulse rounded-lg bg-slate-200" />
              <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-slate-200" />
              <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {!loading && offlineEmpty && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start">
          <h2 className="text-base font-semibold text-amber-950">
            {t('offline.needsInternetTitle')}
          </h2>
          <p className="mt-1 text-sm text-amber-900">
            {t('offline.libraryNoCacheBody')}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/downloads"
              className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
            >
              {t('nav.downloads')}
            </Link>
            <button
              type="button"
              onClick={() => void fetchVideos()}
              className="min-h-11 rounded-lg border border-amber-300 bg-white ps-4 pe-4 text-sm font-medium text-amber-950 hover:bg-amber-100"
            >
              {t('library.retry')}
            </button>
          </div>
        </div>
      )}

      {!loading && errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-start"
        >
          <h2 className="text-base font-semibold text-rose-900">
            {t('library.errorTitle')}
          </h2>
          <p className="mt-1 text-sm text-rose-800">{errorMessage}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void fetchVideos()}
              className="min-h-11 rounded-lg bg-rose-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-rose-800"
            >
              {t('library.retry')}
            </button>
            <Link
              to="/downloads"
              className="inline-flex min-h-11 items-center rounded-lg border border-rose-300 bg-white ps-4 pe-4 text-sm font-medium text-rose-900 hover:bg-rose-100"
            >
              {t('nav.downloads')}
            </Link>
          </div>
        </div>
      )}

      {!loading && !errorMessage && !offlineEmpty && videos.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-start shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            {t('library.emptyTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t('library.emptySubtitle')}
          </p>
        </div>
      )}

      {!loading &&
        !errorMessage &&
        !offlineEmpty &&
        videos.length > 0 &&
        filteredVideos.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-start shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              {t('library.noMatchesTitle')}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {t('library.noMatchesSubtitle')}
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 min-h-11 rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
            >
              {t('library.clearFilters')}
            </button>
          </div>
        )}

      {!loading &&
        !errorMessage &&
        !offlineEmpty &&
        filteredVideos.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {filteredVideos.map((video) => {
              const downloaded = downloadsMap.get(video.id);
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
