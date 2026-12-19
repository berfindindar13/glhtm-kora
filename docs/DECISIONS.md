# Kora — Architectural & Product Decisions

## ADR-001: Project Name — `Kora`
- **Decision:** Name the product **Kora**.
- **Rationale:** Short (4 letters, 2 syllables), culturally and linguistically neutral, and easy to spell and pronounce across Kurdish Kurmanji (`Kora`), Turkish (`Kora`), Arabic (`كورا`), English (`Kora`), and Russian (`Кора`). Avoids tying an inclusive, multilingual platform to a single language.

## ADR-002: Web PWA over Native Apps
- **Decision:** Build as a mobile-first Progressive Web App using Vite + React + TypeScript + Tailwind CSS v4 + React Router v7 + `vite-plugin-pwa` (Workbox).
- **Rationale:** Students on low-end Android phones with limited storage or restricted app-store access can open and install Kora directly from a browser link. System fonts and minimal dependencies keep initial transfer size low.

## ADR-003: Offline Video Storage via IndexedDB (Dexie) Blobs
- **Decision:** Store downloaded lecture videos as `Blob` objects in IndexedDB using **Dexie**, and play them via `URL.createObjectURL()`. Do **not** store videos in the Service Worker Cache Storage.
- **Rationale:** HTML5 `<video>` seeking relies on HTTP `Range` (`206 Partial Content`) requests, which frequently fail or stall against Cache Storage in mobile browsers. Storing full quality-selected video `Blob`s in IndexedDB avoids Range request issues, enables reliable seeking offline, and gives accurate per-video size reporting and deletion.

## ADR-004: Strict Service Worker Caching Boundaries
- **Decision:** Workbox precaches the app shell and locale JSONs, and applies `NetworkFirst` (`GET` only, `cacheableResponse` statuses `[0, 200]`) strictly to public Open Library metadata queries on `*.supabase.co` (`/rest/v1/public_videos`, `/rest/v1/topics`, `/rest/v1/languages`, or `/rest/v1/videos?status=eq.approved` without user-scoped query parameters).
- **Rationale:** Guarantees the app opens and shows the public catalog when offline, while ensuring `/storage/v1/*`, video/audio MIME types, `/auth/v1/*`, and private/authenticated responses (such as a teacher's `pending` uploads or moderation queues) are never leaked into shared cache.

## ADR-005: Backend via Supabase with Strict Environment Separation
- **Decision:** Use `@supabase/supabase-js` with credentials read exclusively from `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Provide `.env.example` and git-ignore `.env.local`.
- **Rationale:** Fast hackathon iteration for Auth, Postgres (metadata & moderation status), and Storage without exposing keys in git history. Anonymous students can watch approved videos without signing in.

## ADR-006: Zero-Boilerplate i18n & Logical RTL Styling
- **Decision:** Auto-discover `src/locales/*.json` via `import.meta.glob`, store `_meta` (`code`, `nativeName`, `dir`) inside each locale file, automatically toggle `<html dir="rtl">` for `ar`, and enforce Tailwind logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`).
- **Rationale:** Adding a new language requires only adding one JSON file under `src/locales/`. Logical CSS properties eliminate duplicate RTL stylesheets and prevent layout bugs.

## ADR-007: Moderation Gate & Default CC BY Licensing
- **Decision:** Enforce `pending -> in_review -> approved | rejected (with reason)` with a mandatory accuracy/copyright/suitability checklist, default license `CC BY`, and public visibility restricted to `approved` videos only.
- **Rationale:** Protects students from inaccurate, unsafe, or infringing material while ensuring open educational reuse under Creative Commons.

## ADR-008: Strict Hackathon Scope Discipline
- **Decision:** Defer live classes, payments, native apps, and auto-subtitles (stretch goal only).
- **Rationale:** Maximizes the chance of shipping a complete, demonstrable offline-first + multilingual + moderated MVP before the 12:00 deadline.

## ADR-009: Exposing `storage_path` in `public_videos.qualities`
- **Decision:** Include `storage_path` inside each item of `public_videos.qualities` so anonymous and signed-in students can request 1-hour signed playback URLs (and offline downloads) directly from the `'videos'` bucket without granting `SELECT` on `public.video_files`.
- **Trade-off:** `storage_path` in `public_videos.qualities` contains the teacher's uid folder prefix; accepted for the hackathon.

## ADR-010: Explicit Table Grants for Supabase API Roles (`0003_grants.sql`)
- **Decision:** Explicitly grant schema `USAGE` and minimal table/column privileges (`GRANT SELECT/INSERT/UPDATE/DELETE`) to `anon` and `authenticated` in `supabase/migrations/0003_grants.sql`, keeping `profiles` updates restricted to `(display_name, preferred_language)` so `role` is never column-updatable.
- **Rationale:** New Supabase projects do not auto-grant table privileges to API roles, causing queries to fail with PostgreSQL `42501` (`permission denied for table`) even when RLS policies are defined. Explicit minimal grants preserve least privilege while letting RLS govern row access.

## ADR-011: Local-Only Playback Progress Storage
- **Decision:** Store student playback progress (`video id -> position_seconds, updated_at`) locally only inside IndexedDB (`kora-offline.progress`) with no Supabase server sync.
- **Rationale:** Protects the hackathon deadline while still delivering instant offline/online lesson resume on low-end Android devices without requiring student accounts or extra database tables/sync conflict handling.
