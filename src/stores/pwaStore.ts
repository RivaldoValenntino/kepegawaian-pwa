import { create } from 'zustand';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const STORAGE_INSTALL_DISMISSED_KEY = 'tk_pwa_install_banner_dismissed';

export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaMatch =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean(
    typeof navigator !== 'undefined' &&
      (navigator as { standalone?: boolean }).standalone
  );
  return mediaMatch || iosStandalone;
}

export function isIosSafariDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent || '');
}

function getSessionStorageSafe(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function isInstallBannerDismissed(): boolean {
  const store = getSessionStorageSafe();
  if (!store) return false;
  return store.getItem(STORAGE_INSTALL_DISMISSED_KEY) === '1';
}

export function saveInstallBannerDismissed(): void {
  const store = getSessionStorageSafe();
  if (!store) return;
  store.setItem(STORAGE_INSTALL_DISMISSED_KEY, '1');
}

export function clearInstallBannerDismissed(): void {
  const store = getSessionStorageSafe();
  if (!store) return;
  store.removeItem(STORAGE_INSTALL_DISMISSED_KEY);
}

export type PwaInstallOutcome =
  | 'accepted'
  | 'dismissed'
  | 'already_installed'
  | 'ios_manual'
  | 'manual_guide';

interface PwaState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIosDevice: boolean;
  isOnline: boolean;
  installBannerDismissed: boolean;
  needRefresh: boolean;
  offlineReady: boolean;
  updateHandler: (() => Promise<void> | void) | null;

  setDeferredPrompt: (event: BeforeInstallPromptEvent | null) => void;
  markInstalled: () => void;
  syncEnvironment: () => void;
  setOnline: (online: boolean) => void;
  dismissInstallBanner: () => void;
  setNeedRefresh: (handler: () => Promise<void> | void) => void;
  dismissNeedRefresh: () => void;
  setOfflineReady: (ready: boolean) => void;
  triggerInstall: () => Promise<PwaInstallOutcome>;
  applyUpdate: () => Promise<void>;
  resetForTests: () => void;
}

export const usePwaStore = create<PwaState>((set, get) => ({
  deferredPrompt: null,
  isInstalled: isStandaloneApp(),
  isIosDevice: isIosSafariDevice(),
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  installBannerDismissed: isInstallBannerDismissed(),
  needRefresh: false,
  offlineReady: false,
  updateHandler: null,

  setDeferredPrompt: (event) => set({ deferredPrompt: event }),

  markInstalled: () => {
    saveInstallBannerDismissed();
    set({ isInstalled: true, deferredPrompt: null, installBannerDismissed: true });
  },

  syncEnvironment: () =>
    set({
      isInstalled: isStandaloneApp(),
      isIosDevice: isIosSafariDevice(),
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
      installBannerDismissed: isInstallBannerDismissed(),
    }),

  setOnline: (online) => set({ isOnline: online }),

  dismissInstallBanner: () => {
    saveInstallBannerDismissed();
    set({ installBannerDismissed: true });
  },

  setNeedRefresh: (handler) => set({ needRefresh: true, updateHandler: handler }),

  dismissNeedRefresh: () => set({ needRefresh: false }),

  setOfflineReady: (ready) => set({ offlineReady: ready }),

  triggerInstall: async () => {
    const { deferredPrompt, isInstalled, isIosDevice } = get();
    if (isInstalled || isStandaloneApp()) {
      set({ isInstalled: true, deferredPrompt: null });
      return 'already_installed';
    }
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          get().markInstalled();
          return 'accepted';
        }
        set({ deferredPrompt: null });
        return 'dismissed';
      } catch {
        set({ deferredPrompt: null });
        return isIosDevice ? 'ios_manual' : 'manual_guide';
      }
    }
    return isIosDevice ? 'ios_manual' : 'manual_guide';
  },

  applyUpdate: async () => {
    const handler = get().updateHandler;
    set({ needRefresh: false });
    if (handler) {
      await handler();
    }
  },

  resetForTests: () => {
    clearInstallBannerDismissed();
    set({
      deferredPrompt: null,
      isInstalled: isStandaloneApp(),
      isIosDevice: isIosSafariDevice(),
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
      installBannerDismissed: false,
      needRefresh: false,
      offlineReady: false,
      updateHandler: null,
    });
  },
}));

let listenersInitialized = false;

export function initPwaListeners(): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  usePwaStore.getState().syncEnvironment();

  if (listenersInitialized) {
    return () => undefined;
  }
  listenersInitialized = true;

  const handleBeforeInstallPrompt = (e: Event) => {
    e.preventDefault();
    usePwaStore.getState().setDeferredPrompt(e as BeforeInstallPromptEvent);
  };

  const handleAppInstalled = () => {
    usePwaStore.getState().markInstalled();
  };

  const handleOnline = () => {
    usePwaStore.getState().setOnline(true);
  };

  const handleOffline = () => {
    usePwaStore.getState().setOnline(false);
  };

  const mediaQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)')
      : null;
  const handleDisplayModeChange = () => {
    usePwaStore.getState().syncEnvironment();
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

  return () => {
    listenersInitialized = false;
    window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.removeEventListener('appinstalled', handleAppInstalled);
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
  };
}
