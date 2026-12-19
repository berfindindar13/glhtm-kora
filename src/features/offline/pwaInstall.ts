import { useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface PwaInstallSnapshot {
  canInstall: boolean;
  isInstalled: boolean;
  isIosSafari: boolean;
  isOfflineReady: boolean;
}

const listeners = new Set<() => void>();

let initialized = false;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let isInstalledState = false;
let isIosSafariState = false;
let isOfflineReadyState = false;

let cachedSnapshot: PwaInstallSnapshot = {
  canInstall: false,
  isInstalled: false,
  isIosSafari: false,
  isOfflineReady: false,
};

function notify(): void {
  const next: PwaInstallSnapshot = {
    canInstall: Boolean(deferredPrompt) && !isInstalledState,
    isInstalled: isInstalledState,
    isIosSafari: isIosSafariState && !isInstalledState,
    isOfflineReady: isOfflineReadyState,
  };

  if (
    next.canInstall === cachedSnapshot.canInstall &&
    next.isInstalled === cachedSnapshot.isInstalled &&
    next.isIosSafari === cachedSnapshot.isIosSafari &&
    next.isOfflineReady === cachedSnapshot.isOfflineReady
  ) {
    return;
  }

  cachedSnapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const navStandalone =
    typeof navigator !== 'undefined' &&
    (navigator as { standalone?: boolean }).standalone === true;
  return mediaStandalone || navStandalone;
}

function detectIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIosDevice) return false;
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  const isSafari = /Safari/.test(ua);
  return isSafari && !isOtherIosBrowser;
}

export function initPwaInstallListeners(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  isInstalledState = detectStandalone();
  isIosSafariState = detectIosSafari();

  if ('serviceWorker' in navigator) {
    if (navigator.serviceWorker.controller) {
      isOfflineReadyState = true;
    } else {
      void navigator.serviceWorker.ready
        .then((reg) => {
          if (reg.active) {
            isOfflineReadyState = true;
            notify();
          }
        })
        .catch(() => {
          // Ignore service worker readiness errors in unsupported contexts.
        });
    }
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    isInstalledState = true;
    notify();
  });

  if (typeof window.matchMedia === 'function') {
    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      isInstalledState = event.matches || detectStandalone();
      if (isInstalledState) {
        deferredPrompt = null;
      }
      notify();
    };
    standaloneMedia.addEventListener?.('change', handleDisplayModeChange);
  }

  notify();
}

export function markOfflineReady(): void {
  if (isOfflineReadyState) return;
  isOfflineReadyState = true;
  notify();
}

export async function promptPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notify();

  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      isInstalledState = true;
      notify();
    }
    return choice.outcome;
  } catch (error) {
    console.error('PWA install prompt failed:', error);
    return 'dismissed';
  }
}

function subscribe(callback: () => void): () => void {
  initPwaInstallListeners();
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getSnapshot(): PwaInstallSnapshot {
  return cachedSnapshot;
}

export function usePwaInstall() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    ...snapshot,
    promptInstall: promptPwaInstall,
  };
}
