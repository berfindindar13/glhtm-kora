import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'kora:theme';
export const DARK_THEME_COLOR = '#0f0f10';
export const LIGHT_THEME_COLOR = '#ffffff';

const listeners = new Set<() => void>();

function readStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark'
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
}

function applyThemeToDom(theme: Theme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (meta) {
    meta.content = theme === 'light' ? LIGHT_THEME_COLOR : DARK_THEME_COLOR;
  }
}

let currentTheme: Theme = readStoredTheme();

export function getTheme(): Theme {
  return currentTheme;
}

export function setTheme(next: Theme): void {
  currentTheme = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage failures in private browsing.
  }
  applyThemeToDom(next);
  listeners.forEach((listener) => listener());
}

export function toggleTheme(): Theme {
  const next: Theme = currentTheme === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme(): {
  theme: Theme;
  isDark: boolean;
  setTheme: (next: Theme) => void;
  toggleTheme: () => Theme;
} {
  const theme = useSyncExternalStore<Theme>(subscribe, getTheme, () => 'light');
  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  };
}
