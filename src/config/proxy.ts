export interface DevApiProxyRule {
  target: string;
  changeOrigin: boolean;
  secure: boolean;
  rewrite: (path: string) => string;
}

const DEFAULT_DEV_PROXY_FALLBACK = 'http://localhost/kepegawaian-api-kahuripan';

/**
 * Builds Vite dev proxy configuration mapping `/api-kahuripan/*` to the configured backend API URL.
 */
export function buildDevApiProxy(rawApiBaseUrl?: string): Record<string, DevApiProxyRule> {
  let parsed: URL;
  try {
    parsed = new URL((rawApiBaseUrl || DEFAULT_DEV_PROXY_FALLBACK).trim());
  } catch {
    parsed = new URL(DEFAULT_DEV_PROXY_FALLBACK);
  }
  const basePath = parsed.pathname.replace(/\/+$/, '');

  return {
    '/api-kahuripan': {
      target: parsed.origin,
      changeOrigin: true,
      secure: false,
      rewrite: (path: string) => path.replace(/^\/api-kahuripan/, basePath),
    },
  };
}
