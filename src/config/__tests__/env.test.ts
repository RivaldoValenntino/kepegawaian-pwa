// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildDevApiProxy } from '../proxy';

describe('Environment mode URL and Vite dev proxy configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    window.localStorage.clear();
  });

  it('builds dynamic Vite dev proxy rules for localhost and live staging URLs', () => {
    const localProxy = buildDevApiProxy('http://localhost/kepegawaian-api-kahuripan');
    expect(localProxy['/api-kahuripan'].target).toBe('http://localhost');
    expect(localProxy['/api-kahuripan'].rewrite('/api-kahuripan/api/v3/pwa/login')).toBe(
      '/kepegawaian-api-kahuripan/api/v3/pwa/login'
    );

    const liveProxy = buildDevApiProxy('https://kahuripan.dev.erpsystempdam.com/kepegawaian-api/');
    expect(liveProxy['/api-kahuripan'].target).toBe('https://kahuripan.dev.erpsystempdam.com');
    expect(liveProxy['/api-kahuripan'].changeOrigin).toBe(true);
    expect(liveProxy['/api-kahuripan'].secure).toBe(false);
    expect(liveProxy['/api-kahuripan'].rewrite('/api-kahuripan/api/v3/pwa/login')).toBe(
      '/kepegawaian-api/api/v3/pwa/login'
    );
  });

  it('uses /api-kahuripan when VITE_USE_DEV_PROXY=true in dev and direct URL when false or overridden', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost/kepegawaian-api-kahuripan');
    vi.stubEnv('VITE_USE_DEV_PROXY', 'true');
    vi.resetModules();

    const devEnv = await import('../env');
    expect(devEnv.getDefaultBaseUrl()).toBe('http://localhost/kepegawaian-api-kahuripan');
    expect(devEnv.resolveApiBaseUrl()).toBe('/api-kahuripan');

    devEnv.setConfiguredBaseUrl('https://kahuripan.dev.erpsystempdam.com/kepegawaian-api/');
    expect(devEnv.resolveApiBaseUrl()).toBe('https://kahuripan.dev.erpsystempdam.com/kepegawaian-api');

    devEnv.resetConfiguredBaseUrl();
    expect(devEnv.resolveApiBaseUrl()).toBe('/api-kahuripan');

    vi.stubEnv('VITE_API_BASE_URL', 'https://kahuripan.dev.erpsystempdam.com/kepegawaian-api');
    vi.stubEnv('VITE_USE_DEV_PROXY', 'false');
    vi.resetModules();

    const prodEnv = await import('../env');
    expect(prodEnv.getDefaultBaseUrl()).toBe('https://kahuripan.dev.erpsystempdam.com/kepegawaian-api');
    expect(prodEnv.resolveApiBaseUrl()).toBe('https://kahuripan.dev.erpsystempdam.com/kepegawaian-api');
  });

  it('attaches X-Device-* web headers globally on apiClient requests', async () => {
    const { getOrCreateWebDeviceId } = await import('../device');
    const { apiClient } = await import('../../lib/apiClient');

    const deviceId = getOrCreateWebDeviceId();
    expect(deviceId.startsWith('PWA-')).toBe(true);

    let capturedHeaders: Record<string, unknown> = {};
    const response = await apiClient.get('/api/v3/presensi/peraturan', {
      adapter: async (config) => {
        capturedHeaders =
          typeof config.headers?.toJSON === 'function'
            ? config.headers.toJSON()
            : { ...(config.headers as Record<string, unknown>) };
        return {
          data: { status: 200, message: 'ok', data: { is_shift: 0, locations: [] } },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      },
    });

    expect(response.status).toBe(200);
    expect(capturedHeaders['X-Device-Id']).toBe(deviceId);
    expect(capturedHeaders['X-Device-Platform']).toBe('web');
    expect(capturedHeaders['X-Device-Brand']).toEqual(expect.any(String));
    expect(capturedHeaders['X-Device-Model']).toEqual(expect.any(String));
    expect(capturedHeaders['X-Device-OS']).toEqual(expect.any(String));
    expect(capturedHeaders['X-App-Version']).toEqual(expect.any(String));
  });
});
