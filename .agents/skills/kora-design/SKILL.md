---
name: kora-design
description: Use when building, redesigning, or updating any UI screen, component, or style in Kora to keep dark/light themes, typography, RTL layout, and low-end Android performance consistent.
---

# Kora Design System

## Brand & Mood
Confident, warm, hopeful, high-contrast open education PWA. Near-black default canvas, strong yellow accent, bold fluid headings, generous spacing, big rounded cards (`rounded-2xl`), and small uppercase tracked section labels.

## Theme & Tokens (`src/index.css`, `src/lib/theme.ts`)
- **Default is always Dark** (`:root`, `data-theme="dark"`). Light theme (`[data-theme="light"]`) applies only when the user explicitly toggles it (`localStorage` key `kora:theme`). Never read `prefers-color-scheme`.
- A pre-paint `<script>` in `index.html` sets `data-theme` and `<meta name="theme-color">` before first paint (`#0f0f10` dark / `#f6f4ee` light).
- **Dark tokens:** `--bg: #0f0f10`, `--surface: #18181b`, `--raised: #222226`, `--border: #2f2f35`, `--ink: #f5f5f4`, `--muted: #b4b4bb`, `--accent: #f5c400`, `--accent-ink: #f5c400`, `--on-accent: #111111`.
- **Light tokens:** `--bg: #f6f4ee`, `--surface: #ffffff`, `--raised: #edeae0`, `--border: #dcd7ca`, `--ink: #141416`, `--muted: #52525b`, `--accent: #f5c400`, `--accent-ink: #7d5900`, `--on-accent: #111111`.
- Semantic status palettes (`success`, `warning`, `danger`, `info` with `-bg`, `-border`, `-ink` tokens) maintain WCAG AA contrast in both themes.
- Sticky header height is exposed via `--header-h` (`3.75rem`); use `top-[var(--header-h)]` for sticky sub-bars.

## Typography & Layout
- System font stack with Arabic/Kurdish fallbacks (`Segoe UI`, `Tahoma`, `Noto Sans Arabic`, `system-ui`). No external fonts or CDN assets.
- Fluid headings via `clamp(...)` (`.heading-hero`, `.heading-page`, `.heading-section`) with tight tracking; body `16px–17px` at `1.6` line-height.
- Page container max width `1100px` (`max-w-[1100px]`).
- All interactive controls must have at least `44px` (`min-h-11`) touch targets.

## UI Primitives (`src/components/ui/`)
Reuse `Button`, `ButtonLink`, `Card`, `Badge`, `SectionLabel`, `Field`, `Input`, `Select`, `Textarea`, `Alert`, `Skeleton`, `EmptyState`, `ProgressBar`, `Icon`, and `KoraLogoMark` (all inline SVG, zero extra dependencies).

## Low-End Android & RTL Rules
- **Never** use `backdrop-blur` / `backdrop-filter` — use solid opaque surfaces (`bg-bg`, `bg-surface`).
- Use **Tailwind logical utilities only** (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`, `border-s-*`) so RTL (`ar`) mirrors automatically.
- Keep animations minimal and respect `prefers-reduced-motion`.
- Verify every screen in dark + light themes, LTR (`tr`) + RTL (`ar`), at `360px` and `1280px`.
