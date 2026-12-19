import type {
  SecondaryVideoQuality,
  TopicId,
  VideoLicense,
} from '../../lib/constants';
import type {
  VideoFileRow,
  VideoQuality,
  VideoRow,
} from '../../lib/database.types';
import {
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from '../../lib/supabase';
import { generateThumbnailFromVideo } from './thumbnailGenerator';

export interface TeacherVideoItem extends VideoRow {
  video_files: VideoFileRow[];
}

export type UploadStage = 'preparing' | 'creating' | 'uploading' | 'saving';

export interface UploadProgressState {
  stage: UploadStage;
  percent: number;
}

export interface UploadLessonInput {
  teacherId: string;
  title: string;
  description: string;
  language: string;
  topic: TopicId;
  license: VideoLicense;
  mainFile: File;
  secondaryFile?: File | null;
  secondaryQuality?: SecondaryVideoQuality;
  thumbnailFile?: File | null;
}

function generateUuid(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getFileExtension(file: File, fallback: string): string {
  const fromName = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (/^[a-z0-9]{1,8}$/.test(fromName)) {
    return fromName;
  }
  const fromMime = file.type.split('/')[1]?.split('+')[0]?.toLowerCase() ?? '';
  if (/^[a-z0-9]{1,8}$/.test(fromMime)) {
    return fromMime === 'jpeg' ? 'jpg' : fromMime;
  }
  return fallback;
}

function encodeStoragePath(path: string): string {
  return path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function uploadObjectWithProgress(
  bucket: string,
  path: string,
  body: Blob,
  contentType: string,
  accessToken: string,
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeStoragePath(path)}`;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('apikey', supabaseAnonKey);
    xhr.setRequestHeader('x-upsert', 'true');
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      let message = `Upload failed (${xhr.status})`;
      try {
        const parsed = JSON.parse(xhr.responseText) as {
          message?: string;
          error?: string;
        };
        if (parsed.message) message = parsed.message;
        else if (parsed.error) message = parsed.error;
      } catch {
        // Ignore non-JSON response body.
      }
      reject(new Error(message));
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading file.'));
    };

    xhr.onabort = () => {
      reject(new Error('Upload was cancelled.'));
    };

    xhr.send(body);
  });
}

export async function uploadLesson(
  input: UploadLessonInput,
  onProgress?: (state: UploadProgressState) => void,
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error('Please sign in again before uploading.');
  }

  const accessToken = session.access_token;
  const videoId = generateUuid();

  onProgress?.({ stage: 'preparing', percent: 2 });

  let thumbBlob: Blob | null = input.thumbnailFile ?? null;
  let thumbExt = input.thumbnailFile
    ? getFileExtension(input.thumbnailFile, 'jpg')
    : 'jpg';
  let thumbContentType = input.thumbnailFile?.type || 'image/jpeg';

  if (!thumbBlob) {
    thumbBlob = await generateThumbnailFromVideo(input.mainFile);
    thumbExt = 'jpg';
    thumbContentType = 'image/jpeg';
  }

  const thumbnailPath = thumbBlob
    ? `${input.teacherId}/${videoId}/thumb.${thumbExt}`
    : null;

  let videoRowInserted = false;
  const uploadedVideoPaths: string[] = [];
  let uploadedThumbnailPath: string | null = null;

  try {
    onProgress?.({ stage: 'creating', percent: 5 });

    const { error: insertVideoError } = await supabase.from('videos').insert({
      id: videoId,
      teacher_id: input.teacherId,
      title: input.title.trim(),
      description: input.description.trim(),
      language: input.language,
      topic: input.topic,
      license: input.license,
      status: 'pending',
      thumbnail_path: thumbnailPath,
    });

    if (insertVideoError) {
      throw new Error(insertVideoError.message);
    }
    videoRowInserted = true;

    const filesToUpload: Array<{
      quality: VideoQuality;
      file: File;
      storagePath: string;
    }> = [
      {
        quality: 'original',
        file: input.mainFile,
        storagePath: `${input.teacherId}/${videoId}/original.${getFileExtension(input.mainFile, 'mp4')}`,
      },
    ];

    if (input.secondaryFile && input.secondaryQuality) {
      filesToUpload.push({
        quality: input.secondaryQuality,
        file: input.secondaryFile,
        storagePath: `${input.teacherId}/${videoId}/${input.secondaryQuality}.${getFileExtension(input.secondaryFile, 'mp4')}`,
      });
    }

    const totalBytes = filesToUpload.reduce(
      (sum, item) => sum + item.file.size,
      0,
    );
    let completedBytes = 0;

    for (const item of filesToUpload) {
      onProgress?.({
        stage: 'uploading',
        percent: Math.min(
          92,
          Math.max(5, Math.round(5 + (completedBytes / Math.max(1, totalBytes)) * 87)),
        ),
      });

      await uploadObjectWithProgress(
        'videos',
        item.storagePath,
        item.file,
        item.file.type || 'video/mp4',
        accessToken,
        (loaded) => {
          const combined = completedBytes + loaded;
          const pct = Math.min(
            92,
            Math.max(5, Math.round(5 + (combined / Math.max(1, totalBytes)) * 87)),
          );
          onProgress?.({ stage: 'uploading', percent: pct });
        },
      );

      uploadedVideoPaths.push(item.storagePath);
      completedBytes += item.file.size;
    }

    onProgress?.({ stage: 'saving', percent: 94 });

    const { error: filesInsertError } = await supabase
      .from('video_files')
      .insert(
        filesToUpload.map((item) => ({
          video_id: videoId,
          quality: item.quality,
          storage_path: item.storagePath,
          size_bytes: item.file.size,
        })),
      );

    if (filesInsertError) {
      throw new Error(filesInsertError.message);
    }

    if (thumbBlob && thumbnailPath) {
      const { error: thumbError } = await supabase.storage
        .from('thumbnails')
        .upload(thumbnailPath, thumbBlob, {
          contentType: thumbContentType,
          upsert: true,
        });

      if (thumbError) {
        throw new Error(thumbError.message);
      }
      uploadedThumbnailPath = thumbnailPath;
    }

    onProgress?.({ stage: 'saving', percent: 100 });
    return videoId;
  } catch (err) {
    // Best-effort rollback of storage objects and database row.
    if (uploadedVideoPaths.length > 0) {
      await supabase.storage.from('videos').remove(uploadedVideoPaths);
    }
    if (uploadedThumbnailPath) {
      await supabase.storage.from('thumbnails').remove([uploadedThumbnailPath]);
    }
    if (videoRowInserted) {
      await supabase.from('videos').delete().eq('id', videoId);
    }
    throw err;
  }
}

export async function fetchMyVideos(
  teacherId: string,
): Promise<TeacherVideoItem[]> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from('videos')
    .select(
      'id, teacher_id, title, description, language, topic, license, status, rejection_reason, reviewed_by, reviewed_at, thumbnail_path, created_at, video_files(id, video_id, quality, storage_path, size_bytes)',
    )
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: false })
    .returns<TeacherVideoItem[]>();

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function deleteMyVideo(video: TeacherVideoItem): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const videoPaths = (video.video_files ?? []).map((f) => f.storage_path);
  if (videoPaths.length > 0) {
    await supabase.storage.from('videos').remove(videoPaths);
  }
  if (video.thumbnail_path) {
    await supabase.storage.from('thumbnails').remove([video.thumbnail_path]);
  }

  const { error } = await supabase
    .from('videos')
    .delete()
    .eq('id', video.id)
    .in('status', ['pending', 'rejected']);

  if (error) {
    throw new Error(error.message);
  }
}
