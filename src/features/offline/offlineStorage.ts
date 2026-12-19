import type { PublicVideoRow } from '../../lib/database.types';
import {
  offlineDb,
  type DownloadedVideoRecord,
  type LibraryCacheRecord,
} from './offlineDb';

export interface StorageEstimateInfo {
  supported: boolean;
  usage: number | null;
  quota: number | null;
  available: number | null;
}

export interface StorageQuotaCheck {
  ok: boolean;
  requiredBytes: number;
  availableBytes: number | null;
}

export interface DownloadedVideoWithBlob {
  record: DownloadedVideoRecord;
  blob: Blob;
}

const STORAGE_SAFETY_MULTIPLIER = 1.2;

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    if (navigator.storage.persisted) {
      const alreadyPersisted = await navigator.storage.persisted();
      if (alreadyPersisted) return true;
    }
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getStorageEstimate(): Promise<StorageEstimateInfo> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { supported: false, usage: null, quota: null, available: null };
  }

  try {
    const estimate = await navigator.storage.estimate();
    const usage =
      typeof estimate.usage === 'number' && Number.isFinite(estimate.usage)
        ? estimate.usage
        : null;
    const quota =
      typeof estimate.quota === 'number' &&
      Number.isFinite(estimate.quota) &&
      estimate.quota > 0
        ? estimate.quota
        : null;
    const available =
      quota !== null && usage !== null ? Math.max(0, quota - usage) : null;

    return {
      supported: quota !== null,
      usage,
      quota,
      available,
    };
  } catch {
    return { supported: false, usage: null, quota: null, available: null };
  }
}

export async function checkStorageQuota(
  fileSizeBytes: number,
): Promise<StorageQuotaCheck> {
  const requiredBytes = Math.ceil(fileSizeBytes * STORAGE_SAFETY_MULTIPLIER);
  const estimate = await getStorageEstimate();

  if (estimate.available === null) {
    // Allow attempt when browser does not expose quota; Dexie catches QuotaExceededError.
    return { ok: true, requiredBytes, availableBytes: null };
  }

  return {
    ok: estimate.available >= requiredBytes,
    requiredBytes,
    availableBytes: estimate.available,
  };
}

export async function getKoraDownloadsUsage(): Promise<{
  totalBytes: number;
  count: number;
}> {
  const records = await offlineDb.downloads.toArray();
  const totalBytes = records.reduce(
    (sum, item) => sum + item.size_bytes + (item.thumbnail?.size ?? 0),
    0,
  );
  return { totalBytes, count: records.length };
}

export async function listDownloadedVideos(): Promise<DownloadedVideoRecord[]> {
  return offlineDb.downloads.orderBy('downloaded_at').reverse().toArray();
}

export async function getDownloadedVideo(
  videoId: string,
): Promise<DownloadedVideoRecord | null> {
  const record = await offlineDb.downloads.get(videoId);
  return record ?? null;
}

export async function getDownloadedVideoWithBlob(
  videoId: string,
): Promise<DownloadedVideoWithBlob | null> {
  const [record, blobRow] = await Promise.all([
    offlineDb.downloads.get(videoId),
    offlineDb.blobs.get(videoId),
  ]);

  if (!record || !blobRow?.blob) {
    // Clean up any inconsistent orphan row so UI state stays accurate.
    if (record && !blobRow?.blob) {
      await offlineDb.downloads.delete(videoId).catch(() => undefined);
    } else if (!record && blobRow) {
      await offlineDb.blobs.delete(videoId).catch(() => undefined);
    }
    return null;
  }

  return { record, blob: blobRow.blob };
}

export async function deleteDownloadedVideo(videoId: string): Promise<void> {
  await offlineDb.transaction(
    'rw',
    offlineDb.downloads,
    offlineDb.blobs,
    async () => {
      await offlineDb.downloads.delete(videoId);
      await offlineDb.blobs.delete(videoId);
    },
  );
}

export async function deleteAllDownloadedVideos(): Promise<void> {
  await offlineDb.transaction(
    'rw',
    offlineDb.downloads,
    offlineDb.blobs,
    async () => {
      await offlineDb.downloads.clear();
      await offlineDb.blobs.clear();
    },
  );
}

export async function saveLibraryCache(
  videos: PublicVideoRow[],
): Promise<void> {
  try {
    await offlineDb.libraryCache.put({
      key: 'public_videos',
      videos,
      fetched_at: new Date().toISOString(),
    });
  } catch {
    // Non-fatal: failing to cache metadata should not break online browsing.
  }
}

export async function readLibraryCache(): Promise<LibraryCacheRecord | null> {
  try {
    const cached = await offlineDb.libraryCache.get('public_videos');
    return cached ?? null;
  } catch {
    return null;
  }
}

export async function getPlaybackProgress(videoId: string): Promise<number> {
  try {
    const row = await offlineDb.progress.get(videoId);
    if (!row || !Number.isFinite(row.position_seconds) || row.position_seconds < 0) {
      return 0;
    }
    return row.position_seconds;
  } catch {
    return 0;
  }
}

export async function savePlaybackProgress(
  videoId: string,
  positionSeconds: number,
): Promise<void> {
  if (!Number.isFinite(positionSeconds) || positionSeconds < 0) return;
  try {
    await offlineDb.progress.put({
      id: videoId,
      position_seconds: Math.floor(positionSeconds),
      updated_at: new Date().toISOString(),
    });
  } catch {
    // Non-fatal if IndexedDB is temporarily unavailable.
  }
}
