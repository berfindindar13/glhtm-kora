export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'student' | 'teacher' | 'moderator';

export type VideoStatus = 'pending' | 'in_review' | 'approved' | 'rejected';

export type VideoQuality = '240p' | '360p' | '720p' | 'original';

export interface PublicVideoQuality {
  quality: VideoQuality;
  size_bytes: number;
  storage_path: string;
}

export interface ModerationChecklist {
  accuracy: boolean;
  copyright: boolean;
  suitability: boolean;
}

export interface ProfileRow {
  id: string;
  display_name: string;
  role: UserRole;
  preferred_language: string;
  created_at: string;
}

export interface VideoRow {
  id: string;
  teacher_id: string;
  title: string;
  description: string;
  language: string;
  topic: string;
  license: string;
  status: VideoStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  thumbnail_path: string | null;
  created_at: string;
}

export interface VideoFileRow {
  id: string;
  video_id: string;
  quality: VideoQuality;
  storage_path: string;
  size_bytes: number;
}

export interface ModerationReviewRow {
  id: string;
  video_id: string;
  moderator_id: string;
  checklist: Json;
  decision: Extract<VideoStatus, 'approved' | 'rejected'>;
  reason: string | null;
  created_at: string;
}

export interface PublicVideoRow {
  id: string;
  title: string;
  description: string;
  language: string;
  topic: string;
  license: string;
  thumbnail_path: string | null;
  created_at: string;
  teacher_name: string;
  qualities: PublicVideoQuality[];
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          display_name?: string;
          role?: UserRole;
          preferred_language?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          role?: UserRole;
          preferred_language?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      videos: {
        Row: VideoRow;
        Insert: {
          id?: string;
          teacher_id: string;
          title: string;
          description?: string;
          language: string;
          topic: string;
          license?: string;
          status?: VideoStatus;
          rejection_reason?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          thumbnail_path?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          teacher_id?: string;
          title?: string;
          description?: string;
          language?: string;
          topic?: string;
          license?: string;
          status?: VideoStatus;
          rejection_reason?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          thumbnail_path?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'videos_teacher_id_fkey';
            columns: ['teacher_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'videos_reviewed_by_fkey';
            columns: ['reviewed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      video_files: {
        Row: VideoFileRow;
        Insert: {
          id?: string;
          video_id: string;
          quality: VideoQuality;
          storage_path: string;
          size_bytes: number;
        };
        Update: {
          id?: string;
          video_id?: string;
          quality?: VideoQuality;
          storage_path?: string;
          size_bytes?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'video_files_video_id_fkey';
            columns: ['video_id'];
            isOneToOne: false;
            referencedRelation: 'videos';
            referencedColumns: ['id'];
          },
        ];
      };
      moderation_reviews: {
        Row: ModerationReviewRow;
        Insert: {
          id?: string;
          video_id: string;
          moderator_id: string;
          checklist?: Json;
          decision: Extract<VideoStatus, 'approved' | 'rejected'>;
          reason?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          video_id?: string;
          moderator_id?: string;
          checklist?: Json;
          decision?: Extract<VideoStatus, 'approved' | 'rejected'>;
          reason?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'moderation_reviews_video_id_fkey';
            columns: ['video_id'];
            isOneToOne: false;
            referencedRelation: 'videos';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'moderation_reviews_moderator_id_fkey';
            columns: ['moderator_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      public_videos: {
        Row: PublicVideoRow;
        Relationships: [];
      };
    };
    Functions: {
      is_moderator: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_teacher: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole;
      };
      is_approved_video_storage_path: {
        Args: {
          object_path: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      user_role: UserRole;
      video_status: VideoStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
