// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';
import { getUnverifyEligibility } from '../leaveApproval';
import { VerifikasiPengajuanPage } from '../../pages/VerifikasiPengajuanPage';
import { ApiTypedError, apiClient } from '../../lib/apiClient';
import * as menuService from '../../services/menuService';
import * as verifikasiService from '../../services/verifikasiService';
import { useAttendanceStore } from '../../stores/attendanceStore';
import { VerifikasiPengajuanItem } from '../../types/api';

vi.mock('@ionic/react', async () => {
  const actual = await vi.importActual<typeof import('@ionic/react')>('@ionic/react');
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen?: boolean; children?: React.ReactNode }) =>
      isOpen ? <div data-testid="ion-modal-mock">{children}</div> : null,
    IonAlert: ({
      isOpen,
      header,
      message,
    }: {
      isOpen?: boolean;
      header?: string;
      message?: string;
    }) =>
      isOpen ? (
        <div role="alertdialog" aria-label={header}>
          <div>{header}</div>
          <div>{message}</div>
        </div>
      ) : null,
    IonToast: ({ isOpen, message }: { isOpen?: boolean; message?: string }) =>
      isOpen ? <div role="status">{message}</div> : null,
  };
});

function makeItem(overrides: Partial<VerifikasiPengajuanItem> = {}): VerifikasiPengajuanItem {
  return {
    id: 501,
    pgw_id: 42,
    nup: '2024001',
    nama: 'Rina Marlina',
    jabatan: 'Staf Pelayanan',
    alasan: 'Cuti Tahunan',
    alasan_id: 14,
    alasan_ket: 'Cuti Tahunan',
    alasan_kode: 'CTI',
    keterangan: 'Pulang kampung',
    tanggal_pengajuan: '2026-12-10',
    tanggal_awal: '2026-12-14',
    tanggal_akhir: '2026-12-15',
    lampiran: 'https://cdn.example.com/lampiran/surat-cuti.jpg',
    approve_1: null,
    approve_1_dt: null,
    approve_1_user: null,
    approve_1_nama: null,
    approved_1: 'Menunggu Diproses SDM',
    approve_2: null,
    approve_2_dt: null,
    approve_2_user: null,
    approve_2_nama: null,
    approved_2: 'Menunggu Persetujuan Manajer',
    approve_3: null,
    approve_3_dt: null,
    approve_3_user: null,
    approve_3_nama: null,
    approved_3: 'Menunggu Persetujuan Asisten Manajer',
    catatan_1: null,
    catatan_2: null,
    catatan_3: null,
    status: 0,
    status_label: 'Menunggu',
    state_button: 0,
    butuh_asman: 1,
    approval_level: 3,
    pemohon_level: 4,
    is_final_rejected: 0,
    is_final_approved: 0,
    ...overrides,
  };
}

describe('VerifikasiPengajuanPage & verifikasiService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(useAttendanceStore.getState(), 'refreshNotificationsCount').mockResolvedValue(0);
    vi.spyOn(useAttendanceStore.getState(), 'refreshRulesOnly').mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
  });

  it('calls verifikasi endpoints and parses structured WAITING_ASMAN error in verifyPengajuan', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { done: [], undone: [makeItem()] },
    } as never);

    const listRes = await verifikasiService.fetchVerifikasiPengajuanList({
      period: '202600',
      searchNup: '2024001',
      alasanId: 14,
    });
    expect(getSpy).toHaveBeenCalledWith('/api/v3/mobile/verifikasi-absen-pengajuan/list', {
      params: {
        period: '202600',
        search_nup: '2024001',
        alasan_id: 14,
      },
    });
    expect(listRes.undone).toHaveLength(1);

    const axiosErr = new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: {} as never,
      data: {
        success: false,
        type: 'warning',
        reason: 'WAITING_ASMAN',
        message: 'Pengajuan belum disetujui Asisten Manajer.',
      },
    });
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce(axiosErr);

    await expect(verifikasiService.verifyPengajuan({ id: 501, catatan: 'OK' })).rejects.toMatchObject({
      name: 'ApiTypedError',
      reason: 'WAITING_ASMAN',
      type: 'warning',
      message: 'Pengajuan belum disetujui Asisten Manajer.',
    });
  });

  it('evaluates unverify eligibility strictly across Asman, Manager, and SDM locks', () => {
    expect(
      getUnverifyEligibility(
        makeItem({
          state_button: 1,
          approval_level: 3,
          approve_3: 1,
          approve_2: null,
          approve_1: null,
        })
      ).canUnverify
    ).toBe(true);

    const lockedAsman = getUnverifyEligibility(
      makeItem({
        state_button: 1,
        approval_level: 3,
        approve_3: 1,
        approve_2: 1,
        approve_1: null,
      })
    );
    expect(lockedAsman.canUnverify).toBe(false);
    expect(lockedAsman.lockedReason).toContain('Manajer');

    expect(
      getUnverifyEligibility(
        makeItem({
          state_button: 1,
          approval_level: 2,
          approve_2: 1,
          approve_1: null,
        })
      ).canUnverify
    ).toBe(true);

    const lockedManager = getUnverifyEligibility(
      makeItem({
        state_button: 1,
        approval_level: 2,
        approve_2: 1,
        approve_1: 1,
        is_final_approved: 1,
      })
    );
    expect(lockedManager.canUnverify).toBe(false);
  });

  it('renders undone/done tabs, all-year picker YYYY00, search filters, verify/reject/unverify and WAITING_ASMAN alert', async () => {
    vi.spyOn(menuService, 'fetchAlasanIzin').mockResolvedValue([
      { alasan_id: 14, label: 'Cuti Tahunan', is_potong_cuti: 1 },
    ]);

    const undoneItem = makeItem({
      id: 601,
      butuh_asman: 0,
      approval_level: 2,
      approved_3: 'Asisten Manajer berhalangan - langsung ke Manajer',
    });
    const doneItem = makeItem({
      id: 602,
      nama: 'Dedi Kusuma',
      nup: '2024099',
      status: 1,
      status_label: 'Menunggu',
      state_button: 1,
      approval_level: 3,
      approve_3: 1,
      approve_3_dt: '11 Des 2026',
      approve_3_user: 'Asman A',
      approved_3: 'Disetujui Asisten Manajer oleh Asman A pada 11 Des 2026',
    });

    const listSpy = vi
      .spyOn(verifikasiService, 'fetchVerifikasiPengajuanList')
      .mockResolvedValue({ undone: [undoneItem], done: [doneItem] });

    const verifySpy = vi
      .spyOn(verifikasiService, 'verifyPengajuan')
      .mockRejectedValueOnce(
        new ApiTypedError({
          reason: 'WAITING_ASMAN',
          type: 'warning',
          message: 'Menunggu persetujuan Asisten Manajer terlebih dahulu.',
        })
      )
      .mockResolvedValueOnce({ message: 'Berhasil diverifikasi' });

    const rejectSpy = vi
      .spyOn(verifikasiService, 'rejectPengajuan')
      .mockResolvedValueOnce({ message: 'Pengajuan berhasil ditolak' });

    const unverifySpy = vi
      .spyOn(verifikasiService, 'unverifyPengajuan')
      .mockResolvedValueOnce({ message: 'Berhasil dibatalkan' });

    const { getByText, getByPlaceholderText, getByRole, getByLabelText } = render(
      <MemoryRouter>
        <VerifikasiPengajuanPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getByText('Rina Marlina')).toBeTruthy();
      expect(
        getByText('Dapat langsung diputuskan Manajer (Asisten Manajer tidak wajib / berhalangan).')
      ).toBeTruthy();
    });

    // Period picker supports All Year (YYYY00)
    fireEvent.click(getByLabelText('Pilih periode verifikasi'));
    fireEvent.click(getByText('Semua Bulan (Tahun Ini)'));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          period: expect.stringMatching(/^\d{4}00$/),
        })
      );
    });

    // Numeric search sends searchNup after debounce
    fireEvent.change(getByPlaceholderText('Cari Nama pegawai atau NUP...'), {
      target: { value: '2024001' },
    });
    await waitFor(
      () => {
        expect(listSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            searchNup: '2024001',
          })
        );
      },
      { timeout: 1500 }
    );

    // Click Setujui -> shows WAITING_ASMAN typed alert on first attempt
    fireEvent.click(getByText('Setujui'));
    fireEvent.change(getByLabelText('Catatan Verifikasi (Opsional)'), {
      target: { value: 'Silakan ambil cuti' },
    });
    fireEvent.click(getByText('Ya, Setujui'));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith({ id: 601, catatan: 'Silakan ambil cuti' });
      expect(getByRole('alertdialog').textContent).toContain('Menunggu Persetujuan Asisten Manajer');
    });

    // Click Tolak -> opens final warning modal & sends reject
    fireEvent.click(getByText('Tolak'));
    expect(getByText(/bersifat/i)).toBeTruthy();
    fireEvent.change(getByLabelText('Catatan / Alasan Penolakan (Disarankan)'), {
      target: { value: 'Jadwal bentrok' },
    });
    fireEvent.click(getByText('Ya, Tolak'));
    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledWith({ id: 601, catatan: 'Jadwal bentrok' });
    });

    // Switch to Selesai tab and click Batalkan Keputusan
    fireEvent.click(getByText('Selesai'));
    await waitFor(() => {
      expect(getByText('Dedi Kusuma')).toBeTruthy();
      expect(getByText('Batalkan Keputusan')).toBeTruthy();
    });

    fireEvent.click(getByText('Batalkan Keputusan'));
    fireEvent.click(getByText('Ya, Batalkan'));

    await waitFor(() => {
      expect(unverifySpy).toHaveBeenCalledWith({ id: 602 });
    });
  });
});
