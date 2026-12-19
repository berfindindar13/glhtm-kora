-- ============================================================================
-- Kora — Migration 0002: RLS Fixes, Delete/Storage Policies & Public View
-- Safe to re-run (idempotent via DROP POLICY IF EXISTS / CREATE OR REPLACE).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- (a) Tighten video_files INSERT policy:
--     storage_path must start with auth.uid()::text || '/' and the parent
--     video must belong to the teacher and still be in 'pending' status.
-- ----------------------------------------------------------------------------
drop policy if exists "video_files_insert_own_teacher" on public.video_files;

create policy "video_files_insert_own_teacher"
  on public.video_files
  for insert
  to authenticated
  with check (
    public.is_teacher()
    and left(storage_path, length(auth.uid()::text) + 1) = auth.uid()::text || '/'
    and exists (
      select 1
      from public.videos v
      where v.id = video_id
        and v.teacher_id = auth.uid()
        and v.status = 'pending'
    )
  );

-- ----------------------------------------------------------------------------
-- (b) Allow teachers to delete their own videos when pending or rejected.
--     (video_files rows are removed via ON DELETE CASCADE.)
-- ----------------------------------------------------------------------------
drop policy if exists "videos_delete_own_teacher_pending_or_rejected" on public.videos;

create policy "videos_delete_own_teacher_pending_or_rejected"
  on public.videos
  for delete
  to authenticated
  using (
    auth.uid() = teacher_id
    and public.is_teacher()
    and status in ('pending', 'rejected')
  );

-- ----------------------------------------------------------------------------
-- (c) Allow teachers to update and delete objects in their own folder of
--     the 'videos' and 'thumbnails' storage buckets.
-- ----------------------------------------------------------------------------
drop policy if exists "storage_videos_update_teacher_own_folder" on storage.objects;

create policy "storage_videos_update_teacher_own_folder"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'videos'
    and public.is_teacher()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'videos'
    and public.is_teacher()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_videos_delete_teacher_own_folder" on storage.objects;

create policy "storage_videos_delete_teacher_own_folder"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'videos'
    and public.is_teacher()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_thumbnails_update_teacher_own_folder" on storage.objects;

create policy "storage_thumbnails_update_teacher_own_folder"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'thumbnails'
    and public.is_teacher()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'thumbnails'
    and public.is_teacher()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_thumbnails_delete_teacher_own_folder" on storage.objects;

create policy "storage_thumbnails_delete_teacher_own_folder"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'thumbnails'
    and public.is_teacher()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ----------------------------------------------------------------------------
-- (d) Allow moderators to delete any video and read moderation_reviews of
--     any video.
-- ----------------------------------------------------------------------------
drop policy if exists "videos_delete_moderator" on public.videos;

create policy "videos_delete_moderator"
  on public.videos
  for delete
  to authenticated
  using (public.is_moderator());

drop policy if exists "moderation_reviews_select_moderator" on public.moderation_reviews;

create policy "moderation_reviews_select_moderator"
  on public.moderation_reviews
  for select
  to authenticated
  using (public.is_moderator());

-- ----------------------------------------------------------------------------
-- (e) Include storage_path inside public_videos.qualities so students (anon
--     or signed in) can request signed playback URLs for approved videos.
-- ----------------------------------------------------------------------------
create or replace view public.public_videos as
select
  v.id,
  v.title,
  v.description,
  v.language,
  v.topic,
  v.license,
  v.thumbnail_path,
  v.created_at,
  p.display_name as teacher_name,
  coalesce(
    jsonb_agg(
      jsonb_build_object(
        'quality', vf.quality,
        'size_bytes', vf.size_bytes,
        'storage_path', vf.storage_path
      )
      order by vf.size_bytes asc
    ) filter (where vf.id is not null),
    '[]'::jsonb
  ) as qualities
from public.videos v
join public.profiles p on p.id = v.teacher_id
left join public.video_files vf on vf.video_id = v.id
where v.status = 'approved'
group by v.id, p.display_name;

grant select on public.public_videos to anon, authenticated;
