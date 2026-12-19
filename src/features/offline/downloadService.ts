import { useSyncExternalStore } from 'react';
import type {
  PublicVideoQuality,
  PublicVideoRow,
  VideoQuality,
} from '../../lib/database.types';
import {
  createSignedPlaybackUrl,
  getThumbnailPublicUrl,
} from '../library/libraryService';
import { offlineDb, type DownloadedVideoRecord } from './offlineDb';
import {
  checkStorageQuota,
  deleteDownloadedVideo,
  requestPersistentStorage,
} from './offlineStorage';
import {
  isEffectivelyOnline,
  isLikelyNetworkError,
  reportNetworkOffline,
  reportNetworkOnline,
} from './useOnlineStatus';

export type DownloadErrorCode =
  | 'OFFLINE'
  | 'INSUFFICIENT_STORAGE'
  | 'CANCELLED'
  | 'FAILED';

export interface DownloadTaskState {
  videoId: string;
  quality: VideoQuality;
  status: 'downloading' | 'saving' | 'completed' | 'error' | 'cancelled';
  loaded: number;
  total: number;
  percent: number;
  errorCode: DownloadErrorCode | null;
  requiredBytes?: number;
  availableBytes?: number | null;
}

export class OfflineDownloadError extends Error {
  readonly code: DownloadErrorCode;
  readonly requiredBytes?: number;
  readonly availableBytes?: number | null;

  constructor(
    code: DownloadErrorCode,
    message: string,
    meta?: { requiredBytes?: number; availableBytes?: number | null },
  ) {
    super(message);
    this.name = 'OfflineDownloadError';
    this.code = code;
    this.requiredBytes = meta?.requiredBytes;
    this.availableBytes = meta?.availableBytes;
  }
}

// Module-level store so leaving /watch/:id and returning preserves progress & Cancel.
const taskMap = new Map<string, DownloadTaskState>();
const controllerMap = new Map<string, AbortController>();
const listeners = new Set<() => void>();
let persistenceRequested = false;

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function setTask(videoId: string, state: DownloadTaskState) {
  taskMap.set(videoId, state);
  emitChange();
}

export function clearDownloadTask(videoId: string): void {
  if (controllerMap.has(videoId)) return;
  if (taskMap.delete(videoId)) {
    emitChange();
  }
}

export function cancelVideoDownload(videoId: string): void {
  const controller = controllerMap.get(videoId);
  if (controller) {
    controller.abort();
  }
}

export function getDownloadTask(videoId: string): DownloadTaskState | null {
  return taskMap.get(videoId) ?? null;
}

export function useDownloadTask(
  videoId: string | undefined,
): DownloadTaskState | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => (videoId ? (taskMap.get(videoId) ?? null) : null),
    () => null,
  );
}

export function resolveVideoMimeType(
  contentTypeHeader: string | null,
  storagePath: string,
): string {
  const normalizedHeader = contentTypeHeader
    ?.split(';')[0]
    ?.trim()
    .toLowerCase();

  if (
    normalizedHeader &&
    normalizedHeader.startsWith('video/') &&
    normalizedHeader !== 'application/octet-stream'
  ) {
    return normalizedHeader;
  }

  const cleanPath = storagePath.split('?')[0].toLowerCase();
  if (cleanPath.endsWith('.webm')) return 'video/webm';
  if (cleanPath.endsWith('.mov')) return 'video/quicktime';
  if (cleanPath.endsWith('.ogg') || cleanPath.endsWith('.ogv')) {
    return 'video/ogg';
  }
  if (cleanPath.endsWith('.mp4') || cleanPath.endsWith('.m4v')) {
    return 'video/mp4';
  }

  return 'video/mp4';
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: unknown }).name;
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED'
  );
}

async function fetchThumbnailBlob(
  thumbnailPath: string | null,
  signal: AbortSignal,
): Promise<Blob | null> {
  const url = getThumbnailPublicUrl(thumbnailPath);
  if (!url) return null;

  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const blob = await response.blob();
    return blob.size > 0 ? blob : null;
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    // Thumbnail is optional; do not fail the video download if thumbnail fails.
    return null;
  }
}

export async function startVideoDownload(
  video: PublicVideoRow,
  quality: PublicVideoQuality,
): Promise<DownloadedVideoRecord | null> {
  // Prevent duplicate concurrent downloads for the same video.
  if (controllerMap.has(video.id)) {
    return null;
  }

  if (!isEffectivelyOnline()) {
    setTask(video.id, {
      videoId: video.id,
      quality: quality.quality,
      status: 'error',
      loaded: 0,
      total: quality.size_bytes,
      percent: 0,
      errorCode: 'OFFLINE',
    });
    return null;
  }

  // Request persistent storage on first download start (non-blocking).
  if (!persistenceRequested) {
    persistenceRequested = true;
    void requestPersistentStorage();
  }

  const quotaCheck = await checkStorageQuota(quality.size_bytes);
  if (!quotaCheck.ok) {
    setTask(video.id, {
      videoId: video.id,
      quality: quality.quality,
      status: 'error',
      loaded: 0,
      total: quality.size_bytes,
      percent: 0,
      errorCode: 'INSUFFICIENT_STORAGE',
      requiredBytes: quotaCheck.requiredBytes,
      availableBytes: quotaCheck.availableBytes,
    });
    return null;
  }

  const controller = new AbortController();
  controllerMap.set(video.id, controller);

  setTask(video.id, {
    videoId: video.id,
    quality: quality.quality,
    status: 'downloading',
    loaded: 0,
    total: quality.size_bytes,
    percent: 0,
    errorCode: null,
  });

  const chunks: BlobPart[] = [];
  let wroteToDb = false;

  try {
    const signedUrl = await createSignedPlaybackUrl(quality.storage_path, 3600);
    if (controller.signal.aborted) {
      throw new DOMException('Download cancelled', 'AbortError');
    }

    const response = await fetch(signedUrl, { signal: controller.signal });
    if (!response.ok) {
      throw new OfflineDownloadError(
        'FAILED',
        `Download failed with status ${response.status}`,
      );
    }

    reportNetworkOnline();

    const mimeType = resolveVideoMimeType(
      response.headers.get('content-type'),
      quality.storage_path,
    );
    const contentLengthHeader = Number(response.headers.get('content-length'));
    const expectedTotal =
      Number.isFinite(contentLengthHeader) && contentLengthHeader > 0
        ? contentLengthHeader
        : quality.size_bytes;

    let videoBlob: Blob;

    if (response.body && typeof response.body.getReader === 'function') {
      const reader = response.body.getReader();
      let loaded = 0;
      let lastReportedAt = 0;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            chunks.push(value as Uint8Array<ArrayBuffer>);
            loaded += value.byteLength;

            const now = Date.now();
            if (now - lastReportedAt >= 120 || loaded >= expectedTotal) {
              lastReportedAt = now;
              const percent =
                expectedTotal > 0
                  ? Math.min(99, Math.round((loaded / expectedTotal) * 100))
                  : 0;
              setTask(video.id, {
                videoId: video.id,
                quality: quality.quality,
                status: 'downloading',
                loaded,
                total: expectedTotal,
                percent,
                errorCode: null,
              });
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      if (controller.signal.aborted) {
        throw new DOMException('Download cancelled', 'AbortError');
      }

      videoBlob = new Blob(chunks, { type: mimeType });
      chunks.length = 0;
    } else {
      // Fallback for browsers without ReadableStream response.body.
      const rawBlob = await response.blob();
      if (controller.signal.aborted) {
        throw new DOMException('Download cancelled', 'AbortError');
      }
      videoBlob =
        rawBlob.type &&
        rawBlob.type.startsWith('video/') &&
        rawBlob.type !== 'application/octet-stream'
          ? rawBlob
          : new Blob([rawBlob], { type: mimeType });
    }

    setTask(video.id, {
      videoId: video.id,
      quality: quality.quality,
      status: 'saving',
      loaded: videoBlob.size,
      total: videoBlob.size || expectedTotal,
      percent: 99,
      errorCode: null,
    });

    const thumbnailBlob = await fetchThumbnailBlob(
      video.thumbnail_path,
      controller.signal,
    );

    if (controller.signal.aborted) {
      throw new DOMException('Download cancelled', 'AbortError');
    }

    const record: DownloadedVideoRecord = {
      id: video.id,
      title: video.title,
      description: video.description,
      teacher_name: video.teacher_name,
      language: video.language,
      topic: video.topic,
      license: video.license,
      quality: quality.quality,
      size_bytes: videoBlob.size || quality.size_bytes,
      thumbnail: thumbnailBlob,
      downloaded_at: new Date().toISOString(),
    };

    // Write video Blob + metadata atomically in one Dexie transaction.
    await offlineDb.transaction(
      'rw',
      offlineDb.downloads,
      offlineDb.blobs,
      async () => {
        await offlineDb.blobs.put({ id: video.id, blob: videoBlob });
        await offlineDb.downloads.put(record);
      },
    );
    wroteToDb = true;

    setTask(video.id, {
      videoId: video.id,
      quality: quality.quality,
      status: 'completed',
      loaded: record.size_bytes,
      total: record.size_bytes,
      percent: 100,
      errorCode: null,
    });

    return record;
  } catch (error) {
    chunks.length = 0;

    if (wroteToDb) {
      await deleteDownloadedVideo(video.id).catch(() => undefined);
    }

    if (isAbortError(error) || controller.signal.aborted) {
      setTask(video.id, {
        videoId: video.id,
        quality: quality.quality,
        status: 'cancelled',
        loaded: 0,
        total: quality.size_bytes,
        percent: 0,
        errorCode: 'CANCELLED',
      });
      return null;
    }

    if (isQuotaExceededError(error)) {
      const latestCheck = await checkStorageQuota(quality.size_bytes);
      setTask(video.id, {
        videoId: video.id,
        quality: quality.quality,
        status: 'error',
        loaded: 0,
        total: quality.size_bytes,
        percent: 0,
        errorCode: 'INSUFFICIENT_STORAGE',
        requiredBytes: latestCheck.requiredBytes,
        availableBytes: latestCheck.availableBytes,
      });
      return null;
    }

    if (isLikelyNetworkError(error)) {
      reportNetworkOffline();
      setTask(video.id, {
        videoId: video.id,
        quality: quality.quality,
        status: 'error',
        loaded: 0,
        total: quality.size_bytes,
        percent: 0,
        errorCode: 'OFFLINE',
      });
      return null;
    }

    setTask(video.id, {
      videoId: video.id,
      quality: quality.quality,
      status: 'error',
      loaded: 0,
      total: quality.size_bytes,
      percent: 0,
      errorCode: 'FAILED',
    });
    return null;
  } finally {
    controllerMap.delete(video.id);
  }
}
