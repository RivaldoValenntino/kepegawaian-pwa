import axios, { AxiosError, AxiosInstance } from 'axios';
import { buildWebDeviceHeaders } from '../config/device';
import { resolveApiBaseUrl } from '../config/env';
import { ApiErrorTone, StructuredApiError } from '../types/api';

let onUnauthorizedCallback: (() => void) | null = null;
let tokenProvider: (() => string | null) | null = null;

export function configureApiClientAuth(opts: {
  getToken: () => string | null;
  onUnauthorized: () => void;
}): void {
  tokenProvider = opts.getToken;
  onUnauthorizedCallback = opts.onUnauthorized;
}

export const apiClient: AxiosInstance = axios.create({
  timeout: 30000,
  headers: {
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  config.baseURL = resolveApiBaseUrl();
  const token = tokenProvider ? tokenProvider() : null;
  if (token) {
    config.headers.set('token', token);
  }
  const deviceHeaders = buildWebDeviceHeaders();
  Object.entries(deviceHeaders).forEach(([key, value]) => {
    if (!config.headers.has(key)) {
      config.headers.set(key, value);
    }
  });
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; error?: string }>) => {
    const status = error.response?.status;
    if (status === 401 && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    return Promise.reject(error);
  }
);

export function extractApiErrorMessage(err: unknown, fallback = 'Terjadi kesalahan pada server.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; error?: string } | string | undefined;
    if (typeof data === 'string' && data.trim()) {
      return data.trim();
    }
    if (data && typeof data === 'object') {
      if (typeof data.message === 'string' && data.message.trim()) {
        return data.message.trim();
      }
      if (typeof data.error === 'string' && data.error.trim()) {
        return data.error.trim();
      }
    }
    if (err.code === 'ECONNABORTED') {
      return 'Koneksi timeout. Periksa jaringan Anda lalu coba lagi.';
    }
    if (!err.response) {
      return 'Tidak dapat terhubung ke server API. Periksa koneksi atau pengaturan URL server.';
    }
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return fallback;
}

/**
 * Typed API error preserving structured `reason` and severity `type` from backend responses.
 */
export class ApiTypedError extends Error {
  readonly reason?: string;
  readonly type?: ApiErrorTone;
  readonly statusCode?: number;

  constructor(detail: StructuredApiError) {
    super(detail.message);
    this.name = 'ApiTypedError';
    this.reason = detail.reason;
    this.type = detail.type;
    this.statusCode = detail.statusCode;
  }
}

export function extractStructuredApiError(
  err: unknown,
  fallback = 'Terjadi kesalahan pada server.'
): StructuredApiError {
  if (err instanceof ApiTypedError) {
    return {
      message: err.message || fallback,
      reason: err.reason,
      type: err.type,
      statusCode: err.statusCode,
    };
  }

  const message = extractApiErrorMessage(err, fallback);
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { reason?: string; type?: string } | undefined;
    const rawType = typeof data?.type === 'string' ? data.type.trim().toLowerCase() : undefined;
    const type: ApiErrorTone | undefined =
      rawType === 'warning' || rawType === 'info' || rawType === 'error' ? rawType : undefined;
    const reason =
      typeof data?.reason === 'string' && data.reason.trim() ? data.reason.trim() : undefined;
    return {
      message,
      reason,
      type,
      statusCode: err.response?.status,
    };
  }

  return { message };
}
