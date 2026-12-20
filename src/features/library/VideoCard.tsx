import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Badge, Icon } from '../../components/ui';
import {
  formatBytes,
  getQualityLabel,
  getVideoLanguageLabel,
} from '../../lib/constants';
import type { PublicVideoQuality, PublicVideoRow } from '../../lib/database.types';
import { BlobThumbnail } from '../offline/BlobThumbnail';
import { useOnlineStatus } from '../offline/useOnlineStatus';
import { getThumbnailPublicUrl } from './libraryService';
import { getTitleGradient } from './titleGradient';

interface VideoCardProps {
  video: PublicVideoRow;
  isDownloaded?: boolean;
  localThumbnailBlob?: Blob | null;
}

function getSmallestQuality(
  qualities: PublicVideoQuality[] | null | undefined,
): PublicVideoQuality | null {
  if (!Array.isArray(qualities) || qualities.length === 0) return null;
  return qualities.reduce<PublicVideoQuality>((smallest, current) =>
    current.size_bytes < smallest.size_bytes ? current : smallest,
  qualities[0]);
}

export function VideoCard({
  video,
  isDownloaded = false,
  localThumbnailBlob = null,
}: VideoCardProps) {
  const { t } = useTranslation();
  const { isOnline } = useOnlineStatus();
  const [imgFailed, setImgFailed] = useState(false);

  // Retry remote thumbnails automatically when connection returns.
  useEffect(() => {
    if (isOnline) {
      setImgFailed(false);
    }
  }, [isOnline, video.thumbnail_path]);

  const smallest = getSmallestQuality(video.qualities);
  const languageLabel = getVideoLanguageLabel(video.language);
  const topicLabel = t(`topics.${video.topic}`, { defaultValue: video.topic });

  const remoteThumbnailUrl =
    !localThumbnailBlob && isOnline && !imgFailed
      ? getThumbnailPublicUrl(video.thumbnail_path)
      : null;

  const hasRealThumbnail = Boolean(localThumbnailBlob || remoteThumbnailUrl);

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
    <Link
      to={`/watch/${video.id}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface text-start transition-colors hover:border-accent-border"
    >
      <div
        style={{ background: getTitleGradient(video.title) }}
        className="relative aspect-video w-full overflow-hidden"
      >
        {localThumbnailBlob ? (
          <div className="h-full w-full transition-transform duration-150 group-hover:scale-[1.02] group-active:scale-[1.02]">
            <BlobThumbnail
              blob={localThumbnailBlob}
              alt={video.title}
              fallbackLabel={video.language}
              fallback={gradientFallback}
            />
          </div>
        ) : remoteThumbnailUrl ? (
          <img
            src={remoteThumbnailUrl}
            alt={video.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-[1.02] group-active:scale-[1.02]"
          />
        ) : (
          gradientFallback
        )}

        {hasRealThumbnail && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 end-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-[#111113]/90 text-white transition-transform duration-150 group-hover:scale-[1.02] group-active:scale-[1.02]"
          >
            <Icon name="play" size={14} className="ms-0.5" />
          </span>
        )}

        {isDownloaded && (
          <Badge
            variant="accent"
            className="absolute top-2.5 start-2.5 shadow-sm"
          >
            <Icon name="check" size={12} />
            <span>{t('offline.badgeDownloaded')}</span>
          </Badge>
        )}

        <Badge
          variant="overlay"
          className="absolute top-2.5 end-2.5"
        >
          {languageLabel}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-1.5">
          <h2 className="line-clamp-2 text-base font-bold leading-snug text-ink group-hover:text-accent-ink">
            {video.title}
          </h2>

          <p className="flex items-center gap-1.5 truncate text-xs text-muted">
            <Icon name="user" size={13} className="shrink-0" />
            <span className="truncate">
              {t('library.byTeacher', { name: video.teacher_name })}
            </span>
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <Badge variant="neutral">{topicLabel}</Badge>

          <span className="text-xs font-semibold text-muted">
            {smallest
              ? `${getQualityLabel(smallest.quality, t('watch.qualityStandard'))} · ${formatBytes(smallest.size_bytes)}`
              : t('library.noFileYet')}
          </span>
        </div>
      </div>
    </Link>
  );
}
