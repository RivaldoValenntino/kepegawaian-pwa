// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineStatusBanner } from '../../components/OfflineStatusBanner';
import { PwaInstallPopup } from '../../components/PwaInstallBanner';
import { AkunPage } from '../../pages/AkunPage';
import { useAttendanceStore } from '../../stores/attendanceStore';
import {
  BeforeInstallPromptEvent,
  initPwaListeners,
  usePwaStore,
} from '../../stores/pwaStore';

vi.mock('@ionic/react', async () => {
  const actual = await vi.importActual<typeof import('@ionic/react')>('@ionic/react');
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen?: boolean; children?: React.ReactNode }) =>
      isOpen ? <div data-testid="ion-modal-mock">{children}</div> : null,
    IonToast: ({ isOpen, message }: { isOpen?: boolean; message?: string }) =>
      isOpen ? <div role="status">{message}</div> : null,
    useIonViewWillEnter: () => undefined,
  };
});

describe('PWA Install Pop-up, Offline, Update Lifecycle, and Akun Guide', () => {
  let cleanupListeners: (() => void) | null = null;

  beforeEach(() => {
    window.sessionStorage.clear();
    usePwaStore.getState().resetForTests();
    cleanupListeners = initPwaListeners();
  });

  afterEach(() => {
    cleanup();
    cleanupListeners?.();
    cleanupListeners = null;
    vi.restoreAllMocks();
  });

  it('captures beforeinstallprompt globally and triggers native install prompt inside PwaInstallPopup', async () => {
    const promptMock = vi.fn().mockResolvedValue(undefined);
    const installEvent = new Event('beforeinstallprompt', {
      cancelable: true,
    }) as BeforeInstallPromptEvent;
    installEvent.prompt = promptMock;
    installEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });

    act(() => {
      window.dispatchEvent(installEvent);
    });

    expect(installEvent.defaultPrevented).toBe(true);
    expect(usePwaStore.getState().deferredPrompt).toBe(installEvent);

    const onOutcome = vi.fn();
    const { getByText, queryByText } = render(<PwaInstallPopup onOutcome={onOutcome} />);

    expect(getByText('Pasang Aplikasi SITAMPAN')).toBeTruthy();

    fireEvent.click(getByText('Pasang Sekarang'));

    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
      expect(onOutcome).toHaveBeenCalledWith('accepted');
      expect(usePwaStore.getState().isInstalled).toBe(true);
    });

    // Pop-up disappears cleanly once installed
    expect(queryByText('Pasang Aplikasi SITAMPAN')).toBeNull();
  });

  it('shows PwaInstallPopup once per session and stays closed for the session when dismissed', () => {
    const { getByText, queryByText } = render(<PwaInstallPopup />);

    expect(getByText('Pasang Aplikasi SITAMPAN')).toBeTruthy();
    expect(getByText(/Android \/ Chrome \/ Edge \/ Brave/i)).toBeTruthy();

    fireEvent.click(getByText('Nanti Saja'));

    expect(usePwaStore.getState().installBannerDismissed).toBe(true);
    expect(window.sessionStorage.getItem('tk_pwa_install_banner_dismissed')).toBe('1');
    expect(queryByText('Pasang Aplikasi SITAMPAN')).toBeNull();

    // Re-mounting within same session stays dismissed
    cleanup();
    const rerendered = render(<PwaInstallPopup />);
    expect(rerendered.queryByText('Pasang Aplikasi SITAMPAN')).toBeNull();
  });

  it('displays Safari iOS Add to Home Screen guide inside PwaInstallPopup when on iOS', () => {
    act(() => {
      usePwaStore.setState({ isIosDevice: true, isInstalled: false, deferredPrompt: null });
    });

    const { getByText } = render(<PwaInstallPopup />);
    expect(getByText(/Panduan iPhone \/ iPad \(Safari\)/i)).toBeTruthy();
    expect(getByText(/Tambah ke Layar Utama/i)).toBeTruthy();
  });

  it('toggles OfflineStatusBanner cleanly on window offline/online events', () => {
    const { queryByRole, getByText } = render(<OfflineStatusBanner />);
    expect(queryByRole('status')).toBeNull();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(usePwaStore.getState().isOnline).toBe(false);
    expect(getByText(/Anda sedang offline/i)).toBeTruthy();

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(usePwaStore.getState().isOnline).toBe(true);
    expect(queryByRole('status')).toBeNull();
  });

  it('stores and invokes SW update handler on applyUpdate', async () => {
    const reloadSwMock = vi.fn().mockResolvedValue(undefined);
    act(() => {
      usePwaStore.getState().setNeedRefresh(reloadSwMock);
    });

    expect(usePwaStore.getState().needRefresh).toBe(true);

    await act(async () => {
      await usePwaStore.getState().applyUpdate();
    });

    expect(reloadSwMock).toHaveBeenCalledTimes(1);
    expect(usePwaStore.getState().needRefresh).toBe(false);
  });

  it('always provides complete PWA install guide in AkunPage settings even after popup is dismissed', async () => {
    vi.spyOn(useAttendanceStore.getState(), 'refreshInfoOnly').mockResolvedValue(undefined as never);
    act(() => {
      usePwaStore.getState().dismissInstallBanner();
    });

    const { getByText } = render(
      <MemoryRouter>
        <AkunPage />
      </MemoryRouter>
    );

    expect(getByText('Pasang Aplikasi & Panduan PWA')).toBeTruthy();
    fireEvent.click(getByText('Pasang Aplikasi & Panduan PWA'));

    await waitFor(() => {
      expect(getByText('Panduan Pasang SITAMPAN')).toBeTruthy();
      expect(getByText(/Panduan iPhone \/ iPad \(Safari\)/i)).toBeTruthy();
      expect(getByText(/Panduan Android \/ Chrome \/ Edge \/ Brave/i)).toBeTruthy();
    });
  });
});
