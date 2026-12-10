// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotificationPermissionBanner } from '../../components/NotificationPermissionBanner';
import { getFirebaseWebConfig, isFirebaseWebPushConfigured } from '../../config/firebase';
import { apiClient } from '../../lib/apiClient';
import {
  clearNotificationBannerDismissed,
  dismissNotificationBanner,
  getBrowserNotificationPermission,
  getOrCreateWebDeviceId,
  getStoredFcmToken,
  isNotificationBannerDismissed,
  requestNotificationPermissionAndSync,
  saveStoredFcmToken,
  syncFcmTokenWithServer,
} from '../fcmService';

describe('FCM configuration and notification permission service', () => {
  const originalNotification = window.Notification;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    cleanup();
    window.localStorage.clear();
    window.sessionStorage.clear();
    if (originalNotification) {
      Object.defineProperty(window, 'Notification', {
        configurable: true,
        value: originalNotification,
      });
    } else {
      // @ts-expect-error cleanup test property
      delete window.Notification;
    }
  });

  it('uses sitampan-v2-kahuripan defaults and allows appId without requiring vapidKey', () => {
    vi.stubEnv('VITE_FIREBASE_APP_ID', '');
    vi.stubEnv('VITE_FIREBASE_VAPID_KEY', '');
    const cfg = getFirebaseWebConfig();
    expect(cfg.projectId).toBe('sitampan-v2-kahuripan');
    expect(cfg.messagingSenderId).toBe('1049429956672');
    expect(cfg.storageBucket).toBe('sitampan-v2-kahuripan.firebasestorage.app');
    expect(isFirebaseWebPushConfigured()).toBe(false);

    vi.stubEnv('VITE_FIREBASE_APP_ID', '1:1049429956672:android:d8cc7717f96b441a0067a5');
    expect(isFirebaseWebPushConfigured()).toBe(true);
  });

  it('generates and persists a stable web device ID and FCM token locally', () => {
    const first = getOrCreateWebDeviceId();
    const second = getOrCreateWebDeviceId();
    expect(first).toMatch(/^PWA-/);
    expect(second).toBe(first);

    expect(getStoredFcmToken()).toBeNull();
    saveStoredFcmToken('  fcm-sample-token-123  ');
    expect(getStoredFcmToken()).toBe('fcm-sample-token-123');
  });

  it('stores notification banner dismissal per session only (re-prompts next session)', () => {
    expect(isNotificationBannerDismissed()).toBe(false);
    dismissNotificationBanner();
    expect(isNotificationBannerDismissed()).toBe(true);
    expect(window.localStorage.getItem('tk_pwa_notif_banner_dismissed')).toBeNull();

    clearNotificationBannerDismissed();
    expect(isNotificationBannerDismissed()).toBe(false);
  });

  it('handles unsupported and denied browser Notification permissions safely', async () => {
    // @ts-expect-error test unsupported environment
    delete window.Notification;
    expect(getBrowserNotificationPermission()).toBe('unsupported');
    const unsupportedRes = await requestNotificationPermissionAndSync({ isAuthenticated: true });
    expect(unsupportedRes.permission).toBe('unsupported');
    expect(unsupportedRes.reason).toBe('unsupported');
    expect(unsupportedRes.syncedToServer).toBe(false);

    const reqMock = vi.fn().mockResolvedValue('denied');
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        permission: 'default',
        requestPermission: reqMock,
      },
    });
    const deniedRes = await requestNotificationPermissionAndSync({ isAuthenticated: true });
    expect(reqMock).toHaveBeenCalledTimes(1);
    expect(deniedRes.permission).toBe('denied');
    expect(deniedRes.reason).toBe('permission_denied');
    expect(deniedRes.syncedToServer).toBe(false);
  });

  it('handles granted permission gracefully when VITE_FIREBASE_APP_ID is empty', async () => {
    vi.stubEnv('VITE_FIREBASE_APP_ID', '');
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        permission: 'granted',
        requestPermission: vi.fn().mockResolvedValue('granted'),
      },
    });

    const res = await requestNotificationPermissionAndSync({ isAuthenticated: true });
    expect(res.permission).toBe('granted');
    expect(res.syncedToServer).toBe(false);
    expect(res.reason).toBeTruthy();
  });

  it('syncs FCM token to /api/v3/presensi/sync-token with web device headers', async () => {
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: { code: 200, status: true } });

    const ok = await syncFcmTokenWithServer('web-fcm-token-xyz');
    expect(ok).toBe(true);

    const deviceId = getOrCreateWebDeviceId();
    expect(postSpy).toHaveBeenCalledWith(
      '/api/v3/presensi/sync-token',
      expect.objectContaining({
        fcm_token: 'web-fcm-token-xyz',
        device_token: 'web-fcm-token-xyz',
        device_id: deviceId,
        platform: 'web',
      }),
      expect.objectContaining({
        headers: expect.objectContaining({
          'X-Device-Id': deviceId,
          'X-Device-Platform': 'web',
          'X-Device-Brand': expect.any(String),
          'X-Device-Model': expect.any(String),
          'X-Device-OS': expect.any(String),
          'X-App-Version': expect.any(String),
        }),
      })
    );
  });

  it('renders sticky closable NotificationPermissionBanner for default & denied and hides when granted', () => {
    const onEnable = vi.fn();
    const onDismiss = vi.fn();

    const defaultView = render(
      React.createElement(NotificationPermissionBanner, {
        permission: 'default',
        onEnable,
        onDismiss,
      })
    );
    expect(defaultView.container.textContent).toContain('Nyalakan Notifikasi Presensi');
    fireEvent.click(defaultView.getByText('Nyalakan Sekarang'));
    expect(onEnable).toHaveBeenCalledTimes(1);
    fireEvent.click(defaultView.getByLabelText('Tutup banner notifikasi'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    cleanup();

    const deniedView = render(
      React.createElement(NotificationPermissionBanner, {
        permission: 'denied',
        onEnable,
        onDismiss,
      })
    );
    expect(deniedView.container.textContent).toContain('Notifikasi Masih Diblokir Browser');
    fireEvent.click(deniedView.getByText('Aktifkan / Panduan'));
    expect(deniedView.container.textContent).toContain('Periksa Ulang Izin');
    cleanup();

    const grantedView = render(
      React.createElement(NotificationPermissionBanner, {
        permission: 'granted',
        onEnable,
        onDismiss,
      })
    );
    expect(grantedView.container.innerHTML).toBe('');
  });
});
