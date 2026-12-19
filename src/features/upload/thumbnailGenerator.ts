const MAX_THUMBNAIL_WIDTH = 640;
const CAPTURE_TIMEOUT_MS = 6000;

/**
 * Extracts a JPEG thumbnail frame at ~1s from a local video File using
 * an offscreen <video> and <canvas>. Returns null if extraction fails
 * or times out so uploads are never blocked by unusual codecs.
 */
export function generateThumbnailFromVideo(file: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      resolve(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let settled = false;

    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onerror = null;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    const finish = (blob: Blob | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      cleanup();
      resolve(blob);
    };

    const timeoutId = window.setTimeout(() => {
      finish(null);
    }, CAPTURE_TIMEOUT_MS);

    video.onerror = () => {
      finish(null);
    };

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const targetTime =
        duration > 1.2 ? 1 : duration > 0 ? Math.max(0, duration / 2) : 0;

      try {
        video.currentTime = targetTime;
      } catch {
        finish(null);
      }
    };

    video.onseeked = () => {
      try {
        const sourceWidth = video.videoWidth;
        const sourceHeight = video.videoHeight;
        if (!sourceWidth || !sourceHeight) {
          finish(null);
          return;
        }

        const scale =
          sourceWidth > MAX_THUMBNAIL_WIDTH
            ? MAX_THUMBNAIL_WIDTH / sourceWidth
            : 1;
        const width = Math.max(1, Math.round(sourceWidth * scale));
        const height = Math.max(1, Math.round(sourceHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }

        ctx.drawImage(video, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            finish(blob);
          },
          'image/jpeg',
          0.8,
        );
      } catch {
        finish(null);
      }
    };

    video.src = objectUrl;
  });
}
