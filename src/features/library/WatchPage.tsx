import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Icon,
  ProgressBar,
  SectionLabel,
  Skeleton,
} from '../../components/ui';
import {
  formatBytes,
  getQualityLabel,
  getVideoLanguageLabel,
} from '../../lib/constants';
import type { PublicVideoRow, VideoQuality } from '../../lib/database.types';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../auth/useAuth';
import {
  cancelVideoDownload,
  clearDownloadTask,
  startVideoDownload,
  useDownloadTask,
  type DownloadTaskState,
} from '../offline/downloadService';
import type { DownloadedVideoRecord } from '../offline/offlineDb';
import {
  deleteDownloadedVideo,
  getDownloadedVideoWithBlob,
  getPlaybackProgress,
  listDownloadedVideos,
  readLibraryCache,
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
import { VideoCard } from './VideoCard';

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
  const {
    session,
    role,
    profile,
    profileError,
    profileMissing,
    loading: authLoading,
  } = useAuth();
  const isStudent = role === 'student';
  const isAuthResolving =
    Boolean(session) &&
    !role &&
    (authLoading || (!profile && !profileError && !profileMissing));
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

  // Read-only cached library & downloaded records for "More lessons" strip (zero new queries).
  const [cachedLibrary, setCachedLibrary] = useState<PublicVideoRow[]>([]);
  const [downloadsMap, setDownloadsMap] = useState<
    Map<string, DownloadedVideoRecord>
  >(() => new Map());

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const savedProgressRef = useRef<number>(0);
  const appliedResumeSrcRef = useRef<string | null>(null);
  const lastSavedAtRef = useRef<number>(0);
  const lastSavedSecondsRef = useRef<number>(-1);
  const latestSecondsRef = useRef<number>(0);
  const activeVideoIdRef = useRef<string | undefined>(id);

  // Fully reset lesson state, playback refs, and localCopy (which revokes previous object URLs) on id change.
  useEffect(() => {
    activeVideoIdRef.current = id;
    savedProgressRef.current = 0;
    appliedResumeSrcRef.current = null;
    lastSavedAtRef.current = 0;
    lastSavedSecondsRef.current = -1;
    latestSecondsRef.current = 0;

    setLocalCopy(null);
    setOnlineVideo(null);
    setSelectedQuality('');
    setSignedUrl(null);
    setLoadingUrl(false);
    setUrlError(null);
    setLoading(true);
    setNotFound(false);
    setOfflineNotDownloaded(false);
    setErrorMessage(null);
    setResumedAtSeconds(null);
    setLocalPlaybackFailed(false);
    setRedownloadError(null);

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0 });
    }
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

  // Read cached library & (for students) downloaded map from IndexedDB only for "More lessons".
  useEffect(() => {
    let cancelled = false;
    const loadCachedStrip = async () => {
      try {
        const [cached, downloaded] = await Promise.all([
          readLibraryCache(),
          isStudent ? listDownloadedVideos() : Promise.resolve([]),
        ]);
        if (cancelled) return;
        setCachedLibrary(cached?.videos ?? []);
        setDownloadsMap(new Map(downloaded.map((item) => [item.id, item])));
      } catch {
        // Non-fatal: strip simply stays hidden if IndexedDB is unavailable.
      }
    };
    void loadCachedStrip();
    return () => {
      cancelled = true;
    };
  }, [id, localCopy, isStudent]);

  const loadVideo = useCallback(async () => {
    const targetId = id;
    if (!targetId) {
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
        getDownloadedVideoWithBlob(targetId),
        getPlaybackProgress(targetId),
      ]);

      if (activeVideoIdRef.current !== targetId) return;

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
      if (activeVideoIdRef.current !== targetId) return;
      setLocalCopy(null);
    }

    // 2. Not downloaded locally -> require Supabase configuration + online status.
    if (!isSupabaseConfigured) {
      if (activeVideoIdRef.current !== targetId) return;
      setOnlineVideo(null);
      setLoading(false);
      return;
    }

    if (!isOnline) {
      if (activeVideoIdRef.current !== targetId) return;
      setOnlineVideo(null);
      setOfflineNotDownloaded(true);
      setLoading(false);
      return;
    }

    try {
      const row = await fetchPublicVideoById(targetId);
      if (activeVideoIdRef.current !== targetId) return;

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
      if (activeVideoIdRef.current !== targetId) return;
      console.error('Failed to load lesson:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setOfflineNotDownloaded(true);
      } else {
        setErrorMessage(t('watch.loadErrorBody'));
      }
    } finally {
      if (activeVideoIdRef.current === targetId) {
        setLoading(false);
      }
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
      if (!cancelled && activeVideoIdRef.current === id && local) {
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
    const targetId = id;
    if (localCopy || !activeQuality || !isOnline || !targetId) {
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
      if (activeVideoIdRef.current !== targetId) return;
      setSignedUrl(url);
    } catch (error) {
      if (activeVideoIdRef.current !== targetId) return;
      console.error('Failed to load playback URL:', error);
      setSignedUrl(null);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setUrlError(t('offline.needsInternetBody'));
      } else {
        setUrlError(t('watch.playbackError'));
      }
    } finally {
      if (activeVideoIdRef.current === targetId) {
        setLoadingUrl(false);
      }
    }
  }, [id, localCopy, activeQuality, isOnline, t]);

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
    if (!isStudent || !onlineVideo || !activeQuality) return;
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
    if (!isStudent || !id || !localCopy) return;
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
      if (activeVideoIdRef.current !== id) return;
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
      if (activeVideoIdRef.current !== id) return;
      console.error('Failed to re-download lesson:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setOfflineNotDownloaded(true);
      } else {
        setRedownloadError(t('watch.downloadErrors.failed'));
      }
    } finally {
      if (activeVideoIdRef.current === id) {
        setRedownloading(false);
      }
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

  const currentTopic = displayMeta?.topic ?? null;
  const currentLanguage = displayMeta?.language ?? null;

  const moreLessons = useMemo(() => {
    if (!id || cachedLibrary.length === 0) return [];
    const others = cachedLibrary.filter((v) => v.id !== id);
    if (!currentTopic && !currentLanguage) return others.slice(0, 4);

    // Prioritize lessons sharing topic or language while keeping order deterministic.
    const scored = [...others].sort((a, b) => {
      const scoreA =
        (a.topic === currentTopic ? 2 : 0) +
        (a.language === currentLanguage ? 1 : 0);
      const scoreB =
        (b.topic === currentTopic ? 2 : 0) +
        (b.language === currentLanguage ? 1 : 0);
      return scoreB - scoreA;
    });
    return scored.slice(0, 4);
  }, [cachedLibrary, id, currentTopic, currentLanguage]);

  if (loading) {
    return (
      <section className="space-y-5 text-start" aria-busy="true">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="aspect-video w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <Skeleton className="h-8 w-3/4" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-20 w-full" />
          </div>
          <div className="lg:col-span-5">
            <Skeleton className="h-44 w-full rounded-2xl" />
          </div>
        </div>
      </section>
    );
  }

  // Only show unconfigured warning when there is also no local offline copy.
  if (!localCopy && !isSupabaseConfigured) {
    return (
      <Alert variant="warning" title={t('routes.watchTitle')}>
        {t('auth.notConfiguredBody')}
      </Alert>
    );
  }

  if (!localCopy && offlineNotDownloaded) {
    return (
      <EmptyState
        icon="wifi-off"
        title={t('offline.needsInternetTitle')}
        description={t('offline.watchNotDownloadedBody')}
        actions={
          isStudent ? (
            <>
              <ButtonLink to="/downloads" variant="primary" size="md">
                <Icon name="download" size={16} />
                <span>{t('nav.downloads')}</span>
              </ButtonLink>
              <ButtonLink to="/library" variant="secondary" size="md">
                {t('watch.backToLibrary')}
              </ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink to="/library" variant="primary" size="md">
                {t('watch.backToLibrary')}
              </ButtonLink>
              {!session && (
                <ButtonLink
                  to="/login"
                  state={{ from: id ? `/watch/${id}` : '/library' }}
                  variant="secondary"
                  size="md"
                >
                  <Icon name="user" size={16} />
                  <span>{t('nav.login')}</span>
                </ButtonLink>
              )}
            </>
          )
        }
      />
    );
  }

  if (!localCopy && errorMessage) {
    return (
      <Alert
        variant="danger"
        title={t('watch.loadErrorTitle')}
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void loadVideo()}
            >
              {t('library.retry')}
            </Button>
            <ButtonLink to="/library" variant="secondary" size="sm">
              {t('watch.backToLibrary')}
            </ButtonLink>
            {isStudent && (
              <ButtonLink to="/downloads" variant="ghost" size="sm">
                {t('nav.downloads')}
              </ButtonLink>
            )}
          </>
        }
      >
        {errorMessage}
      </Alert>
    );
  }

  if (notFound || !displayMeta) {
    return (
      <EmptyState
        icon="library"
        title={t('watch.notFoundTitle')}
        description={t('watch.notFoundBody')}
        actions={
          <ButtonLink to="/library" variant="primary" size="md">
            {t('watch.backToLibrary')}
          </ButtonLink>
        }
      />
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
    <section className="space-y-6 text-start">
      {/* Top breadcrumb & offline status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={localCopy && !isOnline && isStudent ? '/downloads' : '/library'}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl text-sm font-semibold text-muted transition-colors hover:text-ink"
        >
          <Icon name="arrow-start" size={17} className="rtl:scale-x-[-1]" />
          <span>
            {localCopy && !isOnline && isStudent
              ? t('watch.backToDownloads')
              : t('watch.backToLibrary')}
          </span>
        </Link>

        {localCopy && (
          <Badge variant="success" className="kora-pop">
            <Icon name="check-circle" size={14} />
            <span>{t('watch.offlineCopyBadge')}</span>
          </Badge>
        )}
      </div>

      {/* Large cinematic player area */}
      <div className="overflow-hidden rounded-2xl border border-border bg-black">
        <div className="mx-auto aspect-video w-full bg-black lg:max-h-[58vh] lg:max-w-[calc(58vh*16/9)]">
          {localCopy ? (
            localPlaybackFailed ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-5 text-center">
                <Icon
                  name="alert-triangle"
                  size={28}
                  className="text-on-media-danger"
                />
                <p className="max-w-md text-sm font-medium text-[#f5f5f4]">
                  {t('watch.localPlaybackError')}
                </p>
                {redownloadError && (
                  <p className="text-xs text-on-media-warning">
                    {redownloadError}
                  </p>
                )}
                {!isOnline && (
                  <p className="text-xs text-[#b4b4bb]">
                    {t('watch.redownloadNeedsInternet')}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!isOnline || !isSupabaseConfigured}
                    loading={redownloading}
                    onClick={() => void handleDeleteAndRedownload()}
                  >
                    {redownloading
                      ? t('watch.redownloading')
                      : t('watch.deleteAndRedownload')}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={deletingDownload}
                    onClick={() => void handleDeleteLocalCopy()}
                    className="border-on-media-danger/60 text-on-media-danger hover:bg-on-media-danger/15"
                  >
                    <Icon name="trash" size={15} />
                    <span>{t('watch.deleteDownload')}</span>
                  </Button>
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
              <div className="flex h-full w-full items-center justify-center text-sm text-[#b4b4bb]">
                {t('watch.loadingVideo')}
              </div>
            )
          ) : (
            <>
              {loadingUrl && (
                <div className="flex h-full w-full items-center justify-center text-sm text-[#b4b4bb]">
                  {t('watch.loadingVideo')}
                </div>
              )}

              {!loadingUrl && urlError && (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-5 text-center">
                  <p className="max-w-md text-sm text-on-media-danger">
                    {urlError}
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void loadPlaybackUrl()}
                  >
                    {t('library.retry')}
                  </Button>
                </div>
              )}

              {!loadingUrl && !urlError && !signedUrl && (
                <div className="flex h-full w-full items-center justify-center p-5 text-center text-sm text-[#b4b4bb]">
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
          <div className="flex items-center gap-2 border-t border-border bg-surface px-4 py-2 text-xs font-medium text-muted">
            <Icon name="clock" size={14} className="text-accent-ink" />
            <span>
              {t('watch.resumedFrom', { time: formatTime(resumedAtSeconds) })}
            </span>
          </div>
        )}
      </div>

      {/* Lesson info + Prominent Download for Offline card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Main info column */}
        <div className="space-y-5 lg:col-span-7">
          <div className="space-y-3">
            <h1 className="heading-page text-ink">{displayMeta.title}</h1>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">
                <Icon name="user" size={13} />
                <span>
                  {t('library.byTeacher', { name: displayMeta.teacher_name })}
                </span>
              </Badge>
              <Badge variant="neutral">
                <Icon name="globe" size={13} />
                <span>{getVideoLanguageLabel(displayMeta.language)}</span>
              </Badge>
              <Badge
                variant="neutral"
                className="border-accent-border bg-accent-soft text-accent-ink"
              >
                {t(`topics.${displayMeta.topic}`, {
                  defaultValue: displayMeta.topic,
                })}
              </Badge>
            </div>
          </div>

          {displayMeta.description && (
            <Card padding="md">
              <p className="max-w-[65ch] whitespace-pre-line text-sm leading-relaxed text-ink/90 sm:text-base">
                {displayMeta.description}
              </p>
            </Card>
          )}
        </div>

        {/* Prominent "Download for offline" card */}
        <div className="lg:col-span-5">
          {localCopy ? (
            <Card variant="raised" padding="md" className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <SectionLabel>{t('watch.downloadCardKicker')}</SectionLabel>
                  <h2 className="text-base font-bold text-ink">
                    {t('watch.downloadedLabel')}
                  </h2>
                </div>
                <span className="kora-pop flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-success-border bg-success-bg text-success-ink">
                  <Icon name="check-circle" size={20} />
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">
                  {getQualityLabel(
                    localCopy.record.quality,
                    t('watch.qualityStandard'),
                  )}{' '}
                  · {formatBytes(localCopy.record.size_bytes)}
                </Badge>
              </div>

              <Button
                variant="danger"
                size="md"
                fullWidth
                loading={deletingDownload}
                onClick={() => void handleDeleteLocalCopy()}
              >
                <Icon name="trash" size={16} />
                <span>
                  {deletingDownload
                    ? t('watch.deletingDownload')
                    : t('watch.deleteDownload')}
                </span>
              </Button>
            </Card>
          ) : (
            onlineVideo &&
            onlineVideo.qualities.length > 0 && (
              <Card variant="accent" padding="md" className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <SectionLabel>{t('watch.downloadCardKicker')}</SectionLabel>
                    <h2 className="text-base font-bold text-ink">
                      {t('watch.downloadOffline')}
                    </h2>
                    <p className="text-xs leading-relaxed text-muted">
                      {t('watch.downloadCardHint')}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-accent-border bg-accent-soft text-accent-ink">
                    <Icon name="download" size={20} />
                  </span>
                </div>

                {/* Quality choices as segmented control */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-muted">
                    {t('watch.qualityLabel')}
                  </span>
                  <div
                    role="radiogroup"
                    aria-label={t('watch.qualityLabel')}
                    className="grid gap-1.5 rounded-xl border border-border bg-bg p-1"
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(onlineVideo.qualities.length, 3)}, minmax(0, 1fr))`,
                    }}
                  >
                    {onlineVideo.qualities.map((item) => {
                      const isSelected =
                        item.quality === activeQuality?.quality;
                      return (
                        <button
                          key={item.quality}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          disabled={isDownloading}
                          onClick={() => setSelectedQuality(item.quality)}
                          className={[
                            'flex min-h-11 flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center transition-colors disabled:opacity-60',
                            isSelected
                              ? 'border-accent-border bg-accent-soft text-accent-ink font-bold'
                              : 'border-transparent text-ink hover:bg-raised',
                          ].join(' ')}
                        >
                          <span className="text-xs font-bold leading-tight">
                            {getQualityLabel(
                              item.quality,
                              t('watch.qualityStandard'),
                            )}
                          </span>
                          <span
                            className={[
                              'text-[11px] leading-tight',
                              isSelected ? 'text-ink/80' : 'text-muted',
                            ].join(' ')}
                          >
                            {formatBytes(item.size_bytes)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isAuthResolving ? (
                  <div className="space-y-2" aria-busy="true">
                    <Skeleton className="h-11 w-full rounded-xl" />
                  </div>
                ) : !session ? (
                  <ButtonLink
                    to="/login"
                    state={{ from: id ? `/watch/${id}` : '/library' }}
                    variant="primary"
                    size="md"
                    fullWidth
                  >
                    <Icon name="user" size={17} />
                    <span>{t('watch.signInToDownload')}</span>
                  </ButtonLink>
                ) : !isStudent ? (
                  <Alert variant="info" icon="info">
                    {t('watch.studentOnlyDownloadNote')}
                  </Alert>
                ) : (
                  <>
                    {!isDownloading && activeQuality && (
                      <Button
                        variant="primary"
                        size="md"
                        fullWidth
                        disabled={!isOnline}
                        onClick={handleStartDownload}
                      >
                        <Icon name="download" size={17} />
                        <span>
                          {t('watch.downloadOffline')} (
                          {getQualityLabel(
                            activeQuality.quality,
                            t('watch.qualityStandard'),
                          )}{' '}
                          · {formatBytes(activeQuality.size_bytes)})
                        </span>
                      </Button>
                    )}

                    {isDownloading && downloadTask && (
                      <div className="space-y-3" aria-live="polite">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink">
                          <span>
                            {downloadTask.status === 'saving'
                              ? t('watch.savingOffline')
                              : t('watch.downloadingProgress', {
                                  loaded: formatBytes(downloadTask.loaded),
                                  total: formatBytes(downloadTask.total),
                                  percent: downloadTask.percent,
                                })}
                          </span>
                        </div>

                        <ProgressBar
                          value={downloadTask.percent}
                          label={t('watch.downloadOffline')}
                        />

                        <Button
                          variant="secondary"
                          size="sm"
                          fullWidth
                          onClick={() => id && cancelVideoDownload(id)}
                        >
                          <Icon name="x" size={15} />
                          <span>{t('watch.cancelDownload')}</span>
                        </Button>
                      </div>
                    )}

                    {downloadTask &&
                      (downloadTask.status === 'error' ||
                        downloadTask.status === 'cancelled') && (
                        <Alert variant="danger">
                          {renderDownloadError(downloadTask)}
                        </Alert>
                      )}
                  </>
                )}
              </Card>
            )
          )}
        </div>
      </div>

      {/* More lessons strip — read-only from cached library */}
      {moreLessons.length > 0 && (
        <section
          aria-labelledby="watch-more-heading"
          className="space-y-4 border-t border-border pt-8"
        >
          <div className="space-y-1">
            <SectionLabel>{t('watch.moreLessonsKicker')}</SectionLabel>
            <h2 id="watch-more-heading" className="heading-section text-ink">
              {t('watch.moreLessonsTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {moreLessons.map((lesson) => {
              const downloaded = isStudent
                ? downloadsMap.get(lesson.id)
                : undefined;
              return (
                <VideoCard
                  key={lesson.id}
                  video={lesson}
                  isDownloaded={Boolean(downloaded)}
                  localThumbnailBlob={downloaded?.thumbnail ?? null}
                />
              );
            })}
          </div>
        </section>
      )}
    </section>
  );
}
