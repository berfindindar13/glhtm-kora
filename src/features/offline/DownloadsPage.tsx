import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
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
import { getTitleGradient } from '../library/titleGradient';
import { BlobThumbnail } from './BlobThumbnail';
import { clearDownloadTask } from './downloadService';
import type { DownloadedVideoRecord } from './offlineDb';
import {
  deleteAllDownloadedVideos,
  deleteDownloadedVideo,
  getKoraDownloadsUsage,
  getStorageEstimate,
  listDownloadedVideos,
  type StorageEstimateInfo,
} from './offlineStorage';

function ltrBytes(bytes: number): string {
  return `\u2066${formatBytes(bytes)}\u2069`;
}

export function DownloadsPage() {
  const { t } = useTranslation();

  const [downloads, setDownloads] = useState<DownloadedVideoRecord[]>([]);
  const [koraUsedBytes, setKoraUsedBytes] = useState(0);
  const [estimate, setEstimate] = useState<StorageEstimateInfo>({
    supported: false,
    usage: null,
    quota: null,
    available: null,
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);

  const loadDownloads = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [items, usageInfo, storageEst] = await Promise.all([
        listDownloadedVideos(),
        getKoraDownloadsUsage(),
        getStorageEstimate(),
      ]);
      setDownloads(items);
      setKoraUsedBytes(usageInfo.totalBytes);
      setEstimate(storageEst);
    } catch (error) {
      console.error('Failed to load offline downloads:', error);
      setErrorMessage(t('downloads.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadDownloads();
  }, [loadDownloads]);

  const handleDeleteOne = async (videoId: string) => {
    setDeletingId(videoId);
    setErrorMessage(null);
    try {
      await deleteDownloadedVideo(videoId);
      clearDownloadTask(videoId);
      setConfirmDeleteId(null);
      await loadDownloads();
    } catch (error) {
      console.error('Failed to delete downloaded video:', error);
      setErrorMessage(t('downloads.deleteError'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteAll = async () => {
    setDeletingAll(true);
    setErrorMessage(null);
    try {
      const ids = downloads.map((item) => item.id);
      await deleteAllDownloadedVideos();
      for (const id of ids) {
        clearDownloadTask(id);
      }
      setConfirmDeleteAll(false);
      setConfirmDeleteId(null);
      await loadDownloads();
    } catch (error) {
      console.error('Failed to delete all downloaded videos:', error);
      setErrorMessage(t('downloads.deleteError'));
    } finally {
      setDeletingAll(false);
    }
  };

  const usedPercent =
    estimate.supported &&
    estimate.quota &&
    estimate.quota > 0 &&
    estimate.usage !== null
      ? Math.min(100, Math.round((estimate.usage / estimate.quota) * 100))
      : null;

  const koraSharePercent =
    estimate.supported && estimate.quota && estimate.quota > 0
      ? Math.min(100, Math.round((koraUsedBytes / estimate.quota) * 100))
      : null;

  const barPercent = Math.max(
    koraUsedBytes > 0 ? 2 : 0,
    koraSharePercent ?? usedPercent ?? 0,
  );

  return (
    <section className="space-y-6 text-start">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <SectionLabel>{t('downloads.kicker')}</SectionLabel>
          <h1 className="heading-page text-ink">
            {t('routes.downloadsTitle')}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            {t('downloads.subtitle')}
          </p>
        </div>

        {!loading && downloads.length > 0 && !confirmDeleteAll && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setConfirmDeleteId(null);
              setConfirmDeleteAll(true);
            }}
            className="text-danger-ink hover:bg-danger-bg"
          >
            <Icon name="trash" size={15} />
            <span>{t('downloads.deleteAllButton')}</span>
          </Button>
        )}
      </div>

      {/* Error banner */}
      {errorMessage && (
        <Alert
          variant="danger"
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadDownloads()}
              >
                {t('library.retry')}
              </Button>
              <ButtonLink to="/library" variant="primary" size="sm">
                {t('downloads.browseLibrary')}
              </ButtonLink>
            </>
          }
        >
          {errorMessage}
        </Alert>
      )}

      {/* Inline delete-all confirmation */}
      {confirmDeleteAll && (
        <Alert
          variant="danger"
          title={t('downloads.confirmDeleteAllPrompt', {
            count: downloads.length,
          })}
          actions={
            <>
              <Button
                variant="danger"
                size="sm"
                loading={deletingAll}
                onClick={() => void handleDeleteAll()}
              >
                <Icon name="trash" size={15} />
                <span>
                  {deletingAll
                    ? t('downloads.deleting')
                    : t('downloads.confirmDeleteAllButton')}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={deletingAll}
                onClick={() => setConfirmDeleteAll(false)}
              >
                {t('downloads.cancelButton')}
              </Button>
            </>
          }
        />
      )}

      {/* Storage summary card */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-raised text-accent-ink">
              <Icon name="smartphone" size={17} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">
                {t('downloads.storageTitle')}
              </h2>
              <p className="text-xs font-semibold text-accent-ink">
                {t('downloads.storageSummary', {
                  count: downloads.length,
                  size: ltrBytes(koraUsedBytes),
                })}
              </p>
            </div>
          </div>
        </div>

        {estimate.supported &&
        estimate.quota !== null &&
        estimate.usage !== null &&
        estimate.available !== null ? (
          <div className="space-y-2">
            <ProgressBar
              value={barPercent}
              label={t('downloads.storageTitle')}
              tone="accent"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>
                {t('downloads.deviceUsed', {
                  used: ltrBytes(estimate.usage),
                  quota: ltrBytes(estimate.quota),
                })}
              </span>
              <span className="font-semibold text-ink">
                {t('downloads.deviceFree', {
                  free: ltrBytes(estimate.available),
                })}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted">
            {t('downloads.storageUnavailable')}
          </p>
        )}
      </Card>

      {/* Loading skeleton grid */}
      {loading && (
        <div
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
        >
          {[0, 1, 2].map((idx) => (
            <Card key={idx} padding="none" className="overflow-hidden">
              <Skeleton className="aspect-video w-full rounded-none" />
              <div className="space-y-2.5 p-4">
                <Skeleton className="h-5 w-4/5" />
                <Skeleton className="h-3.5 w-1/2" />
                <div className="flex gap-2 pt-2">
                  <Skeleton className="h-11 flex-1" />
                  <Skeleton className="h-11 w-11" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && downloads.length === 0 && (
        <EmptyState
          icon="download"
          title={t('downloads.emptyTitle')}
          description={t('downloads.emptySubtitle')}
          actions={
            <ButtonLink to="/library" variant="primary" size="md">
              <Icon name="library" size={17} />
              <span>{t('downloads.browseLibrary')}</span>
            </ButtonLink>
          }
        />
      )}

      {/* Downloaded lessons grid */}
      {!loading && downloads.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {downloads.map((video) => {
            const isDeleting = deletingId === video.id;
            const isConfirming = confirmDeleteId === video.id;
            const topicLabel = t(`topics.${video.topic}`, {
              defaultValue: video.topic,
            });

            const gradientFallback = (
              <div
                style={{ background: getTitleGradient(video.title) }}
                className="relative flex h-full w-full items-center justify-center overflow-hidden p-4"
              >
                <div
                  aria-hidden="true"
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#111113]/80 text-white transition-transform duration-150 group-hover:scale-[1.02] group-active:scale-[1.02]"
                >
                  <Icon name="play" size={18} className="ms-0.5" />
                </div>
              </div>
            );

            return (
              <article
                key={video.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface text-start transition-colors hover:border-border-strong"
              >
                <Link
                  to={`/watch/${video.id}`}
                  className="group block rounded-t-2xl"
                >
                  <div
                    style={{ background: getTitleGradient(video.title) }}
                    className="relative aspect-video w-full overflow-hidden"
                  >
                    <div className="h-full w-full transition-transform duration-150 group-hover:scale-[1.02] group-active:scale-[1.02]">
                      <BlobThumbnail
                        blob={video.thumbnail}
                        alt={video.title}
                        fallbackLabel={video.language}
                        fallback={gradientFallback}
                      />
                    </div>

                    {video.thumbnail && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-2.5 end-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-[#111113]/90 text-white transition-transform duration-150 group-hover:scale-[1.02] group-active:scale-[1.02]"
                      >
                        <Icon name="play" size={14} className="ms-0.5" />
                      </span>
                    )}

                    <Badge
                      variant="accent"
                      className="absolute top-2.5 start-2.5 shadow-sm"
                    >
                      <span>
                        {getQualityLabel(
                          video.quality,
                          t('watch.qualityStandard'),
                        )}{' '}
                        · {formatBytes(video.size_bytes)}
                      </span>
                    </Badge>

                    <Badge
                      variant="overlay"
                      className="absolute top-2.5 end-2.5"
                    >
                      {getVideoLanguageLabel(video.language)}
                    </Badge>
                  </div>
                </Link>

                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="space-y-1.5">
                    <Link
                      to={`/watch/${video.id}`}
                      className="block rounded-md focus-visible:outline-2"
                    >
                      <h2 className="line-clamp-2 text-base font-bold leading-snug text-ink hover:text-accent-ink">
                        {video.title}
                      </h2>
                    </Link>

                    <p className="flex items-center gap-1.5 truncate text-xs text-muted">
                      <Icon name="user" size={13} className="shrink-0" />
                      <span className="truncate">
                        {t('library.byTeacher', { name: video.teacher_name })}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="neutral">{topicLabel}</Badge>
                  </div>

                  <div className="mt-auto flex items-center gap-2 border-t border-border pt-3">
                    {isConfirming ? (
                      <div className="flex w-full items-center gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          fullWidth
                          loading={isDeleting}
                          disabled={deletingAll}
                          onClick={() => void handleDeleteOne(video.id)}
                        >
                          <Icon name="trash" size={14} />
                          <span>
                            {isDeleting
                              ? t('downloads.deleting')
                              : t('downloads.confirmDeleteButton')}
                          </span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isDeleting || deletingAll}
                          aria-label={t('downloads.cancelButton')}
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-w-11 shrink-0 ps-0 pe-0"
                        >
                          <Icon name="x" size={16} />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <ButtonLink
                          to={`/watch/${video.id}`}
                          variant="primary"
                          size="sm"
                          fullWidth
                        >
                          <Icon name="play" size={14} />
                          <span>{t('downloads.playButton')}</span>
                        </ButtonLink>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isDeleting || deletingAll}
                          aria-label={t('downloads.deleteButton')}
                          title={t('downloads.deleteButton')}
                          onClick={() => {
                            setConfirmDeleteAll(false);
                            setConfirmDeleteId(video.id);
                          }}
                          className="min-w-11 shrink-0 border border-border ps-0 pe-0 text-danger-ink hover:border-danger-border hover:bg-danger-bg"
                        >
                          <Icon name="trash" size={16} />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
