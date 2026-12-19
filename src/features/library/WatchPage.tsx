import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { formatBytes, getVideoLanguageLabel } from '../../lib/constants';
import type { PublicVideoRow, VideoQuality } from '../../lib/database.types';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  createSignedPlaybackUrl,
  fetchPublicVideoById,
  getThumbnailPublicUrl,
} from './libraryService';

export function WatchPage() {
  const { t } = useTranslation();
  const { id } = useParams();

  const [video, setVideo] = useState<PublicVideoRow | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [notFound, setNotFound] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedQuality, setSelectedQuality] = useState<VideoQuality | ''>('');
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const loadVideo = useCallback(async () => {
    if (!isSupabaseConfigured || !id) {
      setLoading(false);
      setNotFound(!id);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setNotFound(false);

    try {
      const row = await fetchPublicVideoById(id);
      if (!row) {
        setVideo(null);
        setNotFound(true);
        return;
      }
      setVideo(row);
      setSelectedQuality(row.qualities[0]?.quality ?? '');
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t('watch.loadErrorTitle'),
      );
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void loadVideo();
  }, [loadVideo]);

  const activeQuality =
    video?.qualities.find((q) => q.quality === selectedQuality) ??
    video?.qualities[0] ??
    null;

  const loadPlaybackUrl = useCallback(async () => {
    if (!activeQuality) {
      setSignedUrl(null);
      setLoadingUrl(false);
      return;
    }

    setLoadingUrl(true);
    setUrlError(null);

    try {
      const url = await createSignedPlaybackUrl(
        activeQuality.storage_path,
        3600,
      );
      setSignedUrl(url);
    } catch (error) {
      setSignedUrl(null);
      setUrlError(
        error instanceof Error ? error.message : t('watch.playbackError'),
      );
    } finally {
      setLoadingUrl(false);
    }
  }, [activeQuality, t]);

  useEffect(() => {
    void loadPlaybackUrl();
  }, [loadPlaybackUrl]);

  if (!isSupabaseConfigured) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
        <h1 className="text-xl font-semibold text-amber-950">
          {t('routes.watchTitle')}
        </h1>
        <p className="mt-2 text-sm text-amber-900">
          {t('auth.notConfiguredBody')}
        </p>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="space-y-4 text-start" aria-busy="true">
        <div className="aspect-video w-full animate-pulse rounded-xl bg-slate-200" />
        <div className="h-6 w-2/3 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
      </section>
    );
  }

  if (errorMessage) {
    return (
      <section
        role="alert"
        className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-start"
      >
        <h1 className="text-base font-semibold text-rose-900">
          {t('watch.loadErrorTitle')}
        </h1>
        <p className="mt-1 text-sm text-rose-800">{errorMessage}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadVideo()}
            className="min-h-11 rounded-lg bg-rose-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-rose-800"
          >
            {t('library.retry')}
          </button>
          <Link
            to="/library"
            className="inline-flex min-h-11 items-center rounded-lg border border-rose-300 bg-white ps-4 pe-4 text-sm font-medium text-rose-900 hover:bg-rose-100"
          >
            {t('watch.backToLibrary')}
          </Link>
        </div>
      </section>
    );
  }

  if (notFound || !video) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-6 text-start shadow-xs">
        <h1 className="text-lg font-semibold text-slate-900">
          {t('watch.notFoundTitle')}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {t('watch.notFoundBody')}
        </p>
        <Link
          to="/library"
          className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
        >
          {t('watch.backToLibrary')}
        </Link>
      </section>
    );
  }

  const posterUrl = getThumbnailPublicUrl(video.thumbnail_path);

  return (
    <section className="space-y-4 text-start">
      <div>
        <Link
          to="/library"
          className="inline-flex min-h-9 items-center text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          {t('watch.backToLibrary')}
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="aspect-video w-full bg-slate-950">
          {loadingUrl && (
            <div className="flex h-full w-full items-center justify-center text-sm text-slate-300">
              {t('watch.loadingVideo')}
            </div>
          )}

          {!loadingUrl && urlError && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center">
              <p className="text-sm text-rose-200">{urlError}</p>
              <button
                type="button"
                onClick={() => void loadPlaybackUrl()}
                className="min-h-10 rounded-lg bg-white ps-4 pe-4 text-xs font-semibold text-slate-900 hover:bg-slate-100"
              >
                {t('library.retry')}
              </button>
            </div>
          )}

          {!loadingUrl && !urlError && !signedUrl && (
            <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-slate-300">
              {t('watch.noFileAvailable')}
            </div>
          )}

          {!loadingUrl && !urlError && signedUrl && (
            <video
              key={signedUrl}
              src={signedUrl}
              poster={posterUrl ?? undefined}
              controls
              playsInline
              preload="metadata"
              className="h-full w-full"
            />
          )}
        </div>

        {video.qualities.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 ps-4 pe-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-600">
                {t('watch.qualityLabel')}:
              </span>
              {video.qualities.map((item) => {
                const isSelected = item.quality === activeQuality?.quality;
                return (
                  <button
                    key={item.quality}
                    type="button"
                    onClick={() => setSelectedQuality(item.quality)}
                    className={[
                      'min-h-9 rounded-lg ps-3 pe-3 text-xs font-medium transition-colors',
                      isSelected
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                    ].join(' ')}
                  >
                    {item.quality} · {formatBytes(item.size_bytes)}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="min-h-9 cursor-not-allowed rounded-lg border border-slate-300 bg-slate-100 ps-3 pe-3 text-xs font-medium text-slate-500"
              >
                {t('watch.downloadOffline')}
              </button>
              <span className="text-xs text-slate-500">
                {t('watch.offlineComingNext')}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-3 p-5">
          <h1 className="text-xl font-semibold text-slate-900">
            {video.title}
          </h1>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-1 font-medium text-slate-800">
              {t('library.byTeacher', { name: video.teacher_name })}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-1 font-medium text-slate-800">
              {getVideoLanguageLabel(video.language)}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-1 font-medium text-slate-800">
              {t(`topics.${video.topic}`, { defaultValue: video.topic })}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-1 font-medium text-slate-800">
              {t('watch.licenseLabel')}: {video.license}
            </span>
          </div>

          {video.description && (
            <p className="whitespace-pre-line pt-1 text-sm leading-relaxed text-slate-700">
              {video.description}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
