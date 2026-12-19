---
trigger: always_on
---

# Kora Project Rules

## Stack
- Vite + React + TypeScript, Tailwind CSS v4, React Router v7, i18next + react-i18next, `vite-plugin-pwa` (Workbox), `@supabase/supabase-js`, `dexie`.
- Mobile-first, offline-first PWA targeting low-end Android phones.

## Mandatory Habits
- Read `docs/SPEC.md` before starting every task.
- Never leave the build failing; run `/verify` before finishing any task.
- Make small, focused commits with clear English messages.
- Ask before adding dependencies. `dexie` is pre-approved; do not ask again.
- At the end of every task, append a short entry to `docs/PROGRESS.md`: what was done, what remains, known issues.
- Chat in Turkish with the user; keep code, comments, commits, and docs in English.

## Architecture & Safety
- No secrets in code. Read Supabase credentials only from `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`); never commit `.env.local`.
- Store offline videos as Blobs in IndexedDB via Dexie (`URL.createObjectURL`), never in Cache Storage.
- Keep Service Worker caching limited to app shell and public Open Library metadata; never cache `/storage/v1/*`, media, or user-specific/authenticated responses.
- Keep UI simple, fast, and low-bandwidth friendly: system fonts, lightweight markup, and Tailwind logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`) so RTL (`ar`) works automatically.
- Adding a UI language must remain adding one JSON file under `src/locales/`.

## Parallel Agent Ownership
- If parallel agents run, each agent owns separate feature directories and must not edit files outside its assigned scope:
  - `src/features/auth/`
  - `src/features/library/`
  - `src/features/upload/`
  - `src/features/moderation/`
  - `src/features/offline/`
  - `src/locales/`
