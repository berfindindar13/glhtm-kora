import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { formatBytes, getVideoLanguageLabel } from '../../lib/constants';
import type { PublicVideoRow, VideoQuality } from '../../lib/database.types';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  cancelVideoDownload,
  clearDownloadTask,
  startVideoDownload,
  useDownloadTask,
  type DownloadTaskState,
} from '../offline/downloadService';
import {
  deleteDownloadedVideo,
  getDownloadedVideoWithBlob,
  getPlaybackProgress,
  savePlaybackProgress,
  type DownloadedVideoWithBlob,
} from '../offline/offlineStorage';
import {
  isLikelyNetworkError,
  reportNetworkOffline,
  useOnlineStatus,
} from '../offline/useOnlineStatus';
import {
  createSignedPlaybackUrl,
  fetchPublicVideoById,
  getThumbnailPublicUrl,
} from './libraryService';

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const paddedSecs = secs.toString().padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${paddedSecs}`;
  }
  return `${mins}:${paddedSecs}`;
}

export function WatchPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { isOnline } = useOnlineStatus();
  const downloadTask = useDownloadTask(id);

  const [localCopy, setLocalCopy] = useState<DownloadedVideoWithBlob | null>(
    null,
  );
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(null);
  const [localPosterUrl, setLocalPosterUrl] = useState<string | null>(null);
  const [localPlaybackFailed, setLocalPlaybackFailed] = useState(false);

  const [onlineVideo, setOnlineVideo] = useState<PublicVideoRow | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState(false);
  const [offlineNotDownloaded, setOfflineNotDownloaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedQuality, setSelectedQuality] = useState<VideoQuality | ''>('');
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const [deletingDownload, setDeletingDownload] = useState(false);
  const [redownloading, setRedownloading] = useState(false);
  const [redownloadError, setRedownloadError] = useState<string | null>(null);
  const [resumedAtSeconds, setResumedAtSeconds] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const savedProgressRef = useRef<number>(0);
  const appliedResumeSrcRef = useRef<string | null>(null);
  const lastSavedAtRef = useRef<number>(0);
  const lastSavedSecondsRef = useRef<number>(-1);
  const latestSecondsRef = useRef<number>(0);
  const activeVideoIdRef = useRef<string | undefined>(id);

  useEffect(() => {
    activeVideoIdRef.current = id;
    appliedResumeSrcRef.current = null;
    lastSavedAtRef.current = 0;
    lastSavedSecondsRef.current = -1;
    latestSecondsRef.current = 0;
    setResumedAtSeconds(null);
    setLocalPlaybackFailed(false);
    setRedownloadError(null);
  }, [id]);

  // Create and cleanly revoke object URLs for local video Blob & thumbnail Blob.
  useEffect(() => {
    setLocalPlaybackFailed(false);
    if (!localCopy?.blob) {
      setLocalVideoUrl(null);
      return;
    }

    const url = URL.createObjectURL(localCopy.blob);
    setLocalVideoUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [localCopy?.blob]);

  useEffect(() => {
    if (!localCopy?.record.thumbnail) {
      setLocalPosterUrl(null);
      return;
    }

    const url = URL.createObjectURL(localCopy.record.thumbnail);
    setLocalPosterUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [localCopy?.record.thumbnail]);

  // Persist latest playback position when navigating away or switching videos.
  useEffect(() => {
    const currentId = id;
    return () => {
      if (
        currentId &&
        latestSecondsRef.current > 1 &&
        Math.abs(latestSecondsRef.current - lastSavedSecondsRef.current) >= 1
      ) {
        void savePlaybackProgress(currentId, latestSecondsRef.current);
      }
    };
  }, [id]);

  const loadVideo = useCallback(async () => {
    if (!id) {
      setLoading(false);
      setNotFound(true);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setNotFound(false);
    setOfflineNotDownloaded(false);

    // 1. Always check local IndexedDB FIRST. Never call Supabase if downloaded.
    try {
      const [local, savedPos] = await Promise.all([
        getDownloadedVideoWithBlob(id),
        getPlaybackProgress(id),
      ]);

      savedProgressRef.current = savedPos;

      if (local) {
        setLocalCopy(local);
        setOnlineVideo(null);
        setSignedUrl(null);
        setUrlError(null);
        setLoadingUrl(false);
        setLoading(false);
        return;
      }

      setLocalCopy(null);
    } catch {
      setLocalCopy(null);
    }

    // 2. Not downloaded locally -> require Supabase configuration + online status.
    if (!isSupabaseConfigured) {
      setOnlineVideo(null);
      setLoading(false);
      return;
    }

    if (!isOnline) {
      setOnlineVideo(null);
      setOfflineNotDownloaded(true);
      setLoading(false);
      return;
    }

    try {
      const row = await fetchPublicVideoById(id);
      if (!row) {
        setOnlineVideo(null);
        setNotFound(true);
        return;
      }
      setOnlineVideo(row);
      setSelectedQuality((prev) =>
        row.qualities.some((q) => q.quality === prev)
          ? prev
          : (row.qualities[0]?.quality ?? ''),
      );
    } catch (error) {
      console.error('Failed to load lesson:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setOfflineNotDownloaded(true);
      } else {
        setErrorMessage(t('watch.loadErrorBody'));
      }
    } finally {
      setLoading(false);
    }
  }, [id, isOnline, t]);

  const isLocalLoadedRef = useRef(false);
  isLocalLoadedRef.current = Boolean(localCopy && localCopy.record.id === id);

  useEffect(() => {
    // Do not disrupt active local playback when network connectivity changes.
    if (isLocalLoadedRef.current) return;
    void loadVideo();
  }, [loadVideo]);

  // If a download finishes while viewing this lesson, seamlessly switch to the local Blob.
  useEffect(() => {
    if (!id || localCopy || downloadTask?.status !== 'completed') return;

    let cancelled = false;
    const switchToLocal = async () => {
      if (latestSecondsRef.current > 1) {
        savedProgressRef.current = latestSecondsRef.current;
        await savePlaybackProgress(id, latestSecondsRef.current);
      }
      const local = await getDownloadedVideoWithBlob(id);
      if (!cancelled && local) {
        setLocalCopy(local);
        setOnlineVideo(null);
        setSignedUrl(null);
        setUrlError(null);
        setLoadingUrl(false);
        clearDownloadTask(id);
      }
    };

    void switchToLocal();
    return () => {
      cancelled = true;
    };
  }, [id, localCopy, downloadTask?.status]);

  const activeQuality =
    onlineVideo?.qualities.find((q) => q.quality === selectedQuality) ??
    onlineVideo?.qualities[0] ??
    null;

  // Request signed playback URL ONLY when there is no local copy.
  const loadPlaybackUrl = useCallback(async () => {
    if (localCopy || !activeQuality || !isOnline) {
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
      console.error('Failed to load playback URL:', error);
      setSignedUrl(null);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setUrlError(t('offline.needsInternetBody'));
      } else {
        setUrlError(t('watch.playbackError'));
      }
    } finally {
      setLoadingUrl(false);
    }
  }, [localCopy, activeQuality, isOnline, t]);

  useEffect(() => {
    void loadPlaybackUrl();
  }, [loadPlaybackUrl]);

  const activePlaybackSrc = localCopy ? localVideoUrl : signedUrl;

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el || !activePlaybackSrc) return;
    if (appliedResumeSrcRef.current === activePlaybackSrc) return;
    appliedResumeSrcRef.current = activePlaybackSrc;

    const saved = savedProgressRef.current;
    if (
      saved > 1 &&
      Number.isFinite(el.duration) &&
      el.duration > 5 &&
      saved < el.duration - 2
    ) {
      el.currentTime = saved;
      latestSecondsRef.current = saved;
      setResumedAtSeconds(saved);
    }
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    const currentId = activeVideoIdRef.current;
    if (!el || !currentId) return;

    const currentTime = el.currentTime;
    latestSecondsRef.current = currentTime;

    const now = Date.now();
    if (
      now - lastSavedAtRef.current >= 4000 &&
      Math.abs(currentTime - lastSavedSecondsRef.current) >= 1
    ) {
      lastSavedAtRef.current = now;
      lastSavedSecondsRef.current = currentTime;
      void savePlaybackProgress(currentId, currentTime);
    }
  };

  const handlePause = () => {
    const el = videoRef.current;
    const currentId = activeVideoIdRef.current;
    if (!el || !currentId || el.currentTime < 1) return;
    lastSavedAtRef.current = Date.now();
    lastSavedSecondsRef.current = el.currentTime;
    void savePlaybackProgress(currentId, el.currentTime);
  };

  const handleEnded = () => {
    const currentId = activeVideoIdRef.current;
    if (!currentId) return;
    latestSecondsRef.current = 0;
    lastSavedSecondsRef.current = 0;
    savedProgressRef.current = 0;
    void savePlaybackProgress(currentId, 0);
  };

  const handleStartDownload = () => {
    if (!onlineVideo || !activeQuality) return;
    void startVideoDownload(onlineVideo, activeQuality);
  };

  const handleDeleteLocalCopy = async () => {
    if (!id) return;
    setDeletingDownload(true);
    setRedownloadError(null);
    try {
      await deleteDownloadedVideo(id);
      clearDownloadTask(id);
      setLocalCopy(null);
      setLocalPlaybackFailed(false);
      await loadVideo();
    } finally {
      setDeletingDownload(false);
    }
  };

  const handleDeleteAndRedownload = async () => {
    if (!id || !localCopy) return;
    if (!isOnline || !isSupabaseConfigured) {
      setRedownloadError(t('offline.needsInternetBody'));
      return;
    }

    const preferredQuality = localCopy.record.quality;
    setRedownloading(true);
    setRedownloadError(null);

    try {
      await deleteDownloadedVideo(id);
      clearDownloadTask(id);
      setLocalCopy(null);
      setLocalPlaybackFailed(false);

      const freshVideo = await fetchPublicVideoById(id);
      if (!freshVideo || freshVideo.qualities.length === 0) {
        setNotFound(!freshVideo);
        return;
      }

      const targetQuality =
        freshVideo.qualities.find((q) => q.quality === preferredQuality) ??
        freshVideo.qualities[0];

      setOnlineVideo(freshVideo);
      setSelectedQuality(targetQuality.quality);
      void startVideoDownload(freshVideo, targetQuality);
    } catch (error) {
      console.error('Failed to re-download lesson:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setOfflineNotDownloaded(true);
      } else {
        setRedownloadError(t('watch.downloadErrors.failed'));
      }
    } finally {
      setRedownloading(false);
    }
  };

  const renderDownloadError = (task: DownloadTaskState) => {
    if (task.status === 'cancelled') {
      return t('watch.downloadErrors.cancelled');
    }
    if (task.errorCode === 'OFFLINE') {
      return t('watch.downloadErrors.offline');
    }
    if (task.errorCode === 'INSUFFICIENT_STORAGE') {
      if (
        typeof task.requiredBytes === 'number' &&
        typeof task.availableBytes === 'number'
      ) {
        return t('watch.downloadErrors.insufficientSpaceDetailed', {
          needed: formatBytes(task.requiredBytes),
          free: formatBytes(task.availableBytes),
        });
      }
      return t('watch.downloadErrors.insufficientSpace');
    }
    return t('watch.downloadErrors.failed');
  };

  if (loading) {
    return (
      <section className="space-y-4 text-start" aria-busy="true">
        <div className="aspect-video w-full animate-pulse rounded-xl bg-slate-200" />
        <div className="h-6 w-2/3 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
      </section>
    );
  }

  // Only show unconfigured warning when there is also no local offline copy.
  if (!localCopy && !isSupabaseConfigured) {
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

  if (!localCopy && offlineNotDownloaded) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
        <h1 className="text-lg font-semibold text-amber-950">
          {t('offline.needsInternetTitle')}
        </h1>
        <p className="mt-1 text-sm text-amber-900">
          {t('offline.watchNotDownloadedBody')}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            to="/downloads"
            className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            {t('nav.downloads')}
          </Link>
          <Link
            to="/library"
            className="inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white ps-4 pe-4 text-sm font-medium text-amber-950 hover:bg-amber-100"
          >
            {t('watch.backToLibrary')}
          </Link>
        </div>
      </section>
    );
  }

  if (!localCopy && errorMessage) {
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
          <Link
            to="/downloads"
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white ps-4 pe-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {t('nav.downloads')}
          </Link>
        </div>
      </section>
    );
  }

  const displayMeta = localCopy
    ? {
        title: localCopy.record.title,
        description: localCopy.record.description,
        teacher_name: localCopy.record.teacher_name,
        language: localCopy.record.language,
        topic: localCopy.record.topic,
        license: localCopy.record.license,
      }
    : onlineVideo;

  if (notFound || !displayMeta) {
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

  const posterUrl = localCopy
    ? localPosterUrl
    : isOnline
      ? getThumbnailPublicUrl(onlineVideo?.thumbnail_path)
      : null;

  const isDownloading =
    downloadTask?.status === 'downloading' || downloadTask?.status === 'saving';

  return (
    <section className="space-y-4 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={localCopy && !isOnline ? '/downloads' : '/library'}
          className="inline-flex min-h-11 items-center text-sm font-medium text-slate-700 hover:text-slate-900"
        >
          {localCopy && !isOnline
            ? t('watch.backToDownloads')
            : t('watch.backToLibrary')}
        </Link>

        {localCopy && (
          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 ps-3 pe-3 py-1 text-xs font-semibold text-emerald-900">
            {t('watch.offlineCopyBadge')}
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="aspect-video w-full bg-slate-950">
          {localCopy ? (
            localPlaybackFailed ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center">
                <p className="max-w-md text-sm text-rose-200">
                  {t('watch.localPlaybackError')}
                </p>
                {redownloadError && (
                  <p className="text-xs text-amber-200">{redownloadError}</p>
                )}
                {!isOnline && (
                  <p className="text-xs text-slate-300">
                    {t('watch.redownloadNeedsInternet')}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={!isOnline || !isSupabaseConfigured || redownloading}
                    onClick={() => void handleDeleteAndRedownload()}
                    className="min-h-11 rounded-lg bg-white ps-4 pe-4 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {redownloading
                      ? t('watch.redownloading')
                      : t('watch.deleteAndRedownload')}
                  </button>
                  <button
                    type="button"
                    disabled={deletingDownload}
                    onClick={() => void handleDeleteLocalCopy()}
                    className="min-h-11 rounded-lg border border-rose-300 bg-rose-950/60 ps-4 pe-4 text-xs font-medium text-rose-100 hover:bg-rose-900/80 disabled:opacity-50"
                  >
                    {t('watch.deleteDownload')}
                  </button>
                </div>
              </div>
            ) : localVideoUrl ? (
              <video
                ref={videoRef}
                key={localVideoUrl}
                src={localVideoUrl}
                poster={posterUrl ?? undefined}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={handleTimeUpdate}
                onPause={handlePause}
                onEnded={handleEnded}
                onError={() => setLocalPlaybackFailed(true)}
                className="h-full w-full"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-slate-300">
                {t('watch.loadingVideo')}
              </div>
            )
          ) : (
            <>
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
                    className="min-h-11 rounded-lg bg-white ps-4 pe-4 text-xs font-semibold text-slate-900 hover:bg-slate-100"
                  >
                    {t('library.retry')}
                  </button>
                </div>
              )}

              {!loadingUrl && !urlError && !signedUrl && (
                <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-slate-300">
                  {!isOnline
                    ? t('offline.needsInternetBody')
                    : t('watch.noFileAvailable')}
                </div>
              )}

              {!loadingUrl && !urlError && signedUrl && (
                <video
                  ref={videoRef}
                  key={signedUrl}
                  src={signedUrl}
                  poster={posterUrl ?? undefined}
                  controls
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={handleLoadedMetadata}
                  onTimeUpdate={handleTimeUpdate}
                  onPause={handlePause}
                  onEnded={handleEnded}
                  className="h-full w-full"
                />
              )}
            </>
          )}
        </div>

        {resumedAtSeconds !== null && (
          <div className="border-t border-slate-200 bg-slate-50 ps-4 pe-4 py-1.5 text-xs text-slate-600">
            {t('watch.resumedFrom', { time: formatTime(resumedAtSeconds) })}
          </div>
        )}

        {/* Download & quality controls bar */}
        {localCopy ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-emerald-50/60 ps-4 pe-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-950">
              <span className="font-semibold">{t('watch.downloadedLabel')}</span>
              <span className="rounded-md bg-white/80 ps-2 pe-2 py-0.5 font-medium text-emerald-900 border border-emerald-200">
                {localCopy.record.quality} ·{' '}
                {formatBytes(localCopy.record.size_bytes)}
              </span>
            </div>

            <button
              type="button"
              disabled={deletingDownload}
              onClick={() => void handleDeleteLocalCopy()}
              className="min-h-11 rounded-lg border border-rose-300 bg-white ps-3.5 pe-3.5 text-xs font-medium text-rose-800 hover:bg-rose-50 disabled:opacity-60"
            >
              {deletingDownload
                ? t('watch.deletingDownload')
                : t('watch.deleteDownload')}
            </button>
          </div>
        ) : (
          onlineVideo &&
          onlineVideo.qualities.length > 0 && (
            <div className="space-y-3 border-t border-slate-200 bg-slate-50 ps-4 pe-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {t('watch.qualityLabel')}:
                  </span>
                  {onlineVideo.qualities.map((item) => {
                    const isSelected = item.quality === activeQuality?.quality;
                    return (
                      <button
                        key={item.quality}
                        type="button"
                        disabled={isDownloading}
                        onClick={() => setSelectedQuality(item.quality)}
                        className={[
                          'min-h-11 rounded-lg ps-3 pe-3 text-xs font-medium transition-colors disabled:opacity-60',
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

                {!isDownloading && activeQuality && (
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={handleStartDownload}
                    className="min-h-11 rounded-lg bg-slate-900 ps-4 pe-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t('watch.downloadOffline')} ({activeQuality.quality} ·{' '}
                    {formatBytes(activeQuality.size_bytes)})
                  </button>
                )}
              </div>

              {isDownloading && downloadTask && (
                <div className="space-y-2" aria-live="polite">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-700">
                    <span>
                      {downloadTask.status === 'saving'
                        ? t('watch.savingOffline')
                        : t('watch.downloadingProgress', {
                            loaded: formatBytes(downloadTask.loaded),
                            total: formatBytes(downloadTask.total),
                            percent: downloadTask.percent,
                          })}
                    </span>
                    <button
                      type="button"
                      onClick={() => id && cancelVideoDownload(id)}
                      className="min-h-11 rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-xs font-medium text-slate-800 hover:bg-slate-100"
                    >
                      {t('watch.cancelDownload')}
                    </button>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-slate-900 transition-all duration-150"
                      style={{ width: `${downloadTask.percent}%` }}
                    />
                  </div>
                </div>
              )}

              {downloadTask &&
                (downloadTask.status === 'error' ||
                  downloadTask.status === 'cancelled') && (
                  <p
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 ps-3 pe-3 py-2 text-xs text-rose-900"
                  >
                    {renderDownloadError(downloadTask)}
                  </p>
                )}
            </div>
          )
        )}

        <div className="space-y-3 p-5">
          <h1 className="text-xl font-semibold text-slate-900">
            {displayMeta.title}
          </h1>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-1 font-medium text-slate-800">
              {t('library.byTeacher', { name: displayMeta.teacher_name })}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-1 font-medium text-slate-800">
              {getVideoLanguageLabel(displayMeta.language)}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-1 font-medium text-slate-800">
              {t(`topics.${displayMeta.topic}`, {
                defaultValue: displayMeta.topic,
              })}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-1 font-medium text-slate-800">
              {t('watch.licenseLabel')}: {displayMeta.license}
            </span>
          </div>

          {displayMeta.description && (
            <p className="whitespace-pre-line pt-1 text-sm leading-relaxed text-slate-700">
              {displayMeta.description}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
