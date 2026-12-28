import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const INSTALLED_STORAGE_KEY = 'hosthub_pwa_installed_v1';

// Keep the latest deferred install prompt at module scope so switching routes
// or mounting/unmounting the button never drops the browser's prompt handle.
let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let listenersBound = false;
const promptSubscribers = new Set<(event: BeforeInstallPromptEvent | null) => void>();
const installedSubscribers = new Set<(installed: boolean) => void>();

function readStoredInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(INSTALLED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoredInstalled(installed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (installed) {
      window.localStorage.setItem(INSTALLED_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(INSTALLED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
    document.referrer.startsWith('android-app://')
  );
}

function checkIsInstalled(): boolean {
  return checkIsStandalone() || readStoredInstalled();
}

function checkIsIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua);
}

function notifyPrompt(event: BeforeInstallPromptEvent | null): void {
  cachedDeferredPrompt = event;
  for (const cb of promptSubscribers) cb(event);
}

function notifyInstalled(installed: boolean): void {
  writeStoredInstalled(installed);
  for (const cb of installedSubscribers) cb(installed);
}

function ensureGlobalListeners(): void {
  if (typeof window === 'undefined' || listenersBound) return;
  listenersBound = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    // If the browser fires beforeinstallprompt again, the app is not currently installed
    if (!checkIsStandalone()) {
      notifyInstalled(false);
    }
    notifyPrompt(e as BeforeInstallPromptEvent);
  });

  window.addEventListener('appinstalled', () => {
    notifyPrompt(null);
    notifyInstalled(true);
  });
}

// Register immediately so early beforeinstallprompt / appinstalled events are never missed
ensureGlobalListeners();

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => cachedDeferredPrompt,
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => checkIsInstalled());
  const [isIOS, setIsIOS] = useState<boolean>(() => checkIsIOS());

  useEffect(() => {
    ensureGlobalListeners();
    setIsInstalled(checkIsInstalled());
    setIsIOS(checkIsIOS());
    setDeferredPrompt(cachedDeferredPrompt);

    const onPrompt = (ev: BeforeInstallPromptEvent | null) => setDeferredPrompt(ev);
    const onInstalled = (val: boolean) => setIsInstalled(val);

    promptSubscribers.add(onPrompt);
    installedSubscribers.add(onInstalled);

    const displayModes = [
      '(display-mode: standalone)',
      '(display-mode: fullscreen)',
      '(display-mode: minimal-ui)',
      '(display-mode: window-controls-overlay)',
    ];
    const mediaQueries = displayModes.map((q) => window.matchMedia(q));
    const onDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) notifyInstalled(true);
    };
    for (const mq of mediaQueries) {
      mq.addEventListener?.('change', onDisplayModeChange);
    }

    // Check Chromium's getInstalledRelatedApps API when available
    const navWithRelated = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; url?: string }>>;
    };
    if (typeof navWithRelated.getInstalledRelatedApps === 'function') {
      navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            notifyInstalled(true);
          }
        })
        .catch(() => {});
    }

    return () => {
      promptSubscribers.delete(onPrompt);
      installedSubscribers.delete(onInstalled);
      for (const mq of mediaQueries) {
        mq.removeEventListener?.('change', onDisplayModeChange);
      }
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt ?? cachedDeferredPrompt;
    if (!promptEvent) return 'unavailable';
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        notifyPrompt(null);
        notifyInstalled(true);
        return 'accepted';
      }
      notifyPrompt(null);
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
