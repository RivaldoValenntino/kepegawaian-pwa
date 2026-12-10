const STORAGE_BASE_URL_KEY = 'tk_pwa_api_base_url';
const STORAGE_FORCE_DIRECT_KEY = 'tk_pwa_force_direct';

const DEFAULT_API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost/kepegawaian-api-kahuripan'
).replace(/\/+$/, '');

const USE_DEV_PROXY = import.meta.env.VITE_USE_DEV_PROXY !== 'false';

export const APP_VERSION = import.meta.env.VITE_APP_VERSION?.trim() || '1.0.10';

export function getDefaultBaseUrl(): string {
  return DEFAULT_API_BASE_URL;
}

export function getConfiguredBaseUrl(): string {
  const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_BASE_URL_KEY) : null;
  const raw = saved && saved.trim() ? saved.trim() : DEFAULT_API_BASE_URL;
  return raw.replace(/\/+$/, '');
}

export function setConfiguredBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const normalized = url.trim().replace(/\/+$/, '');
  if (!normalized || normalized === DEFAULT_API_BASE_URL) {
    window.localStorage.removeItem(STORAGE_BASE_URL_KEY);
    window.localStorage.removeItem(STORAGE_FORCE_DIRECT_KEY);
    return;
  }
  window.localStorage.setItem(STORAGE_BASE_URL_KEY, normalized);
  window.localStorage.setItem(STORAGE_FORCE_DIRECT_KEY, '1');
}

export function resetConfiguredBaseUrl(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_BASE_URL_KEY);
  window.localStorage.removeItem(STORAGE_FORCE_DIRECT_KEY);
}

/**
 * In Vite development mode on localhost, route default API calls matching VITE_API_BASE_URL
 * through Vite's /api-kahuripan proxy when VITE_USE_DEV_PROXY !== 'false' to avoid CORS issues,
 * while allowing production builds or custom URL overrides in Pengaturan URL to call directly.
 */
export function resolveApiBaseUrl(): string {
  const configured = getConfiguredBaseUrl();
  const forceDirect =
    typeof window !== 'undefined' && window.localStorage.getItem(STORAGE_FORCE_DIRECT_KEY) === '1';

  if (
    import.meta.env.DEV &&
    USE_DEV_PROXY &&
    !forceDirect &&
    configured === DEFAULT_API_BASE_URL
  ) {
    return '/api-kahuripan';
  }

  return configured;
}

export function resolveAssetUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  const base = resolveApiBaseUrl();
  if (trimmed.startsWith('/')) {
    return `${base}${trimmed}`;
  }
  return `${base}/${trimmed}`;
}

export const DEFAULT_ATTENDANCE_PHOTO = '/assets/person-circle-outline.png';

export function isPlaceholderPhotoUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return true;
  const lower = rawUrl.trim().toLowerCase();
  if (!lower || lower === 'null' || lower === 'undefined' || lower === '-') return true;
  return (
    lower.endsWith('person-circle-outline.png') ||
    lower.includes('no-image') ||
    lower.endsWith('/pegawai/')
  );
}

export function resolveValidPhotoUrl(rawUrl?: string | null): string {
  return !isPlaceholderPhotoUrl(rawUrl) ? resolveAssetUrl(rawUrl) : '';
}
