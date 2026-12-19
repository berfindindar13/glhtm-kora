import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TOPICS, VIDEO_LANGUAGES } from '../../lib/constants';
import type { PublicVideoQuality, PublicVideoRow } from '../../lib/database.types';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { VideoCard } from './VideoCard';

function normalizeQualities(raw: unknown): PublicVideoQuality[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is PublicVideoQuality =>
      typeof item === 'object' &&
      item !== null &&
      'quality' in item &&
      'size_bytes' in item &&
      typeof (item as { quality: unknown }).quality === 'string' &&
      typeof (item as { size_bytes: unknown }).size_bytes === 'number',
  );
}

export function LibraryPage() {
  const { t } = useTranslation();

  const [videos, setVideos] = useState<PublicVideoRow[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');

  const fetchVideos = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    const { data, error } = await supabase
      .from('public_videos')
      .select(
        'id, title, description, language, topic, license, thumbnail_path, created_at, teacher_name, qualities',
      )
      .order('created_at', { ascending: false })
      .limit(100)
      .returns<PublicVideoRow[]>();

    if (error) {
      setErrorMessage(error.message);
      setLoading(false);
      return;
    }

    const normalized: PublicVideoRow[] = (data ?? []).map((row) => ({
      ...row,
      qualities: normalizeQualities(row.qualities),
    }));

    setVideos(normalized);
    setLoading(false);
  }, []);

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

  if (!isSupabaseConfigured) {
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
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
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
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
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
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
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
              className="min-h-9 rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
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

      {!loading && errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-start"
        >
          <h2 className="text-base font-semibold text-rose-900">
            {t('library.errorTitle')}
          </h2>
          <p className="mt-1 text-sm text-rose-800">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void fetchVideos()}
            className="mt-3 min-h-11 rounded-lg bg-rose-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-rose-800"
          >
            {t('library.retry')}
          </button>
        </div>
      )}

      {!loading && !errorMessage && videos.length === 0 && (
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

      {!loading && !errorMessage && filteredVideos.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filteredVideos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </section>
  );
}
