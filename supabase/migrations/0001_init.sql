-- ============================================================================
-- Kora — Initial Database Schema, RLS Policies, Views, Indexes, and Storage
-- Safe to run once on an empty Supabase project.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enums
-- ----------------------------------------------------------------------------
create type public.user_role as enum ('student', 'teacher', 'moderator');

create type public.video_status as enum (
  'pending',
  'in_review',
  'approved',
  'rejected'
);

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- Profiles extend auth.users with display_name, role, and preferred UI language.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role public.user_role not null default 'student',
  preferred_language text not null default 'en',
  created_at timestamptz not null default now()
);

-- Lecture videos submitted by teachers and reviewed by moderators.
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text not null default '',
  language text not null,
  topic text not null,
  license text not null default 'CC BY',
  status public.video_status not null default 'pending',
  rejection_reason text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  thumbnail_path text,
  created_at timestamptz not null default now()
);

-- Encoded/uploaded file variants for each video.
create table public.video_files (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos (id) on delete cascade,
  quality text not null check (quality in ('240p', '360p', '720p', 'original')),
  storage_path text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  unique (video_id, quality)
);

-- Audit trail of moderator review decisions and checklists.
create table public.moderation_reviews (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos (id) on delete cascade,
  moderator_id uuid not null references public.profiles (id) on delete cascade,
  checklist jsonb not null default '{}'::jsonb,
  decision public.video_status not null check (decision in ('approved', 'rejected')),
  reason text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------

-- Supports filtering public/moderation queries by status, language, and topic.
create index idx_videos_status_language_topic
  on public.videos (status, language, topic);

-- Supports full-text search on video titles across multiple languages.
create index idx_videos_title_search
  on public.videos using gin (to_tsvector('simple', coalesce(title, '')));

-- Supporting indexes for foreign keys and RLS checks.
create index idx_videos_teacher_id
  on public.videos (teacher_id);

create index idx_video_files_video_id
  on public.video_files (video_id);

create index idx_video_files_storage_path
  on public.video_files (storage_path);

create index idx_moderation_reviews_video_id
  on public.moderation_reviews (video_id);

-- ----------------------------------------------------------------------------
-- 4. Trigger: Auto-create Profile on auth.users Insert
-- ----------------------------------------------------------------------------

-- Creates a public.profiles row whenever a new user signs up.
-- SECURITY: role may only become 'teacher' if raw_user_meta_data->>'role' = 'teacher';
-- any other value (including 'moderator' or null) defaults to 'student'.
-- Defensive exception handling guarantees signup never fails due to this trigger.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
  v_preferred_language text;
  v_requested_role text;
  v_role public.user_role := 'student';
begin
  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if v_display_name is null then
    v_display_name := nullif(trim(split_part(coalesce(new.email, ''), '@', 1)), '');
  end if;
  if v_display_name is null then
    v_display_name := 'User';
  end if;

  v_preferred_language := nullif(trim(coalesce(new.raw_user_meta_data ->> 'preferred_language', '')), '');
  if v_preferred_language is null then
    v_preferred_language := 'en';
  end if;

  v_requested_role := lower(trim(coalesce(new.raw_user_meta_data ->> 'role', '')));
  if v_requested_role = 'teacher' then
    v_role := 'teacher';
  else
    v_role := 'student';
  end if;

  insert into public.profiles (id, display_name, role, preferred_language)
  values (new.id, v_display_name, v_role, v_preferred_language)
  on conflict (id) do nothing;

  return new;
exception
  when others then
    -- Fallback insert with minimal defaults so signup is never blocked.
    begin
      insert into public.profiles (id, display_name, role, preferred_language)
      values (new.id, 'User', 'student', 'en')
      on conflict (id) do nothing;
    exception
      when others then
        null;
    end;
    return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5. Security-Definer RLS Helper Functions
-- ----------------------------------------------------------------------------

-- Returns true if the current authenticated user has the 'moderator' role.
-- Uses SECURITY DEFINER to avoid recursive RLS evaluation on public.profiles.
create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'moderator'
  );
$$;

revoke all on function public.is_moderator() from public;
grant execute on function public.is_moderator() to authenticated, anon;

-- Returns true if the current authenticated user has the 'teacher' role.
create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'teacher'
  );
$$;

revoke all on function public.is_teacher() from public;
grant execute on function public.is_teacher() to authenticated;

-- Returns the current authenticated user's persisted role without triggering
-- recursive RLS checks inside profiles UPDATE policies.
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid();
$$;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;

-- Returns true if a storage object path belongs to an approved video.
-- Allows anonymous/student signed URL generation on the private 'videos' bucket
-- without granting direct SELECT access on base tables.
create or replace function public.is_approved_video_storage_path(object_path text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.video_files vf
    join public.videos v on v.id = vf.video_id
    where vf.storage_path = object_path
      and v.status = 'approved'
  );
$$;

revoke all on function public.is_approved_video_storage_path(text) from public;
grant execute on function public.is_approved_video_storage_path(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. Public View: public_videos
-- ----------------------------------------------------------------------------

-- Public Open Library catalog view.
-- Exposes only approved videos with teacher display_name and aggregated qualities.
-- Intentionally omits teacher_id and runs with view-owner privileges so anon and
-- authenticated users can read approved catalog entries while base tables stay
-- protected by RLS.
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
        'size_bytes', vf.size_bytes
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

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.video_files enable row level security;
alter table public.moderation_reviews enable row level security;

-- ---- profiles policies ----

-- Users can read their own profile row.
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- Moderators can read all profiles (e.g., to inspect teacher info during review).
create policy "profiles_select_moderator"
  on public.profiles
  for select
  to authenticated
  using (public.is_moderator());

-- Users can update their own profile (e.g., display_name, preferred_language),
-- but the WITH CHECK clause ensures they can never change their own role.
create policy "profiles_update_own_no_role_change"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = public.current_user_role()
  );

-- ---- videos policies ----

-- Teachers can read their own submitted videos (all statuses).
create policy "videos_select_own_teacher"
  on public.videos
  for select
  to authenticated
  using (auth.uid() = teacher_id);

-- Moderators can read all videos across all statuses.
create policy "videos_select_moderator"
  on public.videos
  for select
  to authenticated
  using (public.is_moderator());

-- Teachers can insert new videos only as themselves and strictly with status = 'pending'
-- and empty review fields.
create policy "videos_insert_teacher_pending"
  on public.videos
  for insert
  to authenticated
  with check (
    auth.uid() = teacher_id
    and public.is_teacher()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and rejection_reason is null
  );

-- Moderators can update video moderation status and review fields.
create policy "videos_update_moderator"
  on public.videos
  for update
  to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

-- ---- video_files policies ----

-- Teachers can read file records belonging to their own videos.
create policy "video_files_select_own_teacher"
  on public.video_files
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.videos v
      where v.id = video_id
        and v.teacher_id = auth.uid()
    )
  );

-- Moderators can read all video file records for review playback.
create policy "video_files_select_moderator"
  on public.video_files
  for select
  to authenticated
  using (public.is_moderator());

-- Teachers can attach file records only to their own videos.
create policy "video_files_insert_own_teacher"
  on public.video_files
  for insert
  to authenticated
  with check (
    public.is_teacher()
    and exists (
      select 1
      from public.videos v
      where v.id = video_id
        and v.teacher_id = auth.uid()
    )
  );

-- ---- moderation_reviews policies ----

-- Moderators can read all moderation audit entries.
create policy "moderation_reviews_select_moderator"
  on public.moderation_reviews
  for select
  to authenticated
  using (public.is_moderator());

-- Moderators can insert audit entries attributed to themselves.
create policy "moderation_reviews_insert_moderator"
  on public.moderation_reviews
  for insert
  to authenticated
  with check (
    public.is_moderator()
    and moderator_id = auth.uid()
  );

-- ----------------------------------------------------------------------------
-- 8. Storage Buckets and Policies
-- ----------------------------------------------------------------------------

-- Private bucket for lecture videos (50 MB per-file limit, video/* MIME types).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'videos',
  'videos',
  false,
  52428800,
  array['video/*']
)
on conflict (id) do nothing;

-- Public bucket for lesson thumbnails (5 MB per-file limit, image/* MIME types).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'thumbnails',
  'thumbnails',
  true,
  5242880,
  array['image/*']
)
on conflict (id) do nothing;

-- Teachers may upload videos only inside their own top-level folder '{auth.uid()}/...'.
create policy "storage_videos_insert_teacher_own_folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'videos'
    and public.is_teacher()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Video files can be selected (for playback or signed URLs) by:
-- 1) the uploading teacher (owner of '{auth.uid()}/...'),
-- 2) any moderator, or
-- 3) anyone (including anonymous students) if the object belongs to an approved video.
create policy "storage_videos_select_owner_moderator_or_approved"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'videos'
    and (
      (auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text)
      or public.is_moderator()
      or public.is_approved_video_storage_path(name)
    )
  );

-- Thumbnails are publicly readable for Open Library cards.
create policy "storage_thumbnails_select_public"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'thumbnails');

-- Teachers may upload thumbnails only under their own folder '{auth.uid()}/...'.
create policy "storage_thumbnails_insert_teacher_own_folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'thumbnails'
    and public.is_teacher()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
