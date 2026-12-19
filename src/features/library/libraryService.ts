import type {
  PublicVideoQuality,
  PublicVideoRow,
  VideoQuality,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import {
  isLikelyNetworkError,
  reportNetworkOffline,
  reportNetworkOnline,
} from '../offline/useOnlineStatus';

const VALID_QUALITIES = new Set<VideoQuality>([
  '240p',
  '360p',
  '720p',
  'original',
]);

export function normalizeQualities(raw: unknown): PublicVideoQuality[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is PublicVideoQuality => {
      if (typeof item !== 'object' || item === null) return false;
      const candidate = item as Record<string, unknown>;
      return (
        typeof candidate.quality === 'string' &&
        VALID_QUALITIES.has(candidate.quality as VideoQuality) &&
        typeof candidate.size_bytes === 'number' &&
        typeof candidate.storage_path === 'string' &&
        candidate.storage_path.length > 0
      );
    })
    .sort((a, b) => a.size_bytes - b.size_bytes);
}

export function getThumbnailPublicUrl(
  thumbnailPath: string | null | undefined,
): string | null {
  if (!thumbnailPath || !supabase) return null;
  return supabase.storage.from('thumbnails').getPublicUrl(thumbnailPath).data
    .publicUrl;
}

export async function fetchPublicVideos(): Promise<PublicVideoRow[]> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  try {
    const { data, error } = await supabase
      .from('public_videos')
      .select(
        'id, title, description, language, topic, license, thumbnail_path, created_at, teacher_name, qualities',
      )
      .order('created_at', { ascending: false })
      .limit(100)
      .returns<PublicVideoRow[]>();

    if (error) {
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
      }
      throw new Error(error.message);
    }

    reportNetworkOnline();
    return (data ?? []).map((row) => ({
      ...row,
      qualities: normalizeQualities(row.qualities),
    }));
  } catch (error) {
    if (isLikelyNetworkError(error)) {
      reportNetworkOffline();
    }
    throw error;
  }
}

export async function fetchPublicVideoById(
  videoId: string,
): Promise<PublicVideoRow | null> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  try {
    const { data, error } = await supabase
      .from('public_videos')
      .select(
        'id, title, description, language, topic, license, thumbnail_path, created_at, teacher_name, qualities',
      )
      .eq('id', videoId)
      .maybeSingle<PublicVideoRow>();

    if (error) {
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
      }
      throw new Error(error.message);
    }

    reportNetworkOnline();
    if (!data) {
      return null;
    }

    return {
      ...data,
      qualities: normalizeQualities(data.qualities),
    };
  } catch (error) {
    if (isLikelyNetworkError(error)) {
      reportNetworkOffline();
    }
    throw error;
  }
}

export async function createSignedPlaybackUrl(
  storagePath: string,
  expiresInSeconds = 3600,
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  try {
    const { data, error } = await supabase.storage
      .from('videos')
      .createSignedUrl(storagePath, expiresInSeconds);

    if (error || !data?.signedUrl) {
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
      }
      throw new Error(error?.message ?? 'Could not create playback URL.');
    }

    reportNetworkOnline();
    return data.signedUrl;
  } catch (error) {
    if (isLikelyNetworkError(error)) {
      reportNetworkOffline();
    }
    throw error;
  }
}
