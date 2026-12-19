# Kora — Supabase Setup Guide

## 1. Environment Variables

Copy `.env.example` to `.env.local` in the repository root and fill in your Supabase project credentials (found under **Project Settings → API**):

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

Never commit `.env.local` (it is already listed in `.gitignore`).

## 2. Run the SQL Migrations (in Order)

1. Open your Supabase dashboard and go to **SQL Editor**.
2. Click **New query** and run the migration files **in order**:
   - [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) — enums, tables (`profiles`, `videos`, `video_files`, `moderation_reviews`), `handle_new_user` signup trigger, `public_videos` view, RLS policies, indexes, and storage buckets.
   - [`supabase/migrations/0002_fixes.sql`](../supabase/migrations/0002_fixes.sql) — tightened `video_files` insert policy, delete/storage policies for teachers and moderators, and `storage_path` in `public_videos.qualities`.
   - [`supabase/migrations/0003_grants.sql`](../supabase/migrations/0003_grants.sql) — explicit schema and table `GRANT`s for `anon` and `authenticated` API roles (required on new Supabase projects to avoid `42501 permission denied for table` errors).

## 3. Storage Limits (Supabase Free Tier)

- Supabase's free tier enforces a **50 MB maximum upload size per file**.
- The `videos` private bucket is configured with `file_size_limit = 52428800` (50 MB) and `allowed_mime_types = ['video/*']`.
- The `thumbnails` public bucket is configured with `file_size_limit = 5242880` (5 MB) and `allowed_mime_types = ['image/*']`.

## 4. Disable Email Confirmation (Recommended for Local/Hackathon Testing)

To let students and teachers sign in immediately after registering without checking email:

1. In Supabase Dashboard, go to **Authentication → Providers → Email**.
2. Toggle **Confirm email** to **OFF**.
3. Click **Save**.

## 5. Create & Promote a Demo Moderator

The `moderator` role can **never** be self-assigned during signup (`handle_new_user` forces anything other than `teacher` to `student`). To create a demo moderator:

1. Register a normal account through Kora's `/login` page (or **Authentication → Users → Add user** in Supabase Dashboard).
2. Copy that user's **User UID** from **Authentication → Users**.
3. Run the following query in the **SQL Editor**:

```sql
update public.profiles
set role = 'moderator'
where id = '<paste-user-uuid-here>';
```

4. Sign out and sign back in (or refresh the page) in Kora to see the **Moderator** role badge and **Moderate** navigation link.

## 6. Deploy (Vercel)

1. Import this repository in **Vercel** (**Add New → Project**).
2. Confirm build settings:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add the required Environment Variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy. `vercel.json` is already configured with an SPA rewrite (`/(.*) -> /index.html`) so direct navigation and offline reloads on nested routes (`/library`, `/watch/:id`, `/downloads`) work cleanly over HTTPS.
