import type {
  ModerationChecklist,
  VideoFileRow,
  VideoRow,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';

export interface ModerationVideoItem extends VideoRow {
  teacher: { display_name: string } | null;
  video_files: VideoFileRow[];
}

export interface SignedVideoFile extends VideoFileRow {
  signedUrl: string;
}

export interface SubmitDecisionInput {
  videoId: string;
  moderatorId: string;
  decision: 'approved' | 'rejected';
  checklist: ModerationChecklist;
  reason?: string;
}

export type SubmitDecisionResult =
  | {
      outcome: 'updated';
      reviewedAt: string;
      auditWarning?: string;
    }
  | {
      outcome: 'already_decided';
    };

const MODERATION_SELECT =
  'id, teacher_id, title, description, language, topic, license, status, rejection_reason, reviewed_by, reviewed_at, thumbnail_path, created_at, teacher:profiles!videos_teacher_id_fkey(display_name), video_files(id, video_id, quality, storage_path, size_bytes)';

export async function fetchModerationQueue(): Promise<ModerationVideoItem[]> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from('videos')
    .select(MODERATION_SELECT)
    .in('status', ['pending', 'in_review'])
    .order('created_at', { ascending: true })
    .returns<ModerationVideoItem[]>();

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function fetchRecentlyReviewed(): Promise<ModerationVideoItem[]> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from('videos')
    .select(MODERATION_SELECT)
    .in('status', ['approved', 'rejected'])
    .order('reviewed_at', { ascending: false })
    .limit(30)
    .returns<ModerationVideoItem[]>();

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function fetchVideoForModeration(
  videoId: string,
): Promise<ModerationVideoItem | null> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from('videos')
    .select(MODERATION_SELECT)
    .eq('id', videoId)
    .maybeSingle<ModerationVideoItem>();

  if (error) {
    throw new Error(error.message);
  }

  return data ?? null;
}

/**
 * Transitions a video from 'pending' to 'in_review'.
 * Only updates rows currently in 'pending' status.
 */
export async function markVideoInReview(videoId: string): Promise<boolean> {
  if (!supabase) {
    return false;
  }

  const { data, error } = await supabase
    .from('videos')
    .update({ status: 'in_review' })
    .eq('id', videoId)
    .eq('status', 'pending')
    .select('id')
    .returns<Array<{ id: string }>>();

  if (error) {
    throw new Error(error.message);
  }

  return (data?.length ?? 0) > 0;
}

export async function createSignedModerationUrls(
  files: VideoFileRow[],
  expiresInSeconds = 3600,
): Promise<SignedVideoFile[]> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const sorted = [...files].sort((a, b) => a.size_bytes - b.size_bytes);
  const results = await Promise.all(
    sorted.map(async (file) => {
      const { data, error } = await supabase!.storage
        .from('videos')
        .createSignedUrl(file.storage_path, expiresInSeconds);

      if (error || !data?.signedUrl) {
        throw new Error(
          error?.message ?? `Could not create signed URL for ${file.quality}.`,
        );
      }

      return {
        ...file,
        signedUrl: data.signedUrl,
      };
    }),
  );

  return results;
}

export async function submitModerationDecision(
  input: SubmitDecisionInput,
): Promise<SubmitDecisionResult> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const reviewedAt = new Date().toISOString();
  const normalizedReason =
    input.decision === 'rejected' ? (input.reason?.trim() ?? '') : null;

  const { data: updatedRows, error: updateError } = await supabase
    .from('videos')
    .update({
      status: input.decision,
      reviewed_by: input.moderatorId,
      reviewed_at: reviewedAt,
      rejection_reason: normalizedReason,
    })
    .eq('id', input.videoId)
    .in('status', ['pending', 'in_review'])
    .select('id')
    .returns<Array<{ id: string }>>();

  if (updateError) {
    throw new Error(updateError.message);
  }

  if (!updatedRows || updatedRows.length === 0) {
    return { outcome: 'already_decided' };
  }

  const { error: auditError } = await supabase
    .from('moderation_reviews')
    .insert({
      video_id: input.videoId,
      moderator_id: input.moderatorId,
      checklist: input.checklist,
      decision: input.decision,
      reason: normalizedReason,
    });

  if (auditError) {
    return {
      outcome: 'updated',
      reviewedAt,
      auditWarning: auditError.message,
    };
  }

  return {
    outcome: 'updated',
    reviewedAt,
  };
}
