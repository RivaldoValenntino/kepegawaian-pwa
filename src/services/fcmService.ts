import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { buildWebDeviceHeaders, getOrCreateWebDeviceId } from '../config/device';
import { APP_VERSION } from '../config/env';
import {
  getFirebaseVapidKey,
  getFirebaseWebConfig,
  isFirebaseWebPushConfigured,
} from '../config/firebase';
import { apiClient } from '../lib/apiClient';

const STORAGE_FCM_TOKEN_KEY = 'tk_pwa_fcm_token';
const STORAGE_NOTIF_DISMISSED_KEY = 'tk_pwa_notif_banner_dismissed';
const FCM_SW_URL = '/firebase-messaging-sw.js';
const FCM_SW_SCOPE = '/firebase-cloud-messaging-push-scope';

export { getOrCreateWebDeviceId };

export type BrowserNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface FcmSyncResult {
  permission: BrowserNotificationPermission;
  token: string | null;
  syncedToServer: boolean;
  reason?:
    | 'unsupported'
    | 'ios_install_required'
    | 'permission_denied'
    | 'permission_dismissed'
    | 'config_missing'
    | 'token_error';
  message: string;
}

export interface ForegroundNotificationPayload {
  title: string;
  body: string;
  route?: string;
}

export function getStoredFcmToken(): string | null {
  if (typeof window === 'undefined') return null;
  const val = window.localStorage.getItem(STORAGE_FCM_TOKEN_KEY);
  return val && val.trim() ? val.trim() : null;
}

export function saveStoredFcmToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (!token || !token.trim()) {
    window.localStorage.removeItem(STORAGE_FCM_TOKEN_KEY);
    return;
  }
  window.localStorage.setItem(STORAGE_FCM_TOKEN_KEY, token.trim());
}

function getSessionStorageSafe(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function isNotificationBannerDismissed(): boolean {
  const store = getSessionStorageSafe();
  if (!store) return false;
  if (window.localStorage.getItem(STORAGE_NOTIF_DISMISSED_KEY)) {
    window.localStorage.removeItem(STORAGE_NOTIF_DISMISSED_KEY);
  }
  return store.getItem(STORAGE_NOTIF_DISMISSED_KEY) === '1';
}

export function dismissNotificationBanner(): void {
  const store = getSessionStorageSafe();
  if (!store) return;
  store.setItem(STORAGE_NOTIF_DISMISSED_KEY, '1');
}

export function clearNotificationBannerDismissed(): void {
  const store = getSessionStorageSafe();
  if (store) {
    store.removeItem(STORAGE_NOTIF_DISMISSED_KEY);
  }
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_NOTIF_DISMISSED_KEY);
  }
}

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function needsIosHomeScreenForPush(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  if (!isIos) return false;
  const isStandalone =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((navigator as { standalone?: boolean }).standalone);
  return !isStandalone;
}

function getOrCreateFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(getFirebaseWebConfig());
}

export async function obtainWebFcmToken(): Promise<{
  token: string | null;
  reason?: FcmSyncResult['reason'];
  message: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      token: null,
      reason: 'unsupported',
      message: 'Browser ini belum mendukung fitur Notifikasi Push Web.',
    };
  }

  if (needsIosHomeScreenForPush()) {
    return {
      token: null,
      reason: 'ios_install_required',
      message: 'Di iPhone/iPad, pasang aplikasi ke Home Screen (Add to Home Screen) untuk mengaktifkan notifikasi.',
    };
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    return {
      token: null,
      reason: 'unsupported',
      message: 'Browser atau mode penjelajahan ini tidak mendukung Firebase Web Messaging.',
    };
  }

  if (!isFirebaseWebPushConfigured()) {
    return {
      token: getStoredFcmToken(),
      reason: 'config_missing',
      message:
        'Izin notifikasi aktif. Isi VITE_FIREBASE_APP_ID di .env agar token FCM dapat dibuat.',
    };
  }

  try {
    const swRegistration = await navigator.serviceWorker.register(FCM_SW_URL, {
      scope: FCM_SW_SCOPE,
    });
    const app = getOrCreateFirebaseApp();
    const messaging = getMessaging(app);
    const vapidKey = getFirebaseVapidKey();
    const token = await getToken(messaging, {
      serviceWorkerRegistration: swRegistration,
      ...(vapidKey ? { vapidKey } : {}),
    });

    if (token && token.trim()) {
      saveStoredFcmToken(token.trim());
      return {
        token: token.trim(),
        message: 'Token notifikasi FCM berhasil diperoleh.',
      };
    }

    return {
      token: null,
      reason: 'token_error',
      message: 'Token FCM belum dikembalikan oleh browser.',
    };
  } catch (err) {
    return {
      token: getStoredFcmToken(),
      reason: 'token_error',
      message:
        err instanceof Error
          ? `Gagal mengambil token FCM: ${err.message}`
          : 'Gagal mengambil token FCM dari browser.',
    };
  }
}

export async function syncFcmTokenWithServer(token: string): Promise<boolean> {
  const cleanToken = token.trim();
  if (!cleanToken) return false;

  const deviceId = getOrCreateWebDeviceId();
  const headers = buildWebDeviceHeaders();
  try {
    const { data } = await apiClient.post<{ status?: boolean; success?: boolean }>(
      '/api/v3/presensi/sync-token',
      {
        fcm_token: cleanToken,
        device_token: cleanToken,
        device_id: deviceId,
        platform: 'web',
        app_version: APP_VERSION,
      },
      { headers }
    );
    return data?.status !== false && data?.success !== false;
  } catch {
    return false;
  }
}

export async function requestNotificationPermissionAndSync(options?: {
  isAuthenticated?: boolean;
}): Promise<FcmSyncResult> {
  const initialPermission = getBrowserNotificationPermission();
  if (initialPermission === 'unsupported') {
    return {
      permission: 'unsupported',
      token: null,
      syncedToServer: false,
      reason: 'unsupported',
      message: 'Browser Anda tidak mendukung notifikasi web.',
    };
  }

  if (needsIosHomeScreenForPush()) {
    return {
      permission: initialPermission,
      token: null,
      syncedToServer: false,
      reason: 'ios_install_required',
      message:
        'Pada perangkat iOS, tambahkan aplikasi ini ke Layar Utama (Share -> Add to Home Screen) terlebih dahulu untuk mengaktifkan notifikasi.',
    };
  }

  let permission: NotificationPermission = initialPermission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission === 'denied') {
    return {
      permission: 'denied',
      token: null,
      syncedToServer: false,
      reason: 'permission_denied',
      message:
        'Izin notifikasi ditolak browser. Buka ikon gembok/setelan situs di address bar lalu izinkan Notifikasi.',
    };
  }

  if (permission !== 'granted') {
    return {
      permission: 'default',
      token: null,
      syncedToServer: false,
      reason: 'permission_dismissed',
      message: 'Izin notifikasi belum diberikan.',
    };
  }

  const tokenResult = await obtainWebFcmToken();
  if (!tokenResult.token) {
    return {
      permission: 'granted',
      token: null,
      syncedToServer: false,
      reason: tokenResult.reason,
      message: tokenResult.message,
    };
  }

  let synced = false;
  if (options?.isAuthenticated) {
    synced = await syncFcmTokenWithServer(tokenResult.token);
  }

  return {
    permission: 'granted',
    token: tokenResult.token,
    syncedToServer: synced,
    message: synced
      ? 'Notifikasi aktif dan perangkat berhasil disinkronkan ke server.'
      : options?.isAuthenticated
        ? 'Izin notifikasi aktif (token tersimpan lokal, akan disinkronkan saat terhubung ke server).'
        : 'Izin notifikasi dan token perangkat aktif.',
  };
}

export async function syncGrantedFcmTokenSilently(): Promise<string | null> {
  if (getBrowserNotificationPermission() !== 'granted') {
    return null;
  }
  const tokenRes = await obtainWebFcmToken();
  const activeToken = tokenRes.token ?? getStoredFcmToken();
  if (!activeToken) return null;
  await syncFcmTokenWithServer(activeToken);
  return activeToken;
}

export async function listenForegroundFcmMessages(
  onReceive: (payload: ForegroundNotificationPayload) => void
): Promise<() => void> {
  if (
    getBrowserNotificationPermission() !== 'granted' ||
    !isFirebaseWebPushConfigured()
  ) {
    return () => {};
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) return () => {};

  try {
    const app = getOrCreateFirebaseApp();
    const messaging = getMessaging(app);
    return onMessage(messaging, (msg) => {
      const title =
        msg.notification?.title || msg.data?.title || 'SITAMPAN';
      const body = msg.notification?.body || msg.data?.body || '';
      const route = msg.data?.route || msg.data?.navigationId;
      onReceive({ title, body, route });
    });
  } catch {
    return () => {};
  }
}
