import { useSyncExternalStore } from 'react';

export interface OnlineStatusSnapshot {
  isOnline: boolean;
  isEffectivelyOffline: boolean;
  browserOnline: boolean;
  networkFailed: boolean;
}

let browserOnline =
  typeof navigator !== 'undefined' ? navigator.onLine : true;
let networkFailed = false;
let snapshot: OnlineStatusSnapshot = buildSnapshot();

const listeners = new Set<() => void>();
let initialized = false;

function buildSnapshot(): OnlineStatusSnapshot {
  const isOnline = browserOnline && !networkFailed;
  return {
    isOnline,
    isEffectivelyOffline: !isOnline,
    browserOnline,
    networkFailed,
  };
}

function notify() {
  const next = buildSnapshot();
  if (
    next.isOnline === snapshot.isOnline &&
    next.browserOnline === snapshot.browserOnline &&
    next.networkFailed === snapshot.networkFailed
  ) {
    return;
  }
  snapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

function ensureWindowListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('online', () => {
    browserOnline = true;
    networkFailed = false;
    notify();
  });

  window.addEventListener('offline', () => {
    browserOnline = false;
    notify();
  });
}

function subscribe(listener: () => void): () => void {
  ensureWindowListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): OnlineStatusSnapshot {
  ensureWindowListeners();
  return snapshot;
}

export function getOnlineStatusSnapshot(): OnlineStatusSnapshot {
  return getSnapshot();
}

export function isEffectivelyOnline(): boolean {
  return getSnapshot().isOnline;
}

export function reportNetworkOffline(): void {
  ensureWindowListeners();
  if (!networkFailed) {
    networkFailed = true;
    notify();
  }
}

export function reportNetworkOnline(): void {
  ensureWindowListeners();
  const nextBrowserOnline =
    typeof navigator !== 'undefined' ? navigator.onLine : true;
  if (networkFailed || browserOnline !== nextBrowserOnline) {
    browserOnline = nextBrowserOnline;
    networkFailed = false;
    notify();
  }
}

const NETWORK_ERROR_PATTERN =
  /failed to fetch|networkerror|network request failed|load failed|err_internet_disconnected|fetch failed|the internet connection appears to be offline|network changed/i;

export function isLikelyNetworkError(error: unknown): boolean {
  if (!error) return false;

  // Explicit user/component cancellation is never a network offline signal.
  if (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  ) {
    return false;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }

  if (error instanceof TypeError) {
    return true;
  }

  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    if (record.name === 'AuthRetryableFetchError' || record.status === 0) {
      return true;
    }
    // Structured PostgREST / PostgreSQL errors carry a non-empty error code.
    if (typeof record.code === 'string' && record.code.length > 0) {
      return false;
    }
    if (
      typeof record.message === 'string' &&
      NETWORK_ERROR_PATTERN.test(record.message)
    ) {
      return true;
    }
  }

  if (typeof error === 'string' && NETWORK_ERROR_PATTERN.test(error)) {
    return true;
  }

  return false;
}

export function useOnlineStatus(): OnlineStatusSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
