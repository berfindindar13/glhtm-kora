import { useEffect, useState } from 'react';

interface BlobThumbnailProps {
  blob: Blob | null;
  alt: string;
  fallbackLabel: string;
  className?: string;
}

export function BlobThumbnail({
  blob,
  alt,
  fallbackLabel,
  className = 'h-full w-full object-cover',
}: BlobThumbnailProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!blob) {
      setObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(blob);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  if (!objectUrl || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
        <span className="text-xs font-semibold uppercase tracking-wide">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={objectUrl}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
