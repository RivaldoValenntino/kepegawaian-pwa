import { APP_VERSION } from './env';

const STORAGE_DEVICE_ID_KEY = 'tk_pwa_web_device_id';

/**
 * Resolves a persistent unique Web Device ID (`PWA-<uuid>`) stored in localStorage.
 */
export function getOrCreateWebDeviceId(): string {
  if (typeof window === 'undefined') return 'WEB-PWA-SSR';
  const existing = window.localStorage.getItem(STORAGE_DEVICE_ID_KEY);
  if (existing && existing.trim()) return existing.trim();

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const deviceId = `PWA-${randomPart}`;
  window.localStorage.setItem(STORAGE_DEVICE_ID_KEY, deviceId);
  return deviceId;
}

export function detectBrowserMetadata(): {
  brand: string;
  model: string;
  os: string;
} {
  if (typeof navigator === 'undefined') {
    return { brand: 'Web', model: 'PWA Browser', os: 'Unknown' };
  }
  const ua = navigator.userAgent || '';
  const brand = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua) && !/Chromium\//i.test(ua)
      ? 'Chrome'
      : /Firefox\//i.test(ua)
        ? 'Firefox'
        : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
          ? 'Safari'
          : 'Web Browser';

  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Web';

  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  return {
    brand,
    model: isMobile ? `PWA Mobile (${brand})` : `PWA Desktop (${brand})`,
    os,
  };
}

/**
 * Builds standard `X-Device-*` request headers expected by backend `DeviceIdMiddleware`.
 */
export function buildWebDeviceHeaders(): Record<string, string> {
  const deviceId = getOrCreateWebDeviceId();
  const browserMeta = detectBrowserMetadata();
  return {
    'X-Device-Id': deviceId,
    'X-Device-Platform': 'web',
    'X-Device-Brand': browserMeta.brand,
    'X-Device-Model': browserMeta.model,
    'X-Device-OS': browserMeta.os,
    'X-App-Version': APP_VERSION,
  };
}
