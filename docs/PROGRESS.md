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
