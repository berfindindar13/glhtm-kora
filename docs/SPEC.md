# Kora — Product & Engineering Specification

## 1. Overview

**Kora** is an offline-first, multilingual education Progressive Web App (PWA) designed for students excluded from formal schooling — including learners in rural/low-connectivity areas, crisis zones, language-barrier communities, and households relying on low-end Android phones.

- **Hackathon theme:** *"Accessible education: who is left out?"*
- **Design priorities:** Scope discipline, mobile-first ergonomics, ultra-low bandwidth, instant RTL/LTR switching, and reliable offline playback.

---

## 2. User Roles

| Role | Account Required? | Core Capabilities |
| :--- | :--- | :--- |
| **Student** | Optional for watching; optional/required only for cross-device sync | Browse, search, filter, watch, and download approved lessons for offline viewing; track progress (queued offline, synced online). |
| **Teacher** | Required | Upload lecture videos with metadata; track submission review status and rejection reasons. |
| **Moderator** | Required | Access moderation queue; watch submitted videos; evaluate review checklist; approve or reject with a reason. |

---

## 3. Content & Moderation Workflow

### 3.1 Teacher Video Upload Metadata
Teachers upload lecture videos with:
- `title` (required)
- `description` (required)
- `language` (video spoken/instruction language, independent of UI language)
- `topic` (subject/category tag)
- `license` (database default `CC BY`, not selectable in the upload UI)

### 3.2 Status Flow
```text
pending -> in_review -> approved | rejected (with reason)
```

- Newly uploaded videos start in `pending`.
- A moderator claims or opens a video, moving it to `in_review`.
- The moderator completes the **Review Panel**:
  1. Watch the video.
  2. Complete the checklist:
     - **Accuracy** — educational content is factually sound.
     - **Copyright** — original or properly licensed (default `CC BY`), no infringing material.
     - **Suitability** — safe, respectful, and appropriate for learners.
  3. Decide: **`approved`** or **`rejected`** (mandatory `reason` text when rejected).
- **Public visibility rule:** Only videos with `status = 'approved'` appear in the public Open Library.

---

## 4. Open Library

- Publicly accessible at `/library` (and featured from `/`).
- **Search** by keyword (title/description) and **filter** by **video language** and **topic**.
- Any student can watch any approved video at `/watch/:id` — **accounts are optional for watching**.

---

## 5. Offline-First Architecture

1. **Offline Video Storage (IndexedDB via Dexie — NOT Cache Storage):**
   - Students can download an approved video at a chosen quality for offline playback.
   - Videos are fetched and stored as `Blob` records inside IndexedDB via **Dexie**, and played via `URL.createObjectURL(blob)` (revoking object URLs cleanly on unmount).
   - **Cache Storage MUST NOT be used for video files** due to HTTP `Range` request and seeking bugs in service workers across mobile browsers.
2. **Service Worker (Workbox via `vite-plugin-pwa`):**
   - Precaches the app shell (HTML, JS, CSS, icons, locale JSONs) so Kora opens with zero connectivity.
   - Uses `NetworkFirst` runtime caching (`GET` only, `cacheableResponse` statuses `[0, 200]`) exclusively for **public Open Library metadata** on `*.supabase.co` (`/rest/v1/public_videos`, `/rest/v1/topics`, `/rest/v1/languages`, or `/rest/v1/videos?status=eq.approved` without user-scoped filters).
   - **Never caches** `/storage/v1/*`, video/audio MIME types, `/auth/v1/*`, or user-specific/authenticated queries (e.g., a teacher's pending videos or moderation queues).
3. **Downloads & Storage UI (`/downloads`):**
   - Clearly display download state (not downloaded, downloading with progress, downloaded, error).
   - Show storage used (per video and total, plus browser quota estimate when available).
   - Provide a one-tap delete action to reclaim space on low-end Android devices.
4. **Offline Action Queue:**
   - Queue student progress and actions locally in IndexedDB while offline, and sync them to Supabase when connectivity returns.

---

## 6. Internationalization (i18n) & RTL

- The UI is 100% translatable via `i18next` + `react-i18next`.
- **Launch languages:**
  - Kurdish Kurmanji (`ku`, Latin script, LTR)
  - Turkish (`tr`, LTR)
  - Arabic (`ar`, RTL)
  - English (`en`, LTR)
  - Russian (`ru`, LTR)
- **Extensibility rule:** Adding a language = adding one JSON file under `src/locales/` (auto-discovered via `import.meta.glob`, with `_meta.code`, `_meta.nativeName`, `_meta.dir`).
- Switching to `ar` (or any locale with `_meta.dir === "rtl"`) automatically sets `<html dir="rtl" lang="ar">`.
- All layouts must use **Tailwind logical utilities** (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`) so RTL renders cleanly without custom overrides.
- A **language picker** is always visible on the first screen.
- **Video language is independent of UI language** (e.g., a student using the Arabic UI can browse and watch lessons in Kurmanji or English).

---

## 7. Routes & Feature Directory Ownership

### Routes
- `/` — Home / entry view
- `/library` — Public Open Library (search + language/topic filters)
- `/watch/:id` — Video player, quality download controls, progress tracking
- `/login` — Optional student / required teacher & moderator sign-in
- `/upload` — Teacher upload form and submission status list
- `/moderate` — Moderator review queue and checklist panel
- `/downloads` — Offline library, storage usage, delete controls, sync queue status

### Feature Directories (for clean module & parallel-agent ownership)
- `src/features/auth/` — Authentication, session state, role guards
- `src/features/library/` — Public Open Library browsing, search, filters, watch view
- `src/features/upload/` — Teacher upload workflow and submission tracking
- `src/features/moderation/` — Moderator queue, checklist, approve/reject actions
- `src/features/offline/` — Dexie database schema, video Blob downloads, storage meter, offline sync queue

Shared infrastructure lives in `src/lib/` and `src/locales/`.

---

## 8. Out of Scope

To protect the hackathon deadline, the following are explicitly excluded:
- Live classes / real-time video streaming
- Payments / subscriptions
- Native mobile apps (Android/iOS wrappers)
- Auto-subtitles *(stretch goal only if all core flows are complete and verified with time remaining)*
