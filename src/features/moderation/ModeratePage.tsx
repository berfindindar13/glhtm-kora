import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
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

const STATUS_BADGE_STYLES: Record<VideoStatus, string> = {
  pending: 'bg-amber-100 text-amber-900 border-amber-200',
  in_review: 'bg-sky-100 text-sky-900 border-sky-200',
  approved: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  rejected: 'bg-rose-100 text-rose-900 border-rose-200',
};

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
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
        <h1 className="text-xl font-semibold text-amber-950">
          {t('routes.moderateTitle')}
        </h1>
        <p className="mt-2 text-sm text-amber-900">
          {t('auth.notConfiguredBody')}
        </p>
      </section>
    );
  }

  if (!isOnline && !activeVideo) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
        <h1 className="text-xl font-semibold text-amber-950">
          {t('offline.needsInternetTitle')}
        </h1>
        <p className="mt-2 text-sm text-amber-900">
          {t('offline.needsInternetModerate')}
        </p>
      </section>
    );
  }

  if (routeVideoId) {
    if (loading && !activeVideo) {
      return (
        <section className="rounded-xl border border-slate-200 bg-white p-5 text-start shadow-xs">
          <p className="text-sm text-slate-600">{t('moderation.loading')}</p>
        </section>
      );
    }

    if (!activeVideo) {
      return (
        <section className="rounded-xl border border-slate-200 bg-white p-5 text-start shadow-xs">
          <h1 className="text-lg font-semibold text-slate-900">
            {t('moderation.notFoundTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t('moderation.notFoundBody')}
          </p>
          <button
            type="button"
            onClick={() => void navigate('/moderate')}
            className="mt-4 min-h-11 rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            {t('moderation.backToQueue')}
          </button>
        </section>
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
    <section className="space-y-4 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {t('routes.moderateTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t('moderation.subtitle')}
          </p>
        </div>

        <button
          type="button"
          disabled={loading || !isOnline}
          onClick={() => void loadLists()}
          className="min-h-11 rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
        >
          {t('moderation.refresh')}
        </button>
      </div>

      {noticeMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          {noticeMessage}
        </div>
      )}

      {warningMessage && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          {warningMessage}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('queue')}
          className={[
            'min-h-11 rounded-lg ps-3.5 pe-3.5 text-sm font-medium transition-colors',
            tab === 'queue'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-100',
          ].join(' ')}
        >
          {t('moderation.queueTab')} ({queue.length})
        </button>

        <button
          type="button"
          onClick={() => setTab('reviewed')}
          className={[
            'min-h-11 rounded-lg ps-3.5 pe-3.5 text-sm font-medium transition-colors',
            tab === 'reviewed'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-100',
          ].join(' ')}
        >
          {t('moderation.reviewedTab')} ({reviewed.length})
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={() => void loadLists()}
            className="mt-2 min-h-11 rounded-lg bg-rose-900 ps-3.5 pe-3.5 text-xs font-medium text-white hover:bg-rose-800"
          >
            {t('library.retry')}
          </button>
        </div>
      )}

      {loading && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {!loading && !errorMessage && displayedItems.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-start shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            {tab === 'queue'
              ? t('moderation.emptyQueueTitle')
              : t('moderation.emptyReviewedTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {tab === 'queue'
              ? t('moderation.emptyQueueSubtitle')
              : t('moderation.emptyReviewedSubtitle')}
          </p>
        </div>
      )}

      {!loading && !errorMessage && displayedItems.length > 0 && (
        <div className="space-y-3">
          {displayedItems.map((video) => {
            const teacherName =
              video.teacher?.display_name || t('moderation.unknownTeacher');
            const timestamp = new Date(
              tab === 'reviewed' && video.reviewed_at
                ? video.reviewed_at
                : video.created_at,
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
                className="block w-full rounded-xl border border-slate-200 bg-white p-4 text-start shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-slate-900">
                      {video.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      {t('library.byTeacher', { name: teacherName })} ·{' '}
                      {getVideoLanguageLabel(video.language)} ·{' '}
                      {t(`topics.${video.topic}`, {
                        defaultValue: video.topic,
                      })}{' '}
                      · {timestamp}
                    </p>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border ps-2.5 pe-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[video.status]}`}
                  >
                    {t(`videoStatus.${video.status}`)}
                  </span>
                </div>

                {video.status === 'rejected' && video.rejection_reason && (
                  <p className="mt-2 line-clamp-2 text-xs text-rose-800">
                    {t('myVideos.rejectionReasonLabel')}:{' '}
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
