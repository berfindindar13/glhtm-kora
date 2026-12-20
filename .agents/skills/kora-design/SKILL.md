---
name: kora-design
description: Use when building, redesigning, or updating any UI screen, component, or style in Kora to keep dark/light themes, typography, RTL layout, and low-end Android performance consistent.
---

# Kora Design System

## Brand & Mood
Clean, official, trustworthy open education PWA with white surfaces and flag-red (`#E30A17`) accent.

## Logo (`src/components/ui/Logo.tsx`, `public/brand/`)
- Original source lives untouched in `brand/Logo (1).png`. Optimized circular in-app assets live in `public/brand/` (`logo-64.webp`, `logo-128.webp`, `logo-128.png`; all < 15 KB and precached offline).
- Always render via `<Logo variant="mark" | "full" size="sm" | "md" | "lg" />` with explicit `width`/`height` (zero layout shift) and circular medallion edges so it works cleanly on both white and near-black backgrounds.
- PWA icons (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.ico`, `favicon-32x32.png`) sit on opaque `#ffffff`; `icon-maskable-512.png` keeps the logo strictly inside the central **60% safe zone** so Android never clips it. `public/og-image.png` (`1200×630`) is excluded from Workbox precaching.

## Theme & Tokens (`src/index.css`, `src/lib/theme.ts`)
- **Default is always Light** (`:root`, `data-theme="light"`). Dark theme (`[data-theme="dark"]`) applies only when explicitly toggled (`localStorage` key `kora:theme`). Never sniff `prefers-color-scheme`.
- A pre-paint `<script>` in `index.html` sets `data-theme` and `<meta name="theme-color">` before first paint (`#ffffff` light / `#0f0f10` dark).
- **Light tokens (`:root`):** `--bg: #ffffff`, `--surface: #ffffff`, `--raised: #f6f6f7`, `--border: #e4e4e7`, `--border-strong: #d4d4d8`, `--ink: #18181b`, `--muted: #52525b`, `--accent: #E30A17`, `--accent-hover: #C40813`, `--accent-active: #A30710`, `--accent-ink: #B8000F`, `--accent-soft: #fef2f2`, `--accent-border: #f5b5b9`, `--on-accent: #ffffff`.
- **Dark tokens (`[data-theme="dark"]`):** `--bg: #0f0f10`, `--surface: #18181b`, `--raised: #222226`, `--border: #2f2f35`, `--border-strong: #43434c`, `--ink: #f5f5f4`, `--muted: #b4b4bb`, `--accent: #FF4D57`, `--accent-hover: #FF666F`, `--accent-active: #E63943`, `--accent-ink: #FF6B73`, `--accent-soft: #2d1215`, `--accent-border: #7f232b`, `--on-accent: #111111`.
- **Danger vs Accent:** Primary buttons are solid red (`bg-accent text-on-accent`). Destructive actions (delete, reject) are **outlined/ghost** (`border-danger-border text-danger-ink bg-transparent`) with a trash/x icon and two-step confirm — never solid red. `"rejected"` status always renders icon + text + distinct crimson tint (`--danger-*`).
- Semantic status palettes (`success` green, `warning` amber, `danger` crimson, `info` blue) maintain WCAG AA contrast in both themes.
- Sticky header height is exposed via `--header-h` (`3.75rem`); use `top-[var(--header-h)]` for sticky sub-bars.

## Typography & Layout
- System font stack with Arabic/Kurdish fallbacks (`Segoe UI`, `Tahoma`, `Noto Sans Arabic`, `system-ui`). No external fonts or CDN assets.
- Fluid headings via `clamp(...)` (`.heading-hero`, `.heading-page`, `.heading-section`) with tight tracking; body `16px` at `1.6` line-height.
- Page container max width `1100px` (`max-w-[1100px]`).
- All interactive controls must have at least `44px` (`min-h-11`) touch targets.

## UI Primitives (`src/components/ui/`)
Reuse `Button`, `ButtonLink`, `Card`, `Badge`, `SectionLabel`, `Field`, `Input`, `Select`, `Textarea`, `Alert`, `Skeleton`, `EmptyState`, `ProgressBar`, `Icon`, and `Logo` (zero extra dependencies).

## Low-End Android & RTL Rules
- **Never** use `backdrop-blur` / `backdrop-filter` — use solid opaque surfaces (`bg-bg`, `bg-surface`).
- Use **Tailwind logical utilities only** (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `border-s-*`) so RTL (`ar`) mirrors automatically.
- Keep animations minimal and respect `prefers-reduced-motion`.
- Verify every screen in light + dark themes, LTR (`tr`) + RTL (`ar`), at `360px` and `1280px`.
