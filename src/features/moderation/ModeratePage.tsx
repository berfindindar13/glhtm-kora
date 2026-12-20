import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  SectionLabel,
  Skeleton,
  type BadgeVariant,
  type IconName,
} from '../../components/ui';
import { getVideoLanguageLabel } from '../../lib/constants';
import type { VideoStatus } from '../../lib/database.types';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  isLikelyNetworkError,
  reportNetworkOffline,
  reportNetworkOnline,
  useOnlineStatus,
} from '../offline/useOnlineStatus';
import {
  fetchModerationQueue,
  fetchRecentlyReviewed,
  fetchVideoForModeration,
  type ModerationVideoItem,
} from './moderationService';
import { ReviewPanel } from './ReviewPanel';

type ModerationTab = 'queue' | 'reviewed';

const STATUS_META: Record<
  VideoStatus,
  { variant: BadgeVariant; icon: IconName }
> = {
  pending: { variant: 'info', icon: 'clock' },
  in_review: { variant: 'warning', icon: 'shield' },
  approved: { variant: 'success', icon: 'check-circle' },
  rejected: { variant: 'danger', icon: 'alert-triangle' },
};

function formatWaitingTime(
  createdAtIso: string,
  t: (key: string, opts?: Record<string, unknown>) => string,
): string {
  const createdMs = new Date(createdAtIso).getTime();
  if (Number.isNaN(createdMs)) return '';
  const diffMinutes = Math.max(0, Math.floor((Date.now() - createdMs) / 60000));
  if (diffMinutes < 1) {
    return t('moderation.waitingJustNow');
  }
  if (diffMinutes < 60) {
    return t('moderation.waitingMinutes', { count: diffMinutes });
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return t('moderation.waitingHours', { count: diffHours });
  }
  const diffDays = Math.floor(diffHours / 24);
  return t('moderation.waitingDays', { count: diffDays });
}

export function ModeratePage() {
  const { t, i18n } = useTranslation();
  const { id: routeVideoId } = useParams();
  const navigate = useNavigate();
  const { isOnline } = useOnlineStatus();

  const [tab, setTab] = useState<ModerationTab>('queue');
  const [queue, setQueue] = useState<ModerationVideoItem[]>([]);
  const [reviewed, setReviewed] = useState<ModerationVideoItem[]>([]);
  const [directVideo, setDirectVideo] = useState<ModerationVideoItem | null>(
    null,
  );
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  const loadLists = useCallback(async () => {
    if (!isSupabaseConfigured) {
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
      const [queueItems, reviewedItems] = await Promise.all([
        fetchModerationQueue(),
        fetchRecentlyReviewed(),
      ]);
      reportNetworkOnline();
      setQueue(queueItems);
      setReviewed(reviewedItems);
    } catch (error) {
      console.error('Failed to load moderation queue:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setErrorMessage(null);
      } else {
        setErrorMessage(t('moderation.loadError'));
      }
    } finally {
      setLoading(false);
    }
  }, [isOnline, t]);

  useEffect(() => {
    void loadLists();
  }, [loadLists]);

  const selectedFromLists = routeVideoId
    ? (queue.find((v) => v.id === routeVideoId) ??
      reviewed.find((v) => v.id === routeVideoId) ??
      null)
    : null;

  // Fallback fetch if moderator navigates directly to /moderate/:id not in initial list.
  useEffect(() => {
    let cancelled = false;

    if (
      !routeVideoId ||
      selectedFromLists ||
      loading ||
      !isSupabaseConfigured ||
      !isOnline
    ) {
      setDirectVideo(null);
      return;
    }

    const loadSingle = async () => {
      try {
        const item = await fetchVideoForModeration(routeVideoId);
        if (!cancelled) {
          setDirectVideo(item);
        }
      } catch {
        if (!cancelled) {
          setDirectVideo(null);
        }
      }
    };

    void loadSingle();
    return () => {
      cancelled = true;
    };
  }, [routeVideoId, selectedFromLists, loading, isOnline]);

  const activeVideo = selectedFromLists ?? directVideo;

  const handleMarkedInReview = useCallback((videoId: string) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === videoId && item.status === 'pending'
          ? { ...item, status: 'in_review' }
          : item,
      ),
    );
  }, []);

  const handleDecisionComplete = useCallback(
    (updatedVideo: ModerationVideoItem, auditWarning?: string) => {
      setQueue((prev) => prev.filter((item) => item.id !== updatedVideo.id));
      setReviewed((prev) => [
        updatedVideo,
        ...prev.filter((item) => item.id !== updatedVideo.id),
      ]);
      setDirectVideo(null);
      setNoticeMessage(
        updatedVideo.status === 'approved'
          ? t('moderation.approvedNotice', { title: updatedVideo.title })
          : t('moderation.rejectedNotice', { title: updatedVideo.title }),
      );
      if (auditWarning) {
        console.error('Moderation audit log warning:', auditWarning);
      }
      setWarningMessage(auditWarning ? t('moderation.auditWarning') : null);
      void navigate('/moderate');
    },
    [navigate, t],
  );

  if (!isSupabaseConfigured) {
    return (
      <section className="space-y-4 text-start">
        <SectionLabel>{t('moderation.kicker')}</SectionLabel>
        <h1 className="heading-page text-ink">{t('routes.moderateTitle')}</h1>
        <Alert variant="warning">{t('auth.notConfiguredBody')}</Alert>
      </section>
    );
  }

  if (!isOnline && !activeVideo) {
    return (
      <section className="space-y-4 text-start">
        <SectionLabel>{t('moderation.kicker')}</SectionLabel>
        <h1 className="heading-page text-ink">{t('routes.moderateTitle')}</h1>
        <Alert
          variant="warning"
          icon="wifi-off"
          title={t('offline.needsInternetTitle')}
        >
          {t('offline.needsInternetModerate')}
        </Alert>
      </section>
    );
  }

  if (routeVideoId) {
    if (loading && !activeVideo) {
      return (
        <section className="space-y-4 text-start" aria-busy="true">
          <Skeleton className="h-11 w-40" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <Card padding="none" className="overflow-hidden">
              <Skeleton className="aspect-video w-full rounded-none" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-16 w-full" />
              </div>
            </Card>
            <Card padding="md" className="space-y-3">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </Card>
          </div>
        </section>
      );
    }

    if (!activeVideo) {
      return (
        <EmptyState
          icon="shield"
          title={t('moderation.notFoundTitle')}
          description={t('moderation.notFoundBody')}
          actions={
            <Button
              variant="primary"
              size="md"
              onClick={() => void navigate('/moderate')}
            >
              <Icon name="arrow-start" size={16} className="rtl:rotate-180" />
              <span>{t('moderation.backToQueue')}</span>
            </Button>
          }
        />
      );
    }

    return (
      <ReviewPanel
        video={activeVideo}
        onBack={() => void navigate('/moderate')}
        onMarkedInReview={handleMarkedInReview}
        onDecisionComplete={handleDecisionComplete}
      />
    );
  }

  const displayedItems = tab === 'queue' ? queue : reviewed;

  return (
    <section className="space-y-6 text-start">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <SectionLabel>{t('moderation.kicker')}</SectionLabel>
          <h1 className="heading-page text-ink">{t('routes.moderateTitle')}</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            {t('moderation.subtitle')}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          disabled={loading || !isOnline}
          onClick={() => void loadLists()}
        >
          <Icon name="refresh" size={15} />
          <span>{t('moderation.refresh')}</span>
        </Button>
      </div>

      {/* Decision confirmation & audit warning */}
      {noticeMessage && (
        <Alert variant="success" role="status">
          {noticeMessage}
        </Alert>
      )}

      {warningMessage && <Alert variant="warning">{warningMessage}</Alert>}

      {/* Segmented control tabs with counts */}
      <div
        role="tablist"
        aria-label={t('routes.moderateTitle')}
        className="inline-grid w-full grid-cols-2 rounded-2xl border border-border bg-surface p-1.5 sm:w-auto"
      >
        {(
          [
            ['queue', 'moderation.queueTab', queue.length],
            ['reviewed', 'moderation.reviewedTab', reviewed.length],
          ] as const
        ).map(([tabId, labelKey, count]) => {
          const active = tab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(tabId)}
              className={[
                'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl ps-4 pe-3 text-xs font-bold transition-colors sm:text-sm',
                active
                  ? 'bg-accent text-on-accent'
                  : 'text-muted hover:text-ink',
              ].join(' ')}
            >
              <span className="truncate">{t(labelKey)}</span>
              <span
                className={[
                  'inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-extrabold',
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

      {/* Error alert */}
      {errorMessage && (
        <Alert
          variant="danger"
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadLists()}
            >
              {t('library.retry')}
            </Button>
          }
        >
          {errorMessage}
        </Alert>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((idx) => (
            <Card key={idx} padding="md" className="space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
              <Skeleton className="h-3.5 w-1/2" />
            </Card>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && !errorMessage && displayedItems.length === 0 && (
        <EmptyState
          icon={tab === 'queue' ? 'check-circle' : 'shield'}
          title={
            tab === 'queue'
              ? t('moderation.emptyQueueTitle')
              : t('moderation.emptyReviewedTitle')
          }
          description={
            tab === 'queue'
              ? t('moderation.emptyQueueSubtitle')
              : t('moderation.emptyReviewedSubtitle')
          }
        />
      )}

      {/* Queue / Reviewed cards */}
      {!loading && !errorMessage && displayedItems.length > 0 && (
        <div className="space-y-3">
          {displayedItems.map((video) => {
            const teacherName =
              video.teacher?.display_name || t('moderation.unknownTeacher');
            const statusMeta = STATUS_META[video.status];
            const waitingLabel = formatWaitingTime(video.created_at, t);
            const reviewedAtLabel = new Date(
              video.reviewed_at ?? video.created_at,
            ).toLocaleString(i18n.language, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <button
                key={video.id}
                type="button"
                onClick={() => {
                  setNoticeMessage(null);
                  setWarningMessage(null);
                  void navigate(`/moderate/${video.id}`);
                }}
                className="group block w-full rounded-2xl border border-border bg-surface p-4 text-start transition-colors hover:border-accent-border hover:bg-raised/40 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="text-base font-bold leading-snug text-ink group-hover:text-accent-ink sm:text-lg">
                      {video.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                        <Icon name="user" size={13} className="text-muted" />
                        <span>
                          {t('library.byTeacher', { name: teacherName })}
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-1.5">
                        <Icon name="clock" size={13} />
                        <span>
                          {tab === 'queue' ? waitingLabel : reviewedAtLabel}
                        </span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <Badge variant="neutral">
                        {getVideoLanguageLabel(video.language)}
                      </Badge>
                      <Badge variant="neutral">
                        {t(`topics.${video.topic}`, {
                          defaultValue: video.topic,
                        })}
                      </Badge>
                    </div>
                  </div>

                  <Badge variant={statusMeta.variant} className="shrink-0">
                    <Icon name={statusMeta.icon} size={13} />
                    <span>{t(`videoStatus.${video.status}`)}</span>
                  </Badge>
                </div>

                {video.status === 'rejected' && video.rejection_reason && (
                  <p className="mt-3 line-clamp-2 rounded-xl border border-danger-border bg-danger-bg px-3 py-2 text-xs text-danger-ink">
                    <span className="font-bold">
                      {t('myVideos.rejectionReasonLabel')}:{' '}
                    </span>
                    {video.rejection_reason}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
