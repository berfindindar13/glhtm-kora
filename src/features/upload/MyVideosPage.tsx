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
  type BadgeVariant,
  type IconName,
} from '../../components/ui';
import { formatBytes, getVideoLanguageLabel } from '../../lib/constants';
import type { VideoStatus } from '../../lib/database.types';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../auth/useAuth';
import { getThumbnailPublicUrl } from '../library/libraryService';
import { getTitleGradient } from '../library/titleGradient';
import {
  isLikelyNetworkError,
  reportNetworkOffline,
  reportNetworkOnline,
  useOnlineStatus,
} from '../offline/useOnlineStatus';
import {
  deleteMyVideo,
  fetchMyVideos,
  type TeacherVideoItem,
} from './uploadService';

type StatusFilter = 'all' | VideoStatus;

const STATUS_META: Record<
  VideoStatus,
  { variant: BadgeVariant; icon: IconName }
> = {
  pending: { variant: 'info', icon: 'clock' },
  in_review: { variant: 'warning', icon: 'shield' },
  approved: { variant: 'success', icon: 'check-circle' },
  rejected: { variant: 'danger', icon: 'alert-triangle' },
};

const FILTER_ORDER: StatusFilter[] = [
  'all',
  'pending',
  'in_review',
  'approved',
  'rejected',
];

export function MyVideosPage() {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const { isOnline } = useOnlineStatus();

  const [videos, setVideos] = useState<TeacherVideoItem[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>(
    {},
  );

  const teacherId = session?.user.id ?? null;

  const loadVideos = useCallback(async () => {
    if (!isSupabaseConfigured || !teacherId) {
      setLoading(false);
      return;
    }

    if (!isOnline) {
      setLoading(false);
      setErrorMessage(null);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const items = await fetchMyVideos(teacherId);
      reportNetworkOnline();
      setVideos(items);
    } catch (error) {
      console.error('Failed to load teacher videos:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setErrorMessage(null);
      } else {
        setErrorMessage(t('myVideos.errorBody'));
      }
    } finally {
      setLoading(false);
    }
  }, [isOnline, teacherId, t]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const handleDelete = async (video: TeacherVideoItem) => {
    setDeletingId(video.id);
    setErrorMessage(null);
    try {
      await deleteMyVideo(video);
      setVideos((prev) => prev.filter((item) => item.id !== video.id));
      setConfirmDeleteId(null);
    } catch (error) {
      console.error('Failed to delete video:', error);
      setErrorMessage(t('myVideos.deleteError'));
    } finally {
      setDeletingId(null);
    }
  };

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: videos.length,
      pending: 0,
      in_review: 0,
      approved: 0,
      rejected: 0,
    };
    for (const v of videos) {
      counts[v.status] += 1;
    }
    return counts;
  }, [videos]);

  const filteredVideos = useMemo(
    () =>
      statusFilter === 'all'
        ? videos
        : videos.filter((video) => video.status === statusFilter),
    [videos, statusFilter],
  );

  if (!isSupabaseConfigured) {
    return (
      <section className="space-y-4 text-start">
        <SectionLabel>{t('myVideos.kicker')}</SectionLabel>
        <h1 className="heading-page text-ink">{t('routes.myVideosTitle')}</h1>
        <Alert variant="warning">{t('auth.notConfiguredBody')}</Alert>
      </section>
    );
  }

  return (
    <section className="space-y-6 text-start">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <SectionLabel>{t('myVideos.kicker')}</SectionLabel>
          <h1 className="heading-page text-ink">{t('routes.myVideosTitle')}</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            {t('myVideos.subtitle')}
          </p>
        </div>

        <ButtonLink to="/upload" variant="primary" size="md">
          <Icon name="upload" size={16} />
          <span>{t('myVideos.uploadNew')}</span>
        </ButtonLink>
      </div>

      {/* Offline alert */}
      {!isOnline && (
        <Alert
          variant="warning"
          icon="wifi-off"
          title={t('offline.needsInternetTitle')}
        >
          {t('offline.needsInternetBody')}
        </Alert>
      )}

      {/* Error alert */}
      {errorMessage && (
        <Alert
          variant="danger"
          title={t('myVideos.errorTitle')}
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadVideos()}
            >
              {t('library.retry')}
            </Button>
          }
        >
          {errorMessage}
        </Alert>
      )}

      {/* Status filter chips */}
      {!loading && videos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {FILTER_ORDER.map((filter) => {
            const active = statusFilter === filter;
            const count = statusCounts[filter];
            const label =
              filter === 'all'
                ? t('myVideos.filterAll')
                : t(`videoStatus.${filter}`);

            return (
              <button
                key={filter}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(filter)}
                className={[
                  'inline-flex min-h-11 items-center gap-2 rounded-full border ps-3.5 pe-3 text-xs font-semibold transition-colors',
                  active
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-border bg-surface text-muted hover:border-border-strong hover:text-ink',
                ].join(' ')}
              >
                <span>{label}</span>
                <span
                  className={[
                    'inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold',
                    active
                      ? 'bg-on-accent/15 text-on-accent'
                      : 'bg-raised text-ink',
                  ].join(' ')}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Loading skeleton rows */}
      {loading && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((idx) => (
            <Card key={idx} padding="sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <Skeleton className="aspect-video w-full shrink-0 sm:w-44" />
                <div className="flex-1 space-y-2.5">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-3.5 w-1/2" />
                  <div className="flex gap-2 pt-1">
                    <Skeleton className="h-6 w-20 rounded-full" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Empty state (no uploads yet) */}
      {!loading && isOnline && videos.length === 0 && !errorMessage && (
        <EmptyState
          icon="upload"
          title={t('myVideos.emptyTitle')}
          description={t('myVideos.emptySubtitle')}
          actions={
            <ButtonLink to="/upload" variant="primary" size="md">
              <Icon name="upload" size={16} />
              <span>{t('myVideos.uploadNew')}</span>
            </ButtonLink>
          }
        />
      )}

      {/* Empty state (filter has no matches) */}
      {!loading &&
        videos.length > 0 &&
        filteredVideos.length === 0 &&
        !errorMessage && (
          <EmptyState
            icon="search"
            title={t('myVideos.noFilterMatchesTitle')}
            description={t('myVideos.noFilterMatchesSubtitle')}
            actions={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStatusFilter('all')}
              >
                {t('myVideos.showAll')}
              </Button>
            }
          />
        )}

      {/* Video list */}
      {!loading && filteredVideos.length > 0 && (
        <div className="space-y-3.5">
          {filteredVideos.map((video) => {
            const canDelete =
              video.status === 'pending' || video.status === 'rejected';
            const isConfirming = confirmDeleteId === video.id;
            const isDeleting = deletingId === video.id;
            const statusMeta = STATUS_META[video.status];

            const submittedAt = new Date(video.created_at).toLocaleDateString(
              i18n.language,
              {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              },
            );
            const totalSize = (video.video_files ?? []).reduce(
              (sum, f) => sum + f.size_bytes,
              0,
            );
            const thumbUrl =
              !failedThumbIds[video.id] && isOnline
                ? getThumbnailPublicUrl(video.thumbnail_path)
                : null;

            return (
              <Card
                key={video.id}
                padding="none"
                className="overflow-hidden transition-colors hover:border-border-strong"
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
                  {/* Thumbnail */}
                  <div
                    style={{ background: getTitleGradient(video.title) }}
                    className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-border sm:w-44"
                  >
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={video.title}
                        loading="lazy"
                        onError={() =>
                          setFailedThumbIds((prev) => ({
                            ...prev,
                            [video.id]: true,
                          }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#f5c400]/40 bg-[#111113]/75 text-[#f5c400]">
                          <Icon name="film" size={17} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Metadata + actions */}
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <h2 className="text-base font-bold leading-snug text-ink sm:text-lg">
                          {video.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="neutral">
                            {getVideoLanguageLabel(video.language)}
                          </Badge>
                          <Badge variant="neutral">
                            {t(`topics.${video.topic}`, {
                              defaultValue: video.topic,
                            })}
                          </Badge>
                          <Badge variant="neutral">{video.license}</Badge>
                        </div>
                      </div>

                      <Badge variant={statusMeta.variant} className="shrink-0">
                        <Icon name={statusMeta.icon} size={13} />
                        <span>{t(`videoStatus.${video.status}`)}</span>
                      </Badge>
                    </div>

                    <p className="text-xs text-muted">
                      {submittedAt}
                      {totalSize > 0 ? ` · ${formatBytes(totalSize)}` : ''}
                    </p>

                    {video.status === 'rejected' && video.rejection_reason && (
                      <Alert
                        variant="danger"
                        title={t('myVideos.rejectionReasonLabel')}
                        className="p-3"
                      >
                        {video.rejection_reason}
                      </Alert>
                    )}

                    {/* Row actions */}
                    {(video.status === 'approved' || canDelete) && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                        {video.status === 'approved' && (
                          <ButtonLink
                            to={`/watch/${video.id}`}
                            variant="primary"
                            size="sm"
                          >
                            <Icon name="play" size={14} />
                            <span>{t('myVideos.watchLesson')}</span>
                          </ButtonLink>
                        )}

                        {canDelete && !isConfirming && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteId(video.id)}
                            className="border border-border text-danger-ink hover:border-danger-border hover:bg-danger-bg"
                          >
                            <Icon name="trash" size={15} />
                            <span>{t('myVideos.deleteButton')}</span>
                          </Button>
                        )}

                        {canDelete && isConfirming && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-danger-ink">
                              {t('myVideos.confirmDeletePrompt')}
                            </span>
                            <Button
                              variant="danger"
                              size="sm"
                              loading={isDeleting}
                              onClick={() => void handleDelete(video)}
                            >
                              <Icon name="trash" size={14} />
                              <span>
                                {isDeleting
                                  ? t('myVideos.deleting')
                                  : t('myVideos.confirmDeleteButton')}
                              </span>
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              {t('myVideos.cancelButton')}
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
