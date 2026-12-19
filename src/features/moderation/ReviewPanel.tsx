import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBytes, getVideoLanguageLabel } from '../../lib/constants';
import type { ModerationChecklist } from '../../lib/database.types';
import { useAuth } from '../auth/useAuth';
import {
  isLikelyNetworkError,
  reportNetworkOffline,
  useOnlineStatus,
} from '../offline/useOnlineStatus';
import {
  createSignedModerationUrls,
  markVideoInReview,
  submitModerationDecision,
  type ModerationVideoItem,
  type SignedVideoFile,
} from './moderationService';

interface ReviewPanelProps {
  video: ModerationVideoItem;
  onBack: () => void;
  onMarkedInReview: (videoId: string) => void;
  onDecisionComplete: (
    updatedVideo: ModerationVideoItem,
    auditWarning?: string,
  ) => void;
}

export function ReviewPanel({
  video,
  onBack,
  onMarkedInReview,
  onDecisionComplete,
}: ReviewPanelProps) {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const { isOnline } = useOnlineStatus();

  const [signedFiles, setSignedFiles] = useState<SignedVideoFile[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<string>('');
  const [loadingUrls, setLoadingUrls] = useState(true);
  const [urlError, setUrlError] = useState<string | null>(null);

  const [checklist, setChecklist] = useState<ModerationChecklist>({
    accuracy: false,
    copyright: false,
    suitability: false,
  });
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isReviewable =
    video.status === 'pending' || video.status === 'in_review';

  useEffect(() => {
    setChecklist({ accuracy: false, copyright: false, suitability: false });
    setRejectionReason('');
    setActionError(null);
  }, [video.id]);

  // Move pending -> in_review when moderator opens the video.
  useEffect(() => {
    let cancelled = false;

    if (video.status !== 'pending') {
      return;
    }

    const claim = async () => {
      try {
        const updated = await markVideoInReview(video.id);
        if (!cancelled && updated) {
          onMarkedInReview(video.id);
        }
      } catch {
        // Non-fatal: moderator can still review and submit decision.
      }
    };

    void claim();
    return () => {
      cancelled = true;
    };
  }, [video.id, video.status, onMarkedInReview]);

  // Fetch 1-hour signed URLs for all video files.
  useEffect(() => {
    let cancelled = false;

    const loadUrls = async () => {
      setLoadingUrls(true);
      setUrlError(null);
      setSignedFiles([]);

      if (!video.video_files || video.video_files.length === 0) {
        setLoadingUrls(false);
        return;
      }

      try {
        const files = await createSignedModerationUrls(video.video_files, 3600);
        if (!cancelled) {
          setSignedFiles(files);
          setSelectedQuality(files[0]?.quality ?? '');
        }
      } catch (error) {
        console.error('Failed to load moderation preview URLs:', error);
        if (!cancelled) {
          setUrlError(t('moderation.signedUrlError'));
        }
      } finally {
        if (!cancelled) {
          setLoadingUrls(false);
        }
      }
    };

    void loadUrls();
    return () => {
      cancelled = true;
    };
  }, [video.id, video.video_files, t]);

  const activeFile =
    signedFiles.find((file) => file.quality === selectedQuality) ??
    signedFiles[0] ??
    null;

  const allChecklistChecked =
    checklist.accuracy && checklist.copyright && checklist.suitability;

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    if (!session?.user.id) return;
    setActionError(null);

    if (!isOnline) {
      setActionError(t('offline.needsInternetModerate'));
      return;
    }

    if (decision === 'approved' && !allChecklistChecked) {
      setActionError(t('moderation.checklistRequiredError'));
      return;
    }

    if (decision === 'rejected' && !rejectionReason.trim()) {
      setActionError(t('moderation.reasonRequiredError'));
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitModerationDecision({
        videoId: video.id,
        moderatorId: session.user.id,
        decision,
        checklist,
        reason: decision === 'rejected' ? rejectionReason.trim() : undefined,
      });

      if (result.outcome === 'already_decided') {
        setActionError(t('moderation.alreadyDecidedError'));
        return;
      }

      const updated: ModerationVideoItem = {
        ...video,
        status: decision,
        reviewed_by: session.user.id,
        reviewed_at: result.reviewedAt,
        rejection_reason:
          decision === 'rejected' ? rejectionReason.trim() : null,
      };

      onDecisionComplete(updated, result.auditWarning);
    } catch (error) {
      console.error('Failed to save moderation decision:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setActionError(t('offline.needsInternetModerate'));
      } else {
        setActionError(t('moderation.decisionError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submittedAt = new Date(video.created_at).toLocaleString(i18n.language, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const teacherName =
    video.teacher?.display_name || t('moderation.unknownTeacher');

  return (
    <div className="space-y-4 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          {t('moderation.backToQueue')}
        </button>

        <span className="rounded-full bg-slate-100 ps-3 pe-3 py-1 text-xs font-medium text-slate-800">
          {t(`videoStatus.${video.status}`)}
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="aspect-video w-full bg-slate-950">
          {loadingUrls && (
            <div className="flex h-full w-full items-center justify-center text-sm text-slate-300">
              {t('moderation.loadingVideo')}
            </div>
          )}

          {!loadingUrls && urlError && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center">
              <p className="text-sm text-rose-200">{urlError}</p>
              <button
                type="button"
                onClick={onBack}
                className="min-h-11 rounded-lg bg-white ps-4 pe-4 text-xs font-semibold text-slate-900 hover:bg-slate-100"
              >
                {t('moderation.backToQueue')}
              </button>
            </div>
          )}

          {!loadingUrls && !urlError && !activeFile && (
            <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-slate-300">
              {t('moderation.noVideoFiles')}
            </div>
          )}

          {!loadingUrls && !urlError && activeFile && (
            <video
              key={activeFile.signedUrl}
              src={activeFile.signedUrl}
              controls
              playsInline
              preload="metadata"
              className="h-full w-full"
            />
          )}
        </div>

        {signedFiles.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50 ps-4 pe-4 py-2.5">
            <span className="text-xs font-medium text-slate-600">
              {t('watch.qualityLabel')}:
            </span>
            {signedFiles.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedQuality(file.quality)}
                className={[
                  'min-h-11 rounded-md ps-3 pe-3 text-xs font-medium transition-colors',
                  file.quality === activeFile?.quality
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                {file.quality} · {formatBytes(file.size_bytes)}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-3 p-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {video.title}
          </h2>

          <div className="flex flex-wrap gap-2 text-xs text-slate-600">
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-0.5 font-medium text-slate-800">
              {t('library.byTeacher', { name: teacherName })}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-0.5 font-medium text-slate-800">
              {getVideoLanguageLabel(video.language)}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-0.5 font-medium text-slate-800">
              {t(`topics.${video.topic}`, { defaultValue: video.topic })}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-0.5 font-medium text-slate-800">
              {video.license}
            </span>
            <span className="rounded-full bg-slate-100 ps-2.5 pe-2.5 py-0.5 text-slate-600">
              {submittedAt}
            </span>
          </div>

          <p className="whitespace-pre-line text-sm text-slate-700">
            {video.description}
          </p>
        </div>
      </div>

      {isReviewable ? (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {t('moderation.checklistTitle')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {t('moderation.checklistSubtitle')}
            </p>
          </div>

          <div className="space-y-2.5">
            {(
              [
                ['accuracy', 'moderation.checkAccuracy'],
                ['copyright', 'moderation.checkCopyright'],
                ['suitability', 'moderation.checkSuitability'],
              ] as const
            ).map(([key, labelKey]) => (
              <label
                key={key}
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={checklist[key]}
                  disabled={submitting}
                  onChange={(event) =>
                    setChecklist((prev) => ({
                      ...prev,
                      [key]: event.target.checked,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-slate-900"
                />
                <span className="text-sm text-slate-800">{t(labelKey)}</span>
              </label>
            ))}
          </div>

          {!isOnline && (
            <div
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"
            >
              {t('offline.needsInternetModerate')}
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
            >
              {actionError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={!allChecklistChecked || submitting || !isOnline}
              onClick={() => void handleDecision('approved')}
              className="min-h-11 rounded-lg bg-emerald-700 ps-4 pe-4 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? t('moderation.submitting')
                : t('moderation.approveButton')}
            </button>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <label
              htmlFor="moderation-rejection-reason"
              className="block text-sm font-medium text-slate-800"
            >
              {t('moderation.rejectionReasonLabel')}
            </label>
            <textarea
              id="moderation-rejection-reason"
              rows={3}
              disabled={submitting}
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder={t('moderation.rejectionReasonPlaceholder')}
              className="block w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none disabled:bg-slate-100"
            />
            <button
              type="button"
              disabled={!rejectionReason.trim() || submitting || !isOnline}
              onClick={() => void handleDecision('rejected')}
              className="min-h-11 rounded-lg bg-rose-700 ps-4 pe-4 text-sm font-medium text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? t('moderation.submitting')
                : t('moderation.rejectButton')}
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-xs">
          <p className="font-medium text-slate-900">
            {t('moderation.alreadyReviewedStatus', {
              status: t(`videoStatus.${video.status}`),
            })}
          </p>
          {video.rejection_reason && (
            <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              <span className="font-semibold">
                {t('myVideos.rejectionReasonLabel')}:{' '}
              </span>
              {video.rejection_reason}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
