# Kora — Progress Log

## 2026-12-19 — Foundation Setup
- **Done:**
  - Scaffolded Vite + React + TypeScript + Tailwind CSS v4 + React Router v7 + i18next/react-i18next + `@supabase/supabase-js` + `dexie` + `vite-plugin-pwa` (Workbox).
  - Configured Workbox precaching for app shell and scoped `NetworkFirst` runtime caching strictly to public Open Library metadata on `*.supabase.co` (excluding `/storage/v1/*`, `/auth/v1/*`, media types, and user-scoped/non-approved queries).
  - Created auto-discovered 5-language i18n (`ku`, `tr`, `ar` with automatic `dir="rtl"`, `en`, `ru`), visible first-screen language picker, RTL-safe logical Tailwind utilities, and 7 placeholder routes (`/`, `/library`, `/watch/:id`, `/login`, `/upload`, `/moderate`, `/downloads`).
  - Added `.env.example`, `.gitignore` (ignoring `.env.local`), empty feature directories (`src/features/{auth,library,upload,moderation,offline}`), `docs/SPEC.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `.agents/rules/project.md`, and `.agents/workflows/verify.md`.
- **Remains:**
  - Fill `.env.local` with live Supabase credentials and create Postgres schema + Storage bucket + RLS policies.
  - Implement feature modules: `auth`, `library`, `upload`, `moderation`, and `offline` (Dexie video Blobs + offline progress queue).
- **Known issues:**
  - None in the foundation scaffold; Supabase client initializes as `null` (`isSupabaseConfigured === false`) until `.env.local` is created locally.


## 2026-12-19 — Supabase Schema, Role-Based Auth & Open Library
- **Done:**
  - Created `supabase/migrations/0001_init.sql` (enums, `profiles`, `videos`, `video_files`, `moderation_reviews`, defensive `handle_new_user()` trigger preventing `moderator` self-assignment, `STABLE SECURITY DEFINER` RLS helper functions, `public_videos` view omitting `teacher_id`, table RLS policies, `videos` 50 MB private + `thumbnails` public buckets and Storage policies, and composite + title GIN indexes).
  - Created `docs/SETUP.md` (SQL migration steps, 50 MB free-tier storage limit, disabling email confirmation, demo moderator creation/promotion, `.env.local` setup) and `src/lib/database.types.ts`.
  - Implemented `AuthProvider`, `useAuth`, `LoginPage` (sign in & register with student/teacher role choice and graceful unconfigured-Supabase notice), and `RequireRole` guards for `/upload` (`teacher`), `/moderate` (`moderator`), and `/downloads` (any signed-in user).
  - Updated `App.tsx` header to keep the language picker visible, display signed-in user name + role badge + sign-out button, and adapt navigation links by role.
  - Implemented `/library` (`LibraryPage`, `VideoCard`, `src/lib/constants.ts`) reading from `public_videos` with title search, language/topic filters, smallest quality size display, loading/empty/error states, 360px mobile layout, and RTL logical utilities.
  - Added full auth, role, library, and topic translations across all five locales (`ku`, `tr`, `ar`, `en`, `ru`).
- **Remains:**
  - **TODO (next task — SQL):** Write `supabase/migrations/0002_fixes.sql` that:
    - (a) restricts `video_files` insert so `storage_path` must start with `auth.uid()::text || '/'` and the parent video must be `'pending'`;
    - (b) lets teachers delete their own videos when `status` is `'pending'` or `'rejected'`;
    - (c) lets teachers update/delete objects in their own folder of the `'videos'` and `'thumbnails'` buckets.
  - Implement teacher video upload (`/upload`), moderator review queue (`/moderate`), video watch page (`/watch/:id`), and Dexie offline downloads + sync queue (`/downloads`).
- **Known issues:**
  - `src/lib/supabase.ts` uses an untyped `createClient()` with explicit `.returns<...>()` / `.maybeSingle<...>()` row types from `src/lib/database.types.ts` to avoid `@supabase/supabase-js` v2 `never` inference on views.
- **Translations to review:**
  - `ku`: `"auth.notConfiguredTitle"` (`"Rajêr nehatiye sazkirin"` — "rajêr" for backend/server), `"library.clearFilters"` (`"Parzûnan paqij bike"`), `"topics.digital_skills"` (`"Jêhatiyên Dîjîtal"`), `"topics.life_skills"` (`"Jêhatiyên Jiyanê"`).
  - `ar`: `"auth.roleLabel"` (`"انضم بصفتي"` — phrasing for "I am joining as"), `"roles.moderator"` (`"مراجع"` vs `"مشرف"`).
  - `ru`: `"roles.student"` (`"Ученик"` vs `"Студент"` depending on target age group).
