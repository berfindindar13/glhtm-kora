-- ============================================================================
-- Kora — Migration 0003: Explicit Schema & Table Grants for API Roles
--
-- Why this is needed:
-- New Supabase projects do not auto-grant table privileges on newly created
-- tables to the `anon` and `authenticated` API roles. Without explicit GRANT
-- statements, PostgREST queries fail with PostgreSQL error 42501
-- ("permission denied for table ...") even when RLS policies exist.
-- Row-level access remains strictly enforced by RLS policies from 0001/0002.
-- ============================================================================

grant usage on schema public to anon, authenticated;

-- profiles: read own row; update only harmless columns (role is never updatable)
grant select on public.profiles to authenticated;
grant update (display_name, preferred_language) on public.profiles to authenticated;

-- videos: teachers insert/read/delete own, moderators read/update/delete (RLS decides rows)
grant select, insert, update, delete on public.videos to authenticated;

-- video_files: teachers insert/read own, moderators read (RLS decides rows)
grant select, insert on public.video_files to authenticated;

-- moderation_reviews: moderators only (RLS decides rows)
grant select, insert on public.moderation_reviews to authenticated;
