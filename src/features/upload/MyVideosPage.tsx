import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatBytes, getVideoLanguageLabel } from '../../lib/constants';
import type { VideoStatus } from '../../lib/database.types';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../auth/useAuth';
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

const STATUS_STYLES: Record<VideoStatus, string> = {
  pending: 'bg-amber-100 text-amber-900 border-amber-200',
  in_review: 'bg-sky-100 text-sky-900 border-sky-200',
  approved: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  rejected: 'bg-rose-100 text-rose-900 border-rose-200',
};

export function MyVideosPage() {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const { isOnline } = useOnlineStatus();

  const [videos, setVideos] = useState<TeacherVideoItem[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setErrorMessage(null);
      } else {
        setErrorMessage(
          error instanceof Error ? error.message : t('myVideos.errorTitle'),
        );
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
      setErrorMessage(
        error instanceof Error
          ? `${t('myVideos.deleteError')} (${error.message})`
          : t('myVideos.deleteError'),
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
        <h1 className="text-xl font-semibold text-amber-950">
          {t('routes.myVideosTitle')}
        </h1>
        <p className="mt-2 text-sm text-amber-900">
          {t('auth.notConfiguredBody')}
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-4 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {t('routes.myVideosTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t('myVideos.subtitle')}
          </p>
        </div>
        <Link
          to="/upload"
          className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-3.5 pe-3.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          {t('myVideos.uploadNew')}
        </Link>
      </div>

      {!isOnline && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-start text-sm text-amber-950"
        >
          <p className="font-semibold">{t('offline.needsInternetTitle')}</p>
          <p className="mt-1 text-xs text-amber-900">
            {t('offline.needsInternetBody')}
          </p>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-start text-sm text-rose-900"
        >
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={() => void loadVideos()}
            className="mt-2 min-h-11 rounded-lg bg-rose-900 ps-3.5 pe-3.5 text-xs font-medium text-white hover:bg-rose-800"
          >
            {t('library.retry')}
          </button>
        </div>
      )}

      {loading && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {!loading && isOnline && videos.length === 0 && !errorMessage && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-start shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            {t('myVideos.emptyTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t('myVideos.emptySubtitle')}
          </p>
          <Link
            to="/upload"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            {t('myVideos.uploadNew')}
          </Link>
        </div>
      )}

      {!loading && videos.length > 0 && (
        <div className="space-y-3">
          {videos.map((video) => {
            const canDelete =
              video.status === 'pending' || video.status === 'rejected';
            const isConfirming = confirmDeleteId === video.id;
            const isDeleting = deletingId === video.id;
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

            return (
              <article
                key={video.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold text-slate-900">
                      {video.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      {getVideoLanguageLabel(video.language)} ·{' '}
                      {t(`topics.${video.topic}`, {
                        defaultValue: video.topic,
                      })}{' '}
                      · {video.license} · {submittedAt}
                      {totalSize > 0 ? ` · ${formatBytes(totalSize)}` : ''}
                    </p>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border ps-2.5 pe-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[video.status]}`}
                  >
                    {t(`videoStatus.${video.status}`)}
                  </span>
                </div>

                {video.status === 'rejected' && video.rejection_reason && (
                  <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                    <span className="font-semibold">
                      {t('myVideos.rejectionReasonLabel')}:{' '}
                    </span>
                    {video.rejection_reason}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {video.status === 'approved' && (
                    <Link
                      to={`/watch/${video.id}`}
                      className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      {t('myVideos.watchLesson')}
                    </Link>
                  )}

                  {canDelete && !isConfirming && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(video.id)}
                      className="min-h-11 rounded-lg border border-rose-300 bg-white ps-3 pe-3 text-xs font-medium text-rose-800 hover:bg-rose-50"
                    >
                      {t('myVideos.deleteButton')}
                    </button>
                  )}

                  {canDelete && isConfirming && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-rose-800">
                        {t('myVideos.confirmDeletePrompt')}
                      </span>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleDelete(video)}
                        className="min-h-11 rounded-lg bg-rose-700 ps-3 pe-3 text-xs font-medium text-white hover:bg-rose-800 disabled:opacity-60"
                      >
                        {isDeleting
                          ? t('myVideos.deleting')
                          : t('myVideos.confirmDeleteButton')}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-11 rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        {t('myVideos.cancelButton')}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
