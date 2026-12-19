import Dexie, { type Table } from 'dexie';
import type { PublicVideoRow, VideoQuality } from '../../lib/database.types';

export interface DownloadedVideoRecord {
  id: string;
  title: string;
  description: string;
  teacher_name: string;
  language: string;
  topic: string;
  license: string;
  quality: VideoQuality;
  size_bytes: number;
  thumbnail: Blob | null;
  downloaded_at: string;
}

export interface VideoBlobRecord {
  id: string;
  blob: Blob;
}

export interface LibraryCacheRecord {
  key: 'public_videos';
  videos: PublicVideoRow[];
  fetched_at: string;
}

export interface PlaybackProgressRecord {
  id: string;
  position_seconds: number;
  updated_at: string;
}

class KoraOfflineDatabase extends Dexie {
  downloads!: Table<DownloadedVideoRecord, string>;
  blobs!: Table<VideoBlobRecord, string>;
  libraryCache!: Table<LibraryCacheRecord, 'public_videos'>;
  progress!: Table<PlaybackProgressRecord, string>;

  constructor() {
    super('kora-offline');

    // Keep video Blobs in a separate store from metadata so listing stays fast.
    this.version(1).stores({
      downloads: 'id, downloaded_at',
      blobs: 'id',
      libraryCache: 'key',
      progress: 'id',
    });
  }
}

export const offlineDb = new KoraOfflineDatabase();
