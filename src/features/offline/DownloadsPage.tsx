import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatBytes, getVideoLanguageLabel } from '../../lib/constants';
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

  return (
    <section className="space-y-4 text-start">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {t('routes.downloadsTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t('downloads.subtitle')}
          </p>
        </div>

        {!loading && downloads.length > 0 && !confirmDeleteAll && (
          <button
            type="button"
            onClick={() => setConfirmDeleteAll(true)}
            className="min-h-11 rounded-lg border border-rose-300 bg-white ps-3 pe-3 text-xs font-medium text-rose-800 hover:bg-rose-50"
          >
            {t('downloads.deleteAllButton')}
          </button>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-start text-sm text-rose-900"
        >
          <p>{errorMessage}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadDownloads()}
              className="min-h-11 rounded-lg bg-rose-900 ps-4 pe-4 text-xs font-medium text-white hover:bg-rose-800"
            >
              {t('library.retry')}
            </button>
            <Link
              to="/library"
              className="inline-flex min-h-11 items-center rounded-lg border border-rose-300 bg-white ps-4 pe-4 text-xs font-medium text-rose-900 hover:bg-rose-100"
            >
              {t('downloads.browseLibrary')}
            </Link>
          </div>
        </div>
      )}

      {confirmDeleteAll && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-start"
        >
          <p className="text-sm font-medium text-rose-950">
            {t('downloads.confirmDeleteAllPrompt', {
              count: downloads.length,
            })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={deletingAll}
              onClick={() => void handleDeleteAll()}
              className="min-h-11 rounded-lg bg-rose-700 ps-4 pe-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
            >
              {deletingAll
                ? t('downloads.deleting')
                : t('downloads.confirmDeleteAllButton')}
            </button>
            <button
              type="button"
              disabled={deletingAll}
              onClick={() => setConfirmDeleteAll(false)}
              className="min-h-11 rounded-lg border border-slate-300 bg-white ps-4 pe-4 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              {t('downloads.cancelButton')}
            </button>
          </div>
        </div>
      )}

      {/* Storage summary bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            {t('downloads.storageTitle')}
          </h2>
          <span className="text-xs font-medium text-slate-700">
            {t('downloads.koraUsed', {
              size: formatBytes(koraUsedBytes),
              count: downloads.length,
            })}
          </span>
        </div>

        {estimate.supported &&
        estimate.quota !== null &&
        estimate.usage !== null &&
        estimate.available !== null ? (
          <>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-slate-900 transition-all"
                style={{
                  width: `${Math.max(
                    koraUsedBytes > 0 ? 2 : 0,
                    koraSharePercent ?? usedPercent ?? 0,
                  )}%`,
                }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {t('downloads.deviceUsed', {
                  used: formatBytes(estimate.usage),
                  quota: formatBytes(estimate.quota),
                })}
              </span>
              <span>
                {t('downloads.deviceFree', {
                  free: formatBytes(estimate.available),
                })}
              </span>
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-600">
            {t('downloads.storageUnavailable')}
          </p>
        )}
      </div>

      {loading && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
            >
              <div className="h-20 w-32 shrink-0 animate-pulse rounded-lg bg-slate-200" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && downloads.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-start shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            {t('downloads.emptyTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t('downloads.emptySubtitle')}
          </p>
          <Link
            to="/library"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            {t('downloads.browseLibrary')}
          </Link>
        </div>
      )}

      {!loading && downloads.length > 0 && (
        <div className="space-y-3">
          {downloads.map((video) => {
            const isDeleting = deletingId === video.id;
            return (
              <article
                key={video.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
              >
                <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
                  <Link
                    to={`/watch/${video.id}`}
                    className="group flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center"
                  >
                    <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:w-40">
                      <BlobThumbnail
                        blob={video.thumbnail}
                        alt={video.title}
                        fallbackLabel={video.language}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:underline">
                        {video.title}
                      </h2>
                      <p className="truncate text-xs text-slate-600">
                        {t('library.byTeacher', { name: video.teacher_name })}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs">
                        <span className="rounded-full bg-slate-100 ps-2 pe-2 py-0.5 font-medium text-slate-700">
                          {getVideoLanguageLabel(video.language)}
                        </span>
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 ps-2 pe-2 py-0.5 font-medium text-emerald-900">
                          {video.quality} · {formatBytes(video.size_bytes)}
                        </span>
                      </div>
                    </div>
                  </Link>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0">
                    <Link
                      to={`/watch/${video.id}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-slate-900 ps-3.5 pe-3.5 text-xs font-semibold text-white hover:bg-slate-800 sm:flex-initial"
                    >
                      {t('downloads.playButton')}
                    </Link>
                    <button
                      type="button"
                      disabled={isDeleting || deletingAll}
                      onClick={() => void handleDeleteOne(video.id)}
                      className="min-h-11 rounded-lg border border-rose-300 bg-white ps-3 pe-3 text-xs font-medium text-rose-800 hover:bg-rose-50 disabled:opacity-60"
                    >
                      {isDeleting
                        ? t('downloads.deleting')
                        : t('downloads.deleteButton')}
                    </button>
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
