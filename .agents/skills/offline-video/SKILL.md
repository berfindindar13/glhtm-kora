---
name: offline-video
description: Use when implementing, modifying, or debugging Kora's offline video downloads, IndexedDB storage, offline playback, library caching, or offline resilience.
---

# Kora Offline Video Architecture

## IndexedDB Schema (`kora-offline` via Dexie)
Database lives in `src/features/offline/offlineDb.ts`:
- `downloads`: `id, downloaded_at` — video metadata (`title`, `description`, `teacher_name`, `language`, `topic`, `license`, `quality`, `size_bytes`, `thumbnail: Blob | null`, `downloaded_at`).
- `blobs`: `id` — `{ id, blob: Blob }`. Kept **separate** from `downloads` so listing `/downloads` or `/library` never loads video Blobs into memory.
- `libraryCache`: `key` — single row (`key: "public_videos"`) storing the last successful `public_videos` array and `fetched_at`.
- `progress`: `id` — `{ id, position_seconds, updated_at }` (local-only, no server sync; ADR-011).

## Download & Blob Rules
- Never store videos in Service Worker Cache Storage (avoids mobile HTTP Range / seeking bugs).
- On first download start, call `navigator.storage.persist()` (non-blocking).
- Check `navigator.storage.estimate()`; refuse download with a translated error when `free < size_bytes * 1.2`.
- Fetch signed URL via `libraryService` with `AbortController`; stream via `response.body.getReader()` (fallback to `response.blob()`).
- Ensure valid video MIME on saved `Blob`: if `Content-Type` is missing or `application/octet-stream`, derive from `storage_path` extension (`mp4 -> video/mp4`, `webm -> video/webm`, `mov -> video/quicktime`, default `video/mp4`).
- Also fetch `thumbnail` Blob when available (non-fatal if thumbnail fetch fails).
- Commit `blobs` + `downloads` atomically in one Dexie `rw` transaction. Clean up partial state on cancel/error.
- Keep active download progress and `AbortController` in a module-level store (`downloadService.ts`) so navigating away from `/watch/:id` and back preserves progress and Cancel.

## Playback & Offline App Rules
- `/watch/:id` checks Dexie first. When a local copy exists, **never** call Supabase or signed URLs (even online): play via `URL.createObjectURL(blob)`, revoke on unmount, show "Offline copy" badge, resume/save progress every few seconds, and show "Delete and download again" on `<video>` error.
- `/downloads` is public (no login required); nav shows it for signed-out users and students, hidden for teachers and moderators.
- Connectivity uses `navigator.onLine` + online/offline events **plus** an "effectively offline" flag set when any fetch fails with a network error and reset on request success or `'online'`.
- Library caches `public_videos` in `libraryCache`, falls back when offline/failing, shows "Downloaded" badges, and renders stored thumbnail Blobs (or neutral placeholders) offline.
- Auth caches `{ id, display_name, role }` in `localStorage`, pauses auto-refresh offline, never signs out on network failure, and suppresses profile error banners on network errors.
- Workbox SW precaches app shell only + `navigateFallback: '/index.html'`; never cache `/storage/v1/*` or video routes.

## Test Method
Service Worker is disabled in dev; always test offline with `npm run build` + `npm run preview`:
1. Visit online (also test while signed in), open Library, watch a video, download it.
2. DevTools Network -> **Offline** -> reload -> verify app shell, offline banner, and surviving session.
3. Open `/downloads` -> tap video -> verify local playback, seeking, and progress resume.
4. Open `/library` offline -> verify cached list, "last updated", badges, and thumbnails/placeholders.
5. On a real phone: open deployed HTTPS URL online, wait for SW install, enable Airplane Mode, open installed PWA.
