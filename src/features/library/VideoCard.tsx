import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatBytes, getVideoLanguageLabel } from '../../lib/constants';
import type { PublicVideoQuality, PublicVideoRow } from '../../lib/database.types';
import { BlobThumbnail } from '../offline/BlobThumbnail';
import { useOnlineStatus } from '../offline/useOnlineStatus';
import { getThumbnailPublicUrl } from './libraryService';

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

  return (
    <Link
      to={`/watch/${video.id}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-start shadow-xs transition-colors hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900"
    >
      <div className="relative aspect-video w-full bg-slate-100">
        {localThumbnailBlob ? (
          <BlobThumbnail
            blob={localThumbnailBlob}
            alt={video.title}
            fallbackLabel={video.language}
          />
        ) : remoteThumbnailUrl ? (
          <img
            src={remoteThumbnailUrl}
            alt={video.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-600">
            <span className="text-xs font-semibold uppercase tracking-wide">
              {video.language}
            </span>
          </div>
        )}

        {isDownloaded && (
          <span className="absolute top-2 start-2 rounded-md bg-emerald-700/95 ps-2 pe-2 py-0.5 text-xs font-medium text-white shadow-xs">
            {t('offline.badgeDownloaded')}
          </span>
        )}

        <span className="absolute top-2 end-2 rounded-md bg-slate-900/85 ps-2 pe-2 py-0.5 text-xs font-medium text-white">
          {languageLabel}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h2 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:underline">
          {video.title}
        </h2>

        <p className="mt-1 truncate text-xs text-slate-600">
          {t('library.byTeacher', { name: video.teacher_name })}
        </p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <span className="inline-flex items-center rounded-full bg-slate-100 ps-2.5 pe-2.5 py-0.5 text-xs font-medium text-slate-700">
            {topicLabel}
          </span>

          <span className="text-xs font-medium text-slate-600">
            {smallest
              ? `${smallest.quality} · ${formatBytes(smallest.size_bytes)}`
              : t('library.noFileYet')}
          </span>
        </div>
      </div>
    </Link>
  );
}
