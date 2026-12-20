import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Icon,
  SectionLabel,
  Textarea,
  type BadgeVariant,
  type IconName,
} from '../../components/ui';
import { formatBytes, getVideoLanguageLabel } from '../../lib/constants';
import type { ModerationChecklist, VideoStatus } from '../../lib/database.types';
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

const STATUS_META: Record<
  VideoStatus,
  { variant: BadgeVariant; icon: IconName }
> = {
  pending: { variant: 'info', icon: 'clock' },
  in_review: { variant: 'warning', icon: 'shield' },
  approved: { variant: 'success', icon: 'check-circle' },
  rejected: { variant: 'danger', icon: 'alert-triangle' },
};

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
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submittingAction, setSubmittingAction] = useState<
    'approved' | 'rejected' | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reasonTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isReviewable =
    video.status === 'pending' || video.status === 'in_review';
  const submitting = submittingAction !== null;

  useEffect(() => {
    setChecklist({ accuracy: false, copyright: false, suitability: false });
    setRejectMode(false);
    setRejectionReason('');
    setActionError(null);
  }, [video.id]);

  // Focus the rejection reason textarea as soon as reject mode opens.
  useEffect(() => {
    if (rejectMode) {
      reasonTextareaRef.current?.focus();
    }
  }, [rejectMode]);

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
      reasonTextareaRef.current?.focus();
      return;
    }

    setSubmittingAction(decision);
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
      setSubmittingAction(null);
    }
  };

  const handleRejectClick = () => {
    setActionError(null);
    if (!rejectMode) {
      setRejectMode(true);
      return;
    }
    void handleDecision('rejected');
  };

  const submittedAt = new Date(video.created_at).toLocaleString(i18n.language, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const reviewedAt = video.reviewed_at
    ? new Date(video.reviewed_at).toLocaleString(i18n.language, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const teacherName =
    video.teacher?.display_name || t('moderation.unknownTeacher');
  const statusMeta = STATUS_META[video.status];

  const decisionButtons = (
    <div className="flex flex-wrap items-center gap-2.5">
      <button
        type="button"
        disabled={!allChecklistChecked || submitting || !isOnline}
        aria-busy={submittingAction === 'approved' || undefined}
        onClick={() => void handleDecision('approved')}
        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-success-border bg-success-bg ps-4 pe-4 text-sm font-bold text-success-ink transition-colors hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submittingAction === 'approved' ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        ) : (
          <Icon name="check-circle" size={16} />
        )}
        <span>
          {submittingAction === 'approved'
            ? t('moderation.submitting')
            : t('moderation.approveButton')}
        </span>
      </button>

      <Button
        variant="danger"
        size="md"
        loading={submittingAction === 'rejected'}
        disabled={
          submitting ||
          !isOnline ||
          (rejectMode && !rejectionReason.trim())
        }
        onClick={handleRejectClick}
        className="flex-1"
      >
        <Icon name="x" size={16} />
        <span>
          {submittingAction === 'rejected'
            ? t('moderation.submitting')
            : rejectMode
              ? t('moderation.confirmRejectButton')
              : t('moderation.rejectButton')}
        </span>
      </Button>
    </div>
  );

  return (
    <div
      className={[
        'space-y-5 text-start',
        isReviewable ? 'pb-28 lg:pb-4' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" size="sm" onClick={onBack}>
          <Icon name="arrow-start" size={16} className="rtl:rotate-180" />
          <span>{t('moderation.backToQueue')}</span>
        </Button>

        <Badge variant={statusMeta.variant}>
          <Icon name={statusMeta.icon} size={13} />
          <span>{t(`videoStatus.${video.status}`)}</span>
        </Badge>
      </div>

      {/* Two-column desktop layout: player & metadata left, decision panel right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
        {/* Left column: video player + quality switcher + metadata */}
        <Card padding="none" className="overflow-hidden">
          <div className="aspect-video w-full bg-[#0a0a0c]">
            {loadingUrls && (
              <div className="flex h-full w-full items-center justify-center text-sm text-[#b4b4bb]">
                {t('moderation.loadingVideo')}
              </div>
            )}

            {!loadingUrls && urlError && (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center">
                <p className="text-sm text-danger-ink">{urlError}</p>
                <Button variant="secondary" size="sm" onClick={onBack}>
                  {t('moderation.backToQueue')}
                </Button>
              </div>
            )}

            {!loadingUrls && !urlError && !activeFile && (
              <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-[#b4b4bb]">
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
            <div className="flex flex-wrap items-center gap-2 border-t border-border bg-raised/50 px-4 py-3">
              <span className="text-xs font-semibold text-muted">
                {t('watch.qualityLabel')}:
              </span>
              <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-border bg-bg p-1">
                {signedFiles.map((file) => {
                  const active = file.quality === activeFile?.quality;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => setSelectedQuality(file.quality)}
                      className={[
                        'min-h-9 rounded-lg ps-3 pe-3 text-xs font-bold transition-colors',
                        active
                          ? 'bg-accent text-on-accent'
                          : 'text-muted hover:text-ink',
                      ].join(' ')}
                    >
                      {file.quality} · {formatBytes(file.size_bytes)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-4 p-5">
            <h1 className="heading-section text-ink">{video.title}</h1>

            <div className="flex flex-wrap gap-1.5">
              <Badge variant="neutral">
                <Icon name="user" size={12} />
                <span>{t('library.byTeacher', { name: teacherName })}</span>
              </Badge>
              <Badge variant="neutral">
                {getVideoLanguageLabel(video.language)}
              </Badge>
              <Badge variant="neutral">
                {t(`topics.${video.topic}`, { defaultValue: video.topic })}
              </Badge>
              <Badge variant="neutral">{video.license}</Badge>
              <Badge variant="neutral">
                <Icon name="clock" size={12} />
                <span>{submittedAt}</span>
              </Badge>
            </div>

            <p className="whitespace-pre-line text-sm leading-relaxed text-muted">
              {video.description}
            </p>
          </div>
        </Card>

        {/* Right column: checklist & decision panel (or read-only summary) */}
        {isReviewable ? (
          <Card
            padding="md"
            className="space-y-5 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]"
          >
            <div className="space-y-1.5">
              <SectionLabel>{t('moderation.kicker')}</SectionLabel>
              <h2 className="text-lg font-bold text-ink">
                {t('moderation.checklistTitle')}
              </h2>
              <p className="text-xs leading-relaxed text-muted">
                {t('moderation.checklistSubtitle')}
              </p>
            </div>

            {/* Three large touch-friendly checkable rows */}
            <div className="space-y-2.5">
              {(
                [
                  ['accuracy', 'moderation.checkAccuracy'],
                  ['copyright', 'moderation.checkCopyright'],
                  ['suitability', 'moderation.checkSuitability'],
                ] as const
              ).map(([key, labelKey]) => {
                const checked = checklist[key];
                return (
                  <label
                    key={key}
                    className={[
                      'flex min-h-14 cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
                      checked
                        ? 'border-success-border bg-success-bg/60'
                        : 'border-border bg-bg hover:border-border-strong',
                      submitting ? 'pointer-events-none opacity-60' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={submitting}
                      onChange={(event) => {
                        setActionError(null);
                        setChecklist((prev) => ({
                          ...prev,
                          [key]: event.target.checked,
                        }));
                      }}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={[
                        'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors',
                        checked
                          ? 'border-success-border bg-success-ink text-bg'
                          : 'border-border-strong bg-surface text-transparent',
                      ].join(' ')}
                    >
                      <Icon name="check" size={14} />
                    </span>
                    <span
                      className={[
                        'text-sm leading-snug',
                        checked
                          ? 'font-semibold text-ink'
                          : 'font-medium text-ink',
                      ].join(' ')}
                    >
                      {t(labelKey)}
                    </span>
                  </label>
                );
              })}
            </div>

            {!isOnline && (
              <Alert variant="warning" icon="wifi-off">
                {t('offline.needsInternetModerate')}
              </Alert>
            )}

            {actionError && <Alert variant="danger">{actionError}</Alert>}

            {/* Rejection reason textarea — appears & required on reject */}
            {rejectMode && (
              <div className="space-y-3 rounded-2xl border border-danger-border bg-danger-bg/40 p-4">
                <Field
                  htmlFor="moderation-rejection-reason"
                  label={t('moderation.rejectionReasonLabel')}
                >
                  <Textarea
                    ref={reasonTextareaRef}
                    id="moderation-rejection-reason"
                    rows={3}
                    required
                    disabled={submitting}
                    value={rejectionReason}
                    onChange={(event) => {
                      setRejectionReason(event.target.value);
                      setActionError(null);
                    }}
                    placeholder={t('moderation.rejectionReasonPlaceholder')}
                  />
                </Field>

                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={submitting}
                    onClick={() => {
                      setRejectMode(false);
                      setActionError(null);
                    }}
                  >
                    {t('moderation.cancelRejectButton')}
                  </Button>
                </div>
              </div>
            )}

            {/* Desktop inline decision bar */}
            <div className="hidden border-t border-border pt-4 lg:block">
              {decisionButtons}
            </div>
          </Card>
        ) : (
          <Card padding="md" className="space-y-4">
            <div className="space-y-1.5">
              <SectionLabel>{t('moderation.reviewedSummaryTitle')}</SectionLabel>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-bold text-ink">
                  {t('moderation.alreadyReviewedStatus', {
                    status: t(`videoStatus.${video.status}`),
                  })}
                </p>
                <Badge variant={statusMeta.variant}>
                  <Icon name={statusMeta.icon} size={13} />
                  <span>{t(`videoStatus.${video.status}`)}</span>
                </Badge>
              </div>
              {reviewedAt && (
                <p className="text-xs text-muted">
                  {t('moderation.reviewedAtLabel')}: {reviewedAt}
                </p>
              )}
            </div>

            {video.rejection_reason && (
              <Alert
                variant="danger"
                title={t('myVideos.rejectionReasonLabel')}
              >
                {video.rejection_reason}
              </Alert>
            )}
          </Card>
        )}
      </div>

      {/* Mobile & tablet sticky decision bar (sits cleanly above bottom nav on < md, bottom-0 on md..lg) */}
      {isReviewable && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-surface px-4 py-3 md:bottom-0 lg:hidden">
          <div className="mx-auto max-w-[1100px]">{decisionButtons}</div>
        </div>
      )}
    </div>
  );
}
