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


## 2026-12-19 — Full Online Video Lifecycle (Upload, Moderation, Watch)
- **Done:**
  - Created and applied `supabase/migrations/0002_fixes.sql`: tightened `video_files` insert policy (`storage_path` prefix + parent video `pending`), allowed teachers to delete own `pending`/`rejected` videos and update/delete objects in own folders of `'videos'` and `'thumbnails'`, allowed moderators to delete any video and read all `moderation_reviews`, and added `storage_path` to `public_videos.qualities` (recorded as ADR-009 in `docs/DECISIONS.md`).
  - Implemented teacher workflow (`src/features/upload/`): `/upload` form with `VIDEO_LANGUAGES`, `TOPICS`, license (`CC BY` default, `CC BY-SA`, `CC0`), main video + optional lower-quality (`240p`/`360p`) video + optional thumbnail, client-side validation (`video/*`, 50 MB max per file), zero-dependency canvas auto-thumbnail generator (`thumbnailGenerator.ts`), XHR upload progress bar, best-effort rollback on failure, and `/my-videos` dashboard with status badges, rejection reasons, and delete for `pending`/`rejected`.
  - Implemented moderator workflow (`src/features/moderation/`): `/moderate` and `/moderate/:id` oldest-first pending/in-review queue + recently reviewed tab, 1-hour signed-URL playback, guarded `pending -> in_review` transition (`.eq('status', 'pending')`), 3-item checklist (accuracy, copyright, suitability), guarded approve/reject decision (`.in('status', ['pending', 'in_review'])` with already-decided conflict handling), surfaced audit-log warning if `moderation_reviews` insert fails, and instant local queue updates without full page reload.
  - Implemented student watch flow (`src/features/library/`): extracted reusable `libraryService.ts`, built `/watch/:id` with `public_videos` fetch, quality picker with sizes, 1-hour signed playback URL, metadata display, disabled "Download for offline" placeholder ("coming next"), error/not-found/unconfigured states, and `VideoCard` broken-image fallback.
  - Added full translations across all five locales (`ku`, `tr`, `ar`, `en`, `ru`) with RTL-safe Tailwind logical utilities and 360px mobile layout.
- **Remains:**
  - Implement offline video download (`src/features/offline/`): Dexie IndexedDB Blob storage, download progress/delete UI on `/watch/:id` and `/downloads`, storage meter, and offline action sync queue.
- **Known issues:**
  - Video thumbnail auto-generation depends on browser codec support for the selected video file; if a browser cannot decode a frame within 6 seconds, upload continues gracefully without a thumbnail.
- **Translations to review:**
  - `ku`: `"upload.stages.preparing"` / `"upload.thumbnailLabel"` (`"wêneyê bergê"` for thumbnail image), `"moderation.auditWarning"` (`"qeyda çavdêriyê"` for moderation audit log).
  - `ar`: `"moderation.reviewedTab"` (`"المراجعة مؤخرًا"` vs `"تمت مراجعتها مؤخرًا"`).
  - `ru`: `"moderation.checkSuitability"` (`"Уместность"` vs `"Безопасность и соответствие"`).


## 2026-12-19 — Auth Redirect, Profile Fallback & Dev SW Fix
- **Done:**
  - Updated `AuthProvider` (`src/features/auth/AuthProvider.tsx`) to wrap session/profile loading in `try/finally`, log profile fetch errors, expose `profileError`, return resolved `role` from `signIn`/`signUp`, and attempt a safe `'student'` client-side fallback insert if a signed-in user's `profiles` row is missing.
  - Updated `LoginPage` (`src/features/auth/LoginPage.tsx`) to redirect by role after sign-in/sign-up (`teacher -> /my-videos`, `moderator -> /moderate`, `student -> /library`, or `redirectState.from` when provided by `RequireRole`).
  - Updated `App.tsx` header to display the user's display name/email, role badge (or error badge), sign-out button whenever a `session` exists, and a visible translated `profileLoadError` alert when profile loading fails.
  - Set `devOptions: { enabled: false }` in `vite.config.ts` and added `unknownUser`, `profileMissingBadge`, `profileLoadError` keys to all 5 locale files.
- **Remains:**
  - Offline downloads & sync queue (`src/features/offline/`).
- **Known issues:**
  - Client-side fallback insert into `public.profiles` requires an `INSERT` RLS policy if `handle_new_user()` trigger did not run; otherwise the RLS error is logged and surfaced via `profileLoadError`.


## 2026-12-19 — Auth Profile Handling, RequireRole & Role Nav Fix
- **Done:**
  - Removed the client-side `profiles` insert fallback from `AuthProvider` (`src/features/auth/AuthProvider.tsx`), switched profile lookup strictly to `.maybeSingle()`, logged full Supabase errors (`code`, `message`, `details`, `hint`), included error codes in `profileError`, and added `profileMissing` (`auth.profileNotReady`) when no profile row exists.
  - Fixed `AuthProvider` to set `loading = true` during `loadSessionAndProfile` and defer `onAuthStateChange` queries outside the auth lock callback so `RequireRole` waits for profile resolution before evaluating access.
  - Restricted `/downloads` and its nav link strictly to `student`, kept `Upload` and `My videos` for `teacher`, `Moderate` for `moderator`, and removed the blue `signInRequiredNotice` banner from `LoginPage`.
- **Remains:**
  - Offline downloads & sync queue (`src/features/offline/`).
- **Known issues:**
  - Users created before `0001_init.sql` (without a `public.profiles` row) see `auth.profileNotReady` until their profile row is created in Supabase.


## 2026-12-19 — Explicit API Role Grants Migration (`0003_grants.sql`)
- **Done:**
  - Added `supabase/migrations/0003_grants.sql` with explicit schema and table grants for `anon` and `authenticated` roles (fixing PostgreSQL `42501 permission denied for table` on new Supabase projects).
  - Updated `docs/SETUP.md` (run `0001`, `0002`, `0003` in order) and recorded ADR-010 in `docs/DECISIONS.md`.
- **Remains:**
  - Offline downloads & sync queue (`src/features/offline/`).
- **Known issues:**
  - None.


## 2026-12-19 — Offline Video Layer, Downloads Page & Full Offline Resilience
- **Done:**
  - Added `.agents/skills/offline-video/SKILL.md` documenting Kora's IndexedDB schema, Blob rules, offline architecture, and build+preview test method.
  - Built Dexie `"kora-offline"` storage (`src/features/offline/offlineDb.ts`, `offlineStorage.ts`) with separate `downloads` (metadata + thumbnail `Blob`) and `blobs` (video `Blob`) stores, `libraryCache`, and local-only `progress`, plus `navigator.storage.persist()` on first download and `navigator.storage.estimate()` 1.2x headroom check.
  - Built module-level streaming download store (`src/features/offline/downloadService.ts`) with `AbortController` cancel, `ReadableStream` chunk assembly + `response.blob()` fallback, valid video MIME derivation from `storage_path` when `Content-Type` is missing/`application/octet-stream`, thumbnail Blob download, atomic Dexie commit, and persistent progress/cancel across navigation.
  - Upgraded `/watch/:id` (`WatchPage.tsx`) to check IndexedDB first and play local Blobs via `URL.createObjectURL` (revoked on unmount) with zero Supabase calls when downloaded, showing an "Offline copy" badge, quality download controls, progress bar with cancel, local playback `<video>` error recovery ("Delete and download again"), and local playback progress resume/save.
  - Implemented public `/downloads` (`DownloadsPage.tsx`, `BlobThumbnail.tsx`) visible in nav for signed-out users and students (hidden for teachers/moderators), with storage usage bar, play links, one-tap delete, and delete-all confirmation.
  - Added `useOnlineStatus` (`navigator.onLine` + events + "effectively offline" tracking when fetches fail with network errors), global `OfflineBanner`, `LibraryPage` `libraryCache` fallback with "Last updated" timestamp, `VideoCard` "Downloaded" badges & stored thumbnail Blobs/neutral placeholders, offline-safe `AuthProvider` (`localStorage` profile cache, paused auto-refresh offline, surviving session on network failure), and translated "needs internet" states on login, upload, my-videos, and moderation pages.
  - Verified `vite.config.ts` / `dist/sw.js` precaches the app shell with `/index.html` navigation fallback and excludes `/storage/v1/*` and video routes.
  - Added all new strings across all 5 locales (`en`, `tr`, `ku`, `ar`, `ru`), added `vercel.json` SPA rewrite, added Deploy instructions to `docs/SETUP.md`, recorded ADR-011 (local-only playback progress) in `docs/DECISIONS.md`, and passed `/verify` (`typecheck`, `lint`, `build`).
- **Remains:**
  - Manual end-to-end verification in production preview (`npm run build` + `npm run preview`) and on a real Android phone over HTTPS in airplane mode.
  - Optional stretch goals (e.g., auto-subtitles) only if time remains before the hackathon deadline.
- **Known issues:**
  - Browser `navigator.storage.estimate()` is unsupported or approximate on some browsers/iOS WebViews; `QuotaExceededError` is still caught during Dexie writes as a fallback.
  - Playback progress is local-only (no cross-device server sync, per ADR-011).
- **Translations to review:**
  - `ku`: `"downloads.storageTitle"` (`"Cihê hilanînê yê cîhazê"`), `"downloads.deviceUsed"` (`"Cihê gerokê yê bikarhatî"` — "gerok" for browser), `"watch.offlineCopyBadge"` (`"Kopiya bêînternet"`).
  - `ar`: `"downloads.deviceUsed"` (`"مساحة المتصفح المستخدمة"`), `"watch.resumedFrom"` (`"تم الاستئناف من {{time}}"`).
  - `ru`: `"watch.resumedFrom"` (`"Продолжено с {{time}}"` vs `"Воспроизведение продолжено с {{time}}"`).


## 2026-12-19 — Hackathon Demo Polish (Home, PWA Install, Icons, i18n, A11y, Errors, Demo Script)
- **Done:**
  - Built landing page (`src/components/HomePage.tsx`) answering "Who is left out?" with hero, 4 served-group cards, 3 primary actions ("Browse library", "My downloads", and "Teach with Kora" for signed-out users pre-selecting teacher signup), and a 3-step "How it works" strip across all 5 locales, RTL-safe and readable at 360px.
  - Added PWA install & offline-ready module (`src/features/offline/pwaInstall.ts`, wired in `src/main.tsx`, `src/App.tsx`, and `HomePage.tsx`): captures `beforeinstallprompt`, shows translated "Install app" in header and Home, shows iOS Safari "Share -> Add to Home Screen" hint on iOS, hides when `display-mode: standalone`, and displays "Ready for offline use" once the service worker is active/cached.
  - Generated crisp anti-aliased vector-based "K" PNG icons (`public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `public/apple-touch-icon.png`), updated `vite.config.ts` manifest (`any` + dedicated `maskable` icon), and added Open Graph / Twitter meta tags with absolute `https://kora-iota-one.vercel.app/icon-512.png` URLs in `index.html`.
  - Upgraded first-visit language resolution in `src/i18n.ts` to scan `navigator.languages` (mapping `ckb` and `kmr` to `ku`, falling back to `en`) without ever overriding a saved `kora:lang` choice.
  - Applied accessibility & low-end phone polish: global `:focus-visible` outline and `prefers-reduced-motion` in `src/index.css`, `<noscript>` fallback in `index.html`, 44px (`min-h-11`) minimum touch targets across interactive controls, AA text/badge contrast improvements, translated nav `aria-label`, `lang` attributes on locale options, and stabilized header heights to prevent layout shift.
  - Replaced all user-facing raw English/Supabase error strings with translated messages via `src/lib/errorMessages.ts` and clear next-step actions (retry, go to downloads, sign out, back to library/queue) while keeping full `console.error` logging and leaving download, offline storage, library cache, and auth/session logic unchanged.
  - Created `docs/DEMO.md` with a 4-minute Turkish hackathon demo script, pre-demo checklist, and honest jury Q&A using placeholder accounts only.
- **Remains:**
  - Final phone re-test on deployed HTTPS build (install flow, icons, offline airplane-mode playback, RTL switch, and translated error states).
- **Known issues:**
  - None blocking the hackathon demo.
- **Translations to review:**
  - `ku`: `"pwa.iosHint"` (`"li Parve bike bitikîne, paşê li Ekrana Sereke Zêde Bike hilbijêre"`), `"home.actions.teachWithKora"` (`"Bi Kora re hîn bike"`).
  - `ar`: `"home.whoIsLeftOutTitle"` (`"من يُستبعد من التعليم — ولمن صُممت كورا؟"`).


## 2026-12-20 — Visual Redesign Round A (`design-v3`)
- **Done:**
  - Created `.agents/skills/kora-design/SKILL.md` (< 70 lines) recording Kora's dark-first design system, tokens, typography scale, RTL logical utility rules, and zero-dependency / no-backdrop-blur low-end Android constraints.
  - Implemented dark-default (`#0f0f10` bg, `#18181b` surface, `#222226` raised, `#f5c400` accent, `#111111` on-accent) and warm off-white `[data-theme="light"]` tokens (`--accent-ink: #7d5900` for AA light-mode contrast) in `src/index.css`, exposed `--header-h` for sticky offsets, and added a flash-free pre-paint theme script in `index.html` + `src/lib/theme.ts` (always dark on first visit unless user explicitly toggles light theme in `localStorage`; syncs `<meta name="theme-color">`).
  - Built reusable zero-dependency UI primitives and 28 inline SVG icons + `KoraLogoMark` under `src/components/ui/` (`Button`, `ButtonLink`, `Card`, `Badge`, `SectionLabel`, `Field`/`Input`/`Select`/`Textarea`, `Alert`, `Skeleton`, `EmptyState`, `ProgressBar`, `Icon`).
  - Redesigned `App.tsx`, `OfflineBanner.tsx`, and `RequireRole.tsx`: slim opaque sticky top bar (install button hidden below `md`, compact language picker, theme toggle, account popover), opaque role-aware mobile bottom navigation bar (`< 768px`) with safe-area padding, `1100px` max content width, and a temporary light surface wrapper around Round B routes (`/downloads`, `/upload`, `/my-videos`, `/moderate`) so they remain legible in dark mode without modifying their files.
  - Redesigned **Home** (`HomePage.tsx` + inline SVG `HeroIllustration.tsx`), **Library** (`LibraryPage.tsx`, `VideoCard.tsx`, `titleGradient.ts`, `BlobThumbnail.tsx` optional fallback), **Watch** (`WatchPage.tsx` with prominent download card, segmented quality picker, read-only cached "More lessons" strip, and full state/object-URL/playback-ref reset on lesson navigation), and **Login/Register** (`LoginPage.tsx` with segmented tabs, Student/Teacher icon cards, and inline field validation).
  - Updated all 5 locale files (`en`, `tr`, `ar`, `ku`, `ru`) with new Round A UI strings while preserving all existing keys.
  - Verified live screens in the browser at `360×800` and `1280×800` in `tr` (LTR) and `ar` (RTL), dark and light themes, with real Supabase videos (3 approved lessons, 0 horizontal overflow, clean "More lessons" navigation with 0 console errors), and fixed light-mode `--accent-ink` contrast, Watch download card hierarchy, and `<select>` duplicate arrow / alignment.
  - Gzip bundle impact: CSS `6.13 kB -> 8.54 kB` (+2.41 kB), main JS `244.72 kB -> 254.21 kB` (+9.49 kB); `npm run verify` (`typecheck`, `lint`, `build`) passed with 0 errors and 0 warnings.
- **Remains:**
  - Visual redesign Round B: `/downloads`, `/upload`, `/my-videos`, and `/moderate` (and removing the temporary `LegacyLightSurface` wrapper in `App.tsx` once each screen is updated).
  - Real Android phone check (theme persistence, RTL, 360px header/bottom bar, offline download + playback).
- **Known issues:**
  - Round B routes temporarily render inside a light surface card in dark mode until Round B redesigns them.
- **Translations to review:**
  - `ku`: `"theme.switchToLight"` / `"theme.switchToDark"` (`"Biguherîne tema ronî"` / `"tema tarî"`), `"home.whoKicker"` (`"Perwerdehiya gihîştbar"`), `"watch.moreLessonsKicker"` (`"Fêrbûnê bidomîne"`).
  - `ar`: `"library.resultsCount"` (`"{{count}} دروس"` — pluralization for 1/2/11+ lessons), `"home.heroKicker"` (`"تعليم مفتوح يعمل دون إنترنت"`).
  - `ru`: `"library.resultsCount"` (`"{{count}} уроков"` — Russian plural forms for 1/2-4/5+).


## 2026-12-20 — Visual Redesign Round B (Downloads, Upload, My Videos, Moderation & Shell Polish)
- **Done:**
  - Added 3 inline SVG icons (`film`, `image`, `refresh`) in `src/components/ui/Icon.tsx`, added `ref` prop support to `Textarea` in `src/components/ui/FormControls.tsx`, and added all Round B translation keys across all 5 locales (`en`, `tr`, `ar`, `ku`, `ru`) while keeping every existing key intact.
  - **Downloads (`/downloads`, `DownloadsPage.tsx`, `BlobThumbnail.tsx`):** Added `SectionLabel`, "Works without internet" badge, plain-language storage summary card (`"{{count}} lessons, {{size}}"`) with `ProgressBar` and RTL BiDi LTR-isolated byte strings, responsive `VideoCard`-styled grid with stored thumbnail / title-gradient fallback, quality + size badges, Play button, two-step Delete icon button, quiet danger "Delete all" with inline `Alert` confirmation, skeleton loading, and friendly `EmptyState`.
  - **Upload (`/upload`, `UploadPage.tsx`):** Redesigned into 3 numbered cards — 1) Video files (accessible tap/keyboard + drag-and-drop drop-zone with filename/size/validity check, optional low-bandwidth video with `240p`/`360p` segmented control, thumbnail picker with live preview and auto-generated explanation), 2) Lesson details (`Field`/`Input`/`Textarea`/`Select` with inline per-field translated validation messages), 3) Review & submit with `ProgressBar` stage label, mobile sticky submit bar with bottom clearance padding, and success state with "View my videos" + "Upload another" (full state reset and object-URL cleanup).
  - **My Videos (`/my-videos`, `MyVideosPage.tsx`):** Redesigned with `SectionLabel`, status filter chips with counts (`all`, `pending`, `in_review`, `approved`, `rejected`), compact cards with thumbnail/gradient fallback, semantic status `Badge` with icon (`pending = info`, `in_review = warning`, `approved = success`, `rejected = danger`), visible rejection-reason `Alert`, Watch link for approved items, two-step delete for `pending`/`rejected`, skeleton loading, and `EmptyState`.
  - **Moderation (`/moderate`, `/moderate/:id`, `ModeratePage.tsx`, `ReviewPanel.tsx`):** Redesigned oldest-first queue cards with teacher, language/topic badges, relative waiting time (`"waiting 3 h"`), status `Badge`, and segmented `"Pending queue"` / `"Recently reviewed"` tabs with counts. Redesigned `ReviewPanel` into a desktop two-column layout (player + segmented quality switcher + metadata left, checklist + decision panel right) stacked on mobile, with 3 large touch-friendly checkable rows, reject-triggered required reason `Textarea`, sticky mobile decision bar with bottom clearance, and read-only decision summary for already reviewed lessons.
  - **Shell polish & cleanup:** Removed `LegacyLightSurface` completely from `src/App.tsx`, added zero-dependency `src/lib/usePageTitle.ts` updating translated `document.title` per route, verified 0 `bg-white` / `*-slate-*` / `backdrop-blur` leftovers and 0 Linux/Vercel import case mismatches.
  - **Browser & bundle verification:** Verified `/downloads` and route `<title>` transitions live at `360×800` and `1280×800` in `tr` (LTR) and `ar` (RTL), dark and light themes (0 horizontal overflow, 0 console errors), and fixed Arabic RTL BiDi byte reordering in the storage card.
  - **Gzip bundle impact:** CSS `8.54 kB -> 7.87 kB` (`-0.67 kB`), main JS `254.21 kB -> 259.21 kB` (`+5.00 kB`). `npm run verify` (`typecheck`, `lint`, `build`) passed before every commit.
- **Remains (manual checklist for authenticated teacher & moderator screens):**
  - Sign in as a **Teacher** and verify `/upload` and `/my-videos` at `360px` and `1280px` in `tr` and `ar`, dark and light:
    - `/upload`: keyboard focus & tap on file pickers, `240p`/`360p` segmented control, thumbnail live preview + remove, inline per-field validation errors, mobile sticky submit bar does not cover Step 3 content, and "Upload another" resets all fields/files.
    - `/my-videos`: status filter chips with counts, semantic status badges, rejection-reason panel on rejected items, Watch link on approved items, and two-step delete on `pending`/`rejected`.
  - Sign in as a **Moderator** and verify `/moderate` and `/moderate/:id` at `360px` and `1280px` in `tr` and `ar`, dark and light:
    - `/moderate`: segmented Queue / Recently reviewed tabs with counts, oldest-first order, waiting time label, and status badges.
    - `/moderate/:id`: desktop two-column layout (player left, checklist right), quality switcher, 3 large touch-friendly checklist rows, Approve enabled only when all 3 are checked, Reject revealing required reason `Textarea`, mobile sticky decision bar clearance above bottom nav, and read-only summary on already reviewed items.
- **Known issues:**
  - None blocking.
- **Translations to review:**
  - `ku`: `"upload.kicker"` (`"Stûdyoya mamosteyan"`), `"moderation.waitingJustNow"` (`"kêmtir ji 1 deqê li bendê"` — "deq" vs "xulek" for minute), `"downloads.confirmDeleteButton"` (`"Piştrast bike"`).
  - `ar`: `"downloads.storageSummary"` (`"{{count}} دروس، {{size}}"` — pluralization for 0/1/2/11+ lessons), `"moderation.waitingMinutes"` / `"waitingHours"` / `"waitingDays"` (abbreviated `د` / `س` / `ي`).
  - `ru`: `"downloads.storageSummary"` (`"{{count}} уроков, {{size}}"` — Russian plural forms for 1/2-4/5+), `"moderation.waitingJustNow"` (`"ждёт < 1 мин"`).


## 2026-12-20 — Downloads Access Gating & Red/White Light-Default Theme
- **Done:**
  - **Part 1 (Downloads entry-point gating, zero offline/Dexie logic changes):**
    - Removed `/downloads` from desktop top nav, mobile bottom nav, Home hero card (for all users), and all signed-out/unresolved error, empty, and offline states (`App.tsx`, `HomePage.tsx`, `LoginPage.tsx`, `RequireRole.tsx`, `LibraryPage.tsx`, `WatchPage.tsx`), pointing signed-out users to `/library` or `/login` instead. Signed-in students keep a secondary "My downloads" shortcut in the lower Home CTA band.
    - Wrapped `/downloads` in `<RequireRole allowedRoles={['student']}>` (preserving offline access via `AuthProvider`'s cached profile & persisted session).
    - Updated `WatchPage.tsx`: guarded `handleStartDownload` and `handleDeleteAndRedownload` (`role !== 'student'`), replaced Download button for signed-out users with "Sign in to download" linking to `/login` with `state={{ from: '/watch/:id' }}`, showed a skeleton while a signed-in session's role is resolving (no flash), showed a short student-only note for teachers/moderators, and kept online watching and local-first playback untouched.
    - Updated `LoginPage.tsx` post-login redirect to accept `from` as either a string path or a React Router location object, falling back to the role's default home route if the target is disallowed for that role.
    - Gated `LibraryPage.tsx` (and `WatchPage.tsx` "More lessons") downloads map reads and "Downloaded" badges to signed-in students only.
    - Added new translation keys (`watch.signInToDownload`, `watch.studentOnlyDownloadNote`, `offline.libraryNoCacheSignedOutBody`) to all 5 locales (`en`, `tr`, `ar`, `ku`, `ru`) and updated `docs/DEMO.md` (student signs in online before downloading, stays signed in for airplane mode, and uninstall/reinstall PWA note after theme change).
  - **Part 2 (Red & White light-default theme):**
    - Switched default theme to **Light** (`:root` white `#ffffff` / soft `#f6f6f7`, flag red `#E30A17` with `#ffffff` text [4.86:1 AA], `#B8000F` `--accent-ink` [6.77:1 AA], `#18181b` ink, `#52525b` muted) and restyled optional **Dark** (`[data-theme="dark"]`, `#0f0f10` bg, `#18181b` surface, `#FF4D57` accent with `#111111` text [5.79:1 AA], `#FF6B73` `--accent-ink`), with no `prefers-color-scheme` sniffing, updated flash-free pre-paint script, `theme-color` metas (`#ffffff` / `#0f0f10`), `::selection` styling, and light `<noscript>` fallback.
    - Differentiated destructive actions from solid-red primary buttons: `Button` `variant="danger"` is now outlined (`bg-transparent border-danger-border text-danger-ink hover:bg-danger-bg`), distinct crimson danger tokens (`#881337` light / `#fda4af` dark), and `"rejected"` status always renders icon + text + crimson tint.
    - Updated Home hero card (top red accent band), `HeroIllustration`, red/neutral/charcoal `titleGradient.ts` palettes, and removed every hardcoded `#f5c400` / yellow reference across `src/`.
    - Regenerated SVG/PNG app icons (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`) for the red/white theme, updated `vite.config.ts` manifest (`theme_color: '#E30A17'`, `background_color: '#ffffff'`), updated all production social image URLs to `https://kora-iota-one.vercel.app/icon-512.png`, and updated `.agents/skills/kora-design/SKILL.md` (< 70 lines).
  - **Verification & Audits:**
    - `npm run verify` (`typecheck`, `lint`, `build`) passed before every commit.
    - Audits: `0` import case mismatches, `0` legacy classes (`bg-white`, `text-slate-*`, `bg-slate-*`, `backdrop-blur`), `0` hardcoded yellow hex values in `src/`, `0` old Vercel domain URLs.
    - Browser verification on `http://127.0.0.1:4173/`: verified `1280×800` & `360×800`, `tr` (LTR) & `ar` (RTL), Light (default) & Dark on Home, Library, Login, and direct `/downloads -> /login` redirect with `0` console errors and `0` horizontal overflow.
    - **Gzip bundle impact:** CSS `7.88 kB -> 7.98 kB` (`+0.10 kB`), main JS `259.21 kB -> 260.00 kB` (`+0.79 kB`), `index.html` `1.10 kB -> 1.14 kB` (`+0.04 kB`).
- **Remains (manual checklist — no credentials):**
  - **Signed-out Watch (`/watch/:id`):** Open any approved lesson while signed out -> verify online playback works, Download button is replaced by "Sign in to download", and tapping it signs in and returns to the same `/watch/:id`.
  - **Student offline flow (cached profile):** Sign in as a student online -> download a lesson -> verify "Downloaded" badge on `/library` -> go offline (DevTools Offline or Airplane Mode) -> reload -> open `/downloads` (no redirect to `/login`, no profile error banner) -> play local copy and verify seeking/resume.
  - **Role-based redirect & teacher/moderator Watch note:** Try opening `/downloads` while signed out and sign in as a teacher -> verify redirect falls back to `/my-videos`. Open `/watch/:id` as teacher or moderator -> verify student-only download note appears instead of Download button.
  - **Authenticated screens in Red/White Light & Dark:** Check `/upload`, `/my-videos` (outlined Delete + rejected icon/text badge), and `/moderate` / `/moderate/:id` (outlined Reject button + rejected icon/text badge) at `360px` and `1280px` in `tr` and `ar`.
  - **PWA reinstall:** Uninstall and reinstall the PWA on the demo Android phone from `https://kora-iota-one.vercel.app/` so the new red/white icon and theme colors apply.
- **Known issues:**
  - Local preview database had 0 published lessons during automated browser verification, so signed-out `/watch/:id` was verified by code/build and added to the manual checklist above.
- **Translations to review:**
  - `ku`: `"watch.signInToDownload"` (`"Ji bo daxistinê têkeve"`), `"watch.studentOnlyDownloadNote"` (`"Daxistina bêînternet tenê ji bo hesabên xwendekaran berdest e."`).
  - `ar`: `"watch.studentOnlyDownloadNote"` (`"التنزيل دون إنترنت متاح لحسابات الطلاب."` — phrasing check for "student accounts").
  - `ru`: `"watch.studentOnlyDownloadNote"` (`"Офлайн-загрузка доступна для аккаунтов учеников."` — "учеников" vs "студентов").


## 2026-12-20 — Custom Brand Logo, PWA Icons & OG Social Image
- **Done:**
  - Kept `brand/Logo (1).png` untouched and used temporary out-of-repo `sharp` tooling (zero project npm dependencies) to detect the red emblem bounds and export circular-masked in-app assets to `public/brand/` (`logo-64.webp` 3.32 KB, `logo-128.webp` 9.23 KB, `logo-128.png` 8.99 KB), inspecting zoomed 128px and 512px dark-background edges to confirm zero white fringe and zero clipped ring.
  - Built reusable `<Logo variant="mark" | "full" size="sm" | "md" | "lg" />` (`src/components/ui/Logo.tsx`) with `<picture>` WebP 1x/2x + PNG fallback and explicit `width`/`height`; replaced every legacy K-mark usage across `App.tsx`, `LoginPage.tsx`, `HomePage.tsx`, and `index.html` (`<noscript>`), and deleted the legacy SVG mark and favicon.
  - Generated browser & PWA icons from the logo on opaque `#ffffff`: `public/favicon.ico` (16+32), `public/favicon-32x32.png`, `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png` (logo strictly inside central 60% safe zone), and `public/apple-touch-icon.png` (180×180, opaque).
  - Generated `public/og-image.png` (`1200×630`) with centered emblem, `88px` `"Kora"` title, and Turkish tagline `"Herkes için çevrimdışı öncelikli açık eğitim."` (verified legible at 300px thumbnail width); wired `og:image`, `og:image:width/height/alt`, and `twitter:card="summary_large_image"` / `twitter:image` to `https://kora-iota-one.vercel.app/og-image.png?v=2`.
  - Updated `vite.config.ts` Workbox `globPatterns` to include `webp` and added `globIgnores: ['**/og-image.png']`; verified in `dist/sw.js` that all `brand/logo-*` and PWA icons are precached while `og-image.png` is excluded.
  - Updated `.agents/skills/kora-design/SKILL.md` (< 70 lines) with the new Logo section and added PWA reinstall + `?v=2` link-preview cache-busting notes to `docs/DEMO.md`.
  - Verified live in browser (`http://127.0.0.1:4173/`) at `360×800` and `1280×800` in Light & Dark themes on Home and Login (`0` console errors, `0` broken images, `0` horizontal overflow).
  - **Gzip bundle impact:** CSS `7.98 kB -> 8.04 kB` (`+0.06 kB`), main JS `260.00 kB -> 260.14 kB` (`+0.14 kB`), `index.html` `1.13 kB -> 1.35 kB` (`+0.22 kB`).
- **Remains:**
  - Uninstall and reinstall the PWA on the demo Android phone from `https://kora-iota-one.vercel.app/` after deploy so the new emblem icon and splash screen apply.
- **Known issues:**
  - None.


## 2026-12-20 — Home Polish, Library Filters Panel, License Removal & Top-Bar Cleanup
- **Done:**
  - **Home & Tagline:** Removed the "Ready for offline use" badge, hero "Browse library" / "Install app" buttons & iOS install hint, "Who is left out?" phrase + duplicate kicker (now `"Kora kime ulaşıyor?"` across all 5 locales), and bottom CTA band. Updated the tagline everywhere (`app.tagline`, `<title>`, `meta description`, `manifest.name`/`description`, OG/Twitter tags, `<noscript>`, and regenerated `1200×630` `public/og-image.png` with `?v=3`, excluded from SW precache) to `"Eğitim herkese ulaşsın"` (`en`: `"Education for everyone"`, `ar`: `"ليصل التعليم إلى الجميع"`, `ku`: `"Perwerde bigihîje her kesî"`, `ru`: `"Образование для каждого"`). Put Turkish (`tr`) first in both `SUPPORTED_LOCALES` (`src/i18n.ts`) and `VIDEO_LANGUAGES` (`src/lib/constants.ts`) while preserving the relative order of all other languages.
  - **Library Filters:** Replaced the horizontally scrolling language/topic chip strips in `LibraryPage.tsx` with a single sticky **"Filters"** toggle button (`aria-expanded`, active count badge, closed by default), removable active filter summary chips below the search bar, and a wrapping multi-line panel showing all 10 video languages (Turkish first), all 10 topics, "All" options, and "Clear filters".
  - **License UI Removal:** Removed license inputs, review badges, and display badges from `UploadPage.tsx`, `uploadService.ts` (omitted from `videos.insert` so the Postgres default `CC BY` applies; `videos.Insert.license` remains optional), `WatchPage.tsx`, `ReviewPanel.tsx`, and `MyVideosPage.tsx`, and updated `docs/SPEC.md` and `docs/DEMO.md`.
  - **Top Bar, Downloads & Account Popover:** Removed the "Install app" button from the top bar (`App.tsx`), updated the Account popover to a single-row `[profile circle icon] [truncated display name] [role badge]` layout above the sign-out button, changed the Downloads kicker label to `"Kora"` across all 5 locales, removed the green "Works without internet" badge from `DownloadsPage.tsx`, and updated `docs/DEMO.md` (PWA install via Chrome menu).
  - **Verification & Audits:**
    - `npm run verify` (`typecheck`, `lint`, `build`) passed before every commit.
    - Audits: `0` removed-string leftovers in `.ts`/`.tsx`/`index.html`, `0` legacy classes (`bg-white`, `text-slate-*`, `bg-slate-*`, `backdrop-blur`), `0` import case mismatches.
    - Browser verification (`http://127.0.0.1:4173/`): verified Home and Library (Filters closed & open, active filter chips, Turkish-first ordering) at `1280×800` and `360×800` in `tr` (LTR) and `ar` (RTL), light theme, with `0` console errors and `0` horizontal overflow.
    - **Gzip bundle impact:** CSS `8.04 kB -> 8.04 kB` (`0.00 kB`), main JS `260.14 kB -> 259.44 kB` (`-0.70 kB`), `index.html` `1.35 kB -> 1.22 kB` (`-0.13 kB`).
- **Remains (manual visual check for signed-in views):**
  - Sign in as a **Student** -> open the top-bar profile popover at `360px` and `1280px` (`tr` and `ar`) to verify `[profile icon circle] [truncated name] [role badge]` alignment and sign-out button; open `/downloads` to verify the `"Kora"` label and absence of the green "Works without internet" badge.
  - Sign in as a **Teacher** / **Moderator** -> verify `/upload` (2-column Language + Topic, Turkish first, no License field), `/my-videos`, and `/moderate/:id` show no license badges.
- **Known issues:**
  - Unused legacy locale keys (`pwa.installButton`, `pwa.offlineReady`, `upload.licenseLabel`, `watch.licenseLabel`) were kept in `src/locales/*.json` for safety with zero UI usages.
- **Translations to review:**
  - `ku`: `"library.filtersButton"` (`"Parzûn"`), `"library.removeFilterAriaLabel"` (`"Parzûna {{label}} rake"`), `"app.tagline"` (`"Perwerde bigihîje her kesî"`).
  - `ar`: `"library.filtersButton"` (`"التصفية"` vs `"الفلاتر"`), `"library.removeFilterAriaLabel"` (`"إزالة فلتر {{label}}"`).
  - `ru`: `"home.whoIsLeftOutTitle"` (`"До кого доходит Kora?"` vs `"Кому помогает Kora?"`).


## 2026-12-20 — Teacher & Moderator Header Cleanup and Unified "In Review" Status Display
- **Done:**
  - Confirmed zero remaining `usePwaInstall` / install button UI across all roles and confirmed the shared single-row Account popover (`[profile icon circle] [truncated name] [role badge]` + sign out) in `App.tsx` already applies to students, teachers, and moderators.
  - Added shared display-mapping helper `src/lib/videoStatus.ts` (`getDisplayStatus`): maps both stored `pending` and `in_review` to `"In review"` (`tr`: `"İnceleniyor"`) with the blue `info` badge and `clock` icon while keeping `approved` (`success`) and `rejected` (`danger`) unchanged. Stored DB statuses, queries, `pending -> in_review` transitions, decision guards, and `pending | rejected` delete rules remain untouched.
  - **Teacher views:** Removed `"My videos"` button from `UploadPage.tsx` header (kept `"View my videos"` link on the success card); removed `"Upload new lesson"` button from `MyVideosPage.tsx` header (kept empty-state CTA); removed the separate `"pending"` filter chip and merged `pending` + `in_review` counts into `"In review"` (`all = in_review + approved + rejected`); preserved rejection-reason alerts and delete rules on real `pending`/`rejected` statuses.
  - **Moderator views:** Updated `ModeratePage.tsx` and `ReviewPanel.tsx` to use `getDisplayStatus` so queued `pending` items render with the blue `"In review"` badge while preserving waiting-time text and transition/decision guards.
  - Removed now-unused `videoStatus.pending` keys from all 5 locale files (`tr`, `en`, `ku`, `ar`, `ru`).
  - Passed `npm run verify` (`typecheck`, `lint`, `build`), import case-sensitivity audit (`0` mismatches), and legacy-class grep (`0` hits).
- **Remains (manual visual check — authenticated views):**
  - **Teacher:** Sign in as teacher -> verify `/upload` has no header "My videos" button (and success card still links to `/my-videos`); verify `/my-videos` has no header "Upload" button, shows 4 filter chips (`All`, `In review`, `Approved`, `Rejected`) whose counts add up, displays `pending` and `in_review` videos with the blue `"In review"` badge, keeps Delete available on `pending`/`rejected`, and shows rejection reasons on `rejected` videos; verify top-bar Account popover layout at `360px` and `1280px` (`tr` and `ar`).
  - **Moderator:** Sign in as moderator -> verify `/moderate` queue items display the blue `"In review"` badge alongside waiting time, and `/moderate/:id` still transitions `pending -> in_review` and displays the blue badge; verify top-bar Account popover layout.
- **Known issues:**
  - None.


## 2026-12-20 — Original Kangaroo Mascot & Full-Viewport Home Hero Redesign
- **Done:**
  - **Mascot Component (`src/components/mascot/KangarooMascot.tsx`, 27.8 KB < 30 KB):**
    - Designed an original, semi-realistic 3D-animation style inline SVG kangaroo bust (warm caramel fur gradients, cream muzzle/chest/inner ears, tucked paws, glossy eyes with clipped sclera & dual highlights, and a token-driven brand-red Kora scarf) iterated across 4 rendered light+dark PNG passes (`scratch/mascot/iter-1.png` through `iter-4.png`).
    - Implemented a single `requestAnimationFrame` loop (paused on `visibilitychange` and `IntersectionObserver` off-screen): pointer & touch eye-tracking with clamped radius and `lerp` smoothing, subtle head parallax tilt (max `3deg`), 3-second idle return to center, periodic natural eyelid blink, occasional ear twitch, and ~1.5% idle breathing.
    - Full `prefers-reduced-motion` support (stops idle/breathing/blink/twitch/rAF smoothing while keeping direct pointer eye tracking) and translated `role="img"` `aria-label` across all 5 locales.
  - **Redesigned Home Hero (`src/components/HomePage.tsx`, `src/index.css`):**
    - Replaced and deleted `src/components/HeroIllustration.tsx`.
    - Built a full-viewport hero card using `svh` units (`min-h-[calc(100svh-var(--header-h)-...)]`) with a subtle animated down-chevron scroll cue leading to `#home-who-heading` below the fold; desktop places copy on the start side and mascot stage on the end side, mobile stacks mascot stage on top and copy below.
    - Added pre-baked radial red glow (zero SVG blur filters), thin animated dashed rounded triangle outline, and 3 floating ordered-list step bubbles at the triangle corners (step 1 top, steps 2 & 3 at lower corners mirrored in RTL via logical utilities) with distinct CSS `transform` bobbing phases. Removed the old bottom "How it works" section while keeping "Who does Kora reach?" unchanged below.
    - Added short bubble step labels (`home.steps.uploadShort`, `approveShort`, `learnOfflineShort`) and `home.scrollCueAriaLabel` across all 5 locales (`tr`, `en`, `ku`, `ar`, `ru`).
  - **Verification, Audits & Bundle Impact:**
    - Passed `npm run verify` (`typecheck`, `lint`, `build`) before every commit, import case-sensitivity audit (`0` mismatches), legacy-class grep (`0` hits), and confirmed `dist/sw.js` precaches 17 app-shell entries (keeping `og-image.png` excluded).
    - Browser verification (`http://127.0.0.1:4173/`): verified `360×800`, `390×844`, `768×1024`, and `1280×800` in light & dark themes, `tr` (LTR) & `ar` (RTL) with `0` console errors, `0` horizontal overflow, and `0` bubble overlaps; verified pointer eye-tracking across two opposite pointer positions (`(120, 140)` vs `(1180, 680)`).
    - **Gzip bundle impact:** CSS `8.04 kB -> 8.53 kB` (`+0.49 kB`), main JS `259.39 kB -> 263.31 kB` (`+3.92 kB`), `index.html` `1.22 kB -> 1.22 kB` (`0.00 kB`).
  - Updated `docs/DEMO.md` opening script to showcase the mascot hero and floating step bubbles.
- **Remains:**
  - Optional: check real Android phone smoothness & touch-point eye tracking after deploy.
- **Known issues:**
  - None.
- **Translations to review:**
  - `ku`: `"home.mascotAriaLabel"` (`"Maskota kangûroyê ya Korayê bi şala sor"`), `"home.scrollCueAriaLabel"` (`"Ber bi jêr ve bişemite"`), `"home.steps.approveShort"` (`"Çavdêr dipejirîne"`).
  - `ar`: `"home.mascotAriaLabel"` (`"تميمة كورا الكنغر بوشاح أحمر"`).
  - `ru`: `"home.steps.approveShort"` (`"Модератор проверяет"` vs `"Модератор одобряет"`).


## 2026-12-20 — Pre-Demo UX, Contrast & Motion Polish (Packages A, B, C)
- **Done:**
  - **Package A (Watch & ReviewPanel):** Capped desktop player height (`lg:max-h-[58vh] lg:max-w-[calc(58vh*16/9)]`, centered, 16:9) so the title and "Download for offline" card sit above the fold at `1280×800` while keeping mobile unchanged; added `--on-media-danger` (`#fca5a5`) and `--on-media-warning` (`#fde68a`) tokens in `src/index.css` for AA/AAA contrast on black video surfaces in both themes (`WatchPage.tsx`, `ReviewPanel.tsx`); added display-only `getQualityLabel()` (`src/lib/constants.ts`) mapping `"original"` to localized `"Standart"` / `"Standard"` / `"قياسي"` / `"Standard"` / `"Стандартное"` (`watch.qualityStandard`) across Watch, VideoCard, Downloads, and Moderation without changing stored values; changed the Watch topic badge from solid accent to soft accent tint; added one-time `.kora-pop` animation (`240ms`, `opacity` + `scale(0.92 -> 1)`, disabled in `prefers-reduced-motion`) on the "Offline copy" badge and downloaded check icon.
  - **Package B (Library, Downloads & OfflineBanner):** Added a small opaque dark play badge in the bottom-end corner of real thumbnails in `VideoCard.tsx` and `DownloadsPage.tsx` with `transform`-only `scale(1.02)` hover/active feedback; unified selected/unselected chip styles between language and topic groups in `LibraryPage.tsx`; shortened `library.searchPlaceholder` across all 5 locales (`tr`: `"Ders ara..."`) so it never clips at `360px`; removed `focus-visible:outline-none` from the `DownloadsPage.tsx` card image link; added one-time `.kora-enter` animation (`200ms`, `opacity` + `4px` `translateY`, disabled in `prefers-reduced-motion`) to `OfflineBanner.tsx`.
  - **Package C (Home Polish & Docs):** Replaced `border-t-4 border-t-accent` on the Home hero card with an inner absolutely positioned `h-1 bg-accent` bar cleanly clipped by `overflow-hidden rounded-3xl`; mirrored the dashed triangle SVG in RTL (`rtl:scale-x-[-1]`) so the animated flow follows `1 -> 2 -> 3` in Arabic; adjusted triangle vertical spacing and shortened `home.steps.learnOfflineShort` in `tr`, `ar`, and `ku` so bubbles never overlap each other, the mascot, or the triangle base at `360×640`, `360×800`, and `390×844` (max 2 lines); raised all `text-[11px]` in `App.tsx`, `HomePage.tsx`, and `SectionLabel.tsx` to `12px` (`text-xs`); updated `docs/DEMO.md` teacher status wording to `"İnceleniyor"` (`in_review`).
  - **Verification, Audits & Bundle Impact:**
    - Passed `npm run verify` (`typecheck`, `lint`, `build`) before every commit; import case-sensitivity audit (`0` mismatches); legacy-class grep (`0` hits).
    - Browser verification on `http://127.0.0.1:4173/`: verified Home (`360×640`, `360×800`, `390×844`, `1280×800` in `tr` & `ar`), Library with Filters (`1280×800` Light/Dark & `360×800`), and Watch (`1280×800` Light/Dark) with `0` console errors and `0` horizontal overflow.
    - **Gzip bundle impact:** CSS `8.55 kB -> 8.77 kB` (`+0.22 kB`), main JS `263.31 kB -> 263.72 kB` (`+0.41 kB`), `index.html` `1.22 kB -> 1.22 kB` (`0.00 kB`).
- **Remains:**
  - Optional: visual spot-check of `DownloadsPage` with a signed-in student account (play badge on local Blob thumbnail + keyboard focus ring) and `OfflineBanner` enter animation in airplane mode.
- **Known issues:**
  - None.
- **Translations to review:**
  - `ku`: `"watch.qualityStandard"` (`"Standard"`), `"library.searchPlaceholder"` (`"Li dersan bigere..."`), `"home.steps.learnOfflineShort"` (`"Bêînternet fêr dibe"`).
  - `ar`: `"watch.qualityStandard"` (`"قياسي"`), `"home.steps.learnOfflineShort"` (`"تعلّم دون إنترنت"`).
  - `ru`: `"watch.qualityStandard"` (`"Стандартное"`).
