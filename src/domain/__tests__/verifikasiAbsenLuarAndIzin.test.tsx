// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttendanceDetailSheet } from '../../components/AttendanceDetailSheet';
import { resolveAttendanceStatusBadge } from '../attendanceStatusVisual';
import { IzinAbsenLuarPage } from '../../pages/IzinAbsenLuarPage';
import { VerifikasiAbsenLemburPage } from '../../pages/VerifikasiAbsenLemburPage';
import { VerifikasiAbsenLuarPage } from '../../pages/VerifikasiAbsenLuarPage';
import * as verifikasiService from '../../services/verifikasiService';
import { useAttendanceStore } from '../../stores/attendanceStore';
import {
  IzinAbsenLuarItem,
  VerifikasiAbsenLemburItem,
  VerifikasiAbsenLuarItem,
} from '../../types/api';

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
      buttons,
    }: {
      isOpen?: boolean;
      header?: string;
      message?: string;
      buttons?: Array<{ text: string; handler?: () => void }>;
    }) =>
      isOpen ? (
        <div role="alertdialog" aria-label={header}>
          <div>{header}</div>
          <div>{message}</div>
          {buttons?.map((btn) => (
            <button key={btn.text} type="button" onClick={() => btn.handler?.()}>
              {btn.text}
            </button>
          ))}
        </div>
      ) : null,
    IonToast: ({ isOpen, message }: { isOpen?: boolean; message?: string }) =>
      isOpen ? <div role="status">{message}</div> : null,
  };
});

function makeLuarItem(overrides: Partial<VerifikasiAbsenLuarItem> = {}): VerifikasiAbsenLuarItem {
  return {
    id: 101,
    id_absensi: 101,
    pgw_id: 21,
    name: 'Andi Saputra',
    nup: '198801',
    jabatan: 'Staf Distribusi',
    sumber: 'reguler',
    reason: 'NORMAL',
    time: '07:45:00',
    time_out: '16:15:00',
    date: '13 Des 2026',
    is_lokasi_masuk: 0,
    is_lokasi_pulang: 0,
    is_approve: 0,
    is_rejected: 0,
    status: 'Menunggu Verifikasi',
    ket_absen: 'Tugas lapangan wilayah selatan',
    latitude: '-6.481',
    longitude: '106.822',
    photo: 'https://cdn.example.com/wajah-in.jpg',
    photo_location: 'https://cdn.example.com/lokasi-in.jpg',
    photo_letter: 'https://cdn.example.com/surat-in.jpg',
    photo_out: 'https://cdn.example.com/wajah-out.jpg',
    photo_location_out: 'https://cdn.example.com/lokasi-out.jpg',
    photo_letter_out: 'https://cdn.example.com/surat-out.jpg',
    ...overrides,
  };
}

function makeLemburItem(overrides: Partial<VerifikasiAbsenLemburItem> = {}): VerifikasiAbsenLemburItem {
  return {
    id: 201,
    pgw_id: 31,
    name: 'Siti Rahma (Teknisi - 199002)',
    nama_pegawai: 'Siti Rahma',
    nup: '199002',
    jabatan: 'Teknisi',
    date: '13 Des 2026',
    time: '18:05:00',
    time_out: '21:10:00',
    reason: 'NORMAL',
    description: 'Perbaikan pipa utama',
    approved_1: 'Menunggu verifikasi atasan',
    is_approve: 0,
    is_rejected: 0,
    is_lokasi_masuk: 0,
    is_lokasi_pulang: 1,
    is_outside: true,
    status: 'Menunggu Verifikasi',
    photo: 'https://cdn.example.com/lembur-wajah.jpg',
    photo_location: 'https://cdn.example.com/lembur-lokasi.jpg',
    photo_letter: 'https://cdn.example.com/lembur-surat.jpg',
    ...overrides,
  };
}

function makeIzinLuarItem(overrides: Partial<IzinAbsenLuarItem> = {}): IzinAbsenLuarItem {
  return {
    pgw_id: 501,
    nup: '202001',
    nama: 'Budi Santoso',
    jabatan: 'Pelaksana Lapangan',
    dept_name: 'Operasional',
    penempatan: 'Cabang Cibinong',
    dasar: 1,
    efektif: 1,
    sumber: 'ATURAN',
    rule_id: 77,
    rule_nilai: 1,
    berlaku_mulai: '2026-12-13',
    berlaku_sampai: '2026-12-20',
    alasan: 'Tugas penagihan lapangan',
    efektif_istirahat: 1,
    sumber_istirahat: 'DASAR',
    can_manage: true,
    alasan_tidak_bisa_ubah: null,
    sumber_wewenang: 'DEFINITIF',
    ...overrides,
  };
}

describe('VerifikasiAbsenLuarPage, VerifikasiAbsenLemburPage, IzinAbsenLuarPage, and rejected badges', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(useAttendanceStore.getState(), 'refreshNotificationsCount').mockResolvedValue(0);
    vi.spyOn(useAttendanceStore.getState(), 'refreshRulesOnly').mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
  });

  it('renders VerifikasiAbsenLuarPage with 3 photos and supports Tolak (Absen Tidak Sah) with note & Unverify', async () => {
    vi.spyOn(verifikasiService, 'fetchVerifikasiAbsenLuarList').mockResolvedValue({
      undone: [makeLuarItem()],
      done: [makeLuarItem({ id: 102, name: 'Dewi', is_approve: 1, status: 'Disetujui' })],
      rejected: [
        makeLuarItem({
          id: 103,
          name: 'Eko',
          is_rejected: 1,
          status: 'Ditolak (Absen Tidak Sah)',
          catatan_verifikasi: 'Surat tidak terlihat',
        }),
      ],
    });
    const rejectSpy = vi
      .spyOn(verifikasiService, 'rejectVerifikasiAbsenLuar')
      .mockResolvedValue({ message: 'Presensi luar ditolak dan ditandai tidak sah' });
    const unverifySpy = vi
      .spyOn(verifikasiService, 'unverifyVerifikasiAbsenLuar')
      .mockResolvedValue({ message: 'Dibatalkan' });

    const { container, getByLabelText, getByText } = render(
      <MemoryRouter>
        <VerifikasiAbsenLuarPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(container.textContent).toContain('Andi Saputra');
    });
    expect(container.textContent).toContain('Foto Wajah');
    expect(container.textContent).toContain('Foto Lokasi');
    expect(container.textContent).toContain('Foto Surat');

    // Open reject modal
    fireEvent.click(getByText('Tolak (Tidak Sah)'));
    const noteInput = getByLabelText(/Catatan \/ Alasan Penolakan/i) as HTMLTextAreaElement;
    fireEvent.change(noteInput, { target: { value: 'Surat tugas kosong' } });
    fireEvent.click(getByText('Ya, Tolak'));

    await waitFor(() => {
      expect(rejectSpy).toHaveBeenCalledWith({
        id: 101,
        sumber: 'reguler',
        catatan: 'Surat tugas kosong',
      });
    });

    // Switch to Ditolak tab and click Batalkan Verifikasi
    fireEvent.click(getByText('Ditolak'));
    await waitFor(() => {
      expect(container.textContent).toContain('Eko');
      expect(container.textContent).toContain('Surat tidak terlihat');
    });

    fireEvent.click(getByText('Batalkan Verifikasi'));
    fireEvent.click(getByText('Ya, Batalkan'));

    await waitFor(() => {
      expect(unverifySpy).toHaveBeenCalledWith({
        id: 103,
        sumber: 'reguler',
      });
    });
  });

  it('filters inside vs outside overtime in VerifikasiAbsenLemburPage and approves entries', async () => {
    vi.spyOn(verifikasiService, 'fetchVerifikasiAbsenLemburList').mockResolvedValue({
      list: [],
      undone: [
        makeLemburItem({ id: 201, nama_pegawai: 'Siti Rahma', is_outside: true }),
        makeLemburItem({
          id: 202,
          nama_pegawai: 'Agus Dalam',
          is_outside: false,
          is_lokasi_masuk: 1,
          is_lokasi_pulang: 1,
        }),
      ],
      done: [],
      rejected: [],
      is_lembur_wajib_verifikasi: true,
    });
    const approveSpy = vi
      .spyOn(verifikasiService, 'approveVerifikasiAbsenLembur')
      .mockResolvedValue({ message: 'Presensi lembur berhasil disetujui' });

    const { container, getByRole, getByText } = render(
      <MemoryRouter>
        <VerifikasiAbsenLemburPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(container.textContent).toContain('Siti Rahma');
      expect(container.textContent).toContain('Agus Dalam');
    });

    fireEvent.click(getByRole('button', { name: 'Dalam Kantor' }));
    expect(container.textContent).toContain('Agus Dalam');
    expect(container.textContent).not.toContain('Siti Rahma');

    fireEvent.click(getByRole('button', { name: 'Luar Kantor' }));
    expect(container.textContent).toContain('Siti Rahma');
    expect(container.textContent).not.toContain('Agus Dalam');

    fireEvent.click(getByText('Setujui'));
    fireEvent.click(getByText('Ya, Setujui'));

    await waitFor(() => {
      expect(approveSpy).toHaveBeenCalledWith({
        id: 201,
        catatan: '',
      });
    });
  });

  it('locks non-SDM edits in IzinAbsenLuarPage when can_manage=false and submits rule updates when allowed', async () => {
    vi.spyOn(verifikasiService, 'fetchIzinAbsenLuarList').mockResolvedValue({
      is_sdm: false,
      can_grant_master_sdm: false,
      items: [
        makeIzinLuarItem({
          pgw_id: 500,
          nama: 'Pegawai Terkunci',
          dasar: 0,
          efektif: 0,
          sumber: 'DASAR',
          rule_id: null,
          can_manage: false,
          alasan_tidak_bisa_ubah: 'Izin dasar absen luar di SDM masih nonaktif (0).',
        }),
        makeIzinLuarItem({ pgw_id: 501, nama: 'Budi Santoso', can_manage: true }),
      ],
    });
    const setSpy = vi.spyOn(verifikasiService, 'setIzinAbsenLuarRule').mockResolvedValue({
      status: 1,
      success: true,
      pesan: 'Aturan berhasil disimpan',
      rule_id: 88,
    });
    const batalSpy = vi.spyOn(verifikasiService, 'batalIzinAbsenLuarRule').mockResolvedValue({
      status: 1,
      success: true,
      pesan: 'Rule dibatalkan',
    });

    const { container, getAllByText, getByLabelText, getByText } = render(
      <MemoryRouter>
        <IzinAbsenLuarPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(container.textContent).toContain('Pegawai Terkunci');
      expect(container.textContent).toContain('Budi Santoso');
    });

    expect(container.textContent).toContain('Izin dasar absen luar di SDM masih nonaktif (0).');
    // Only Budi Santoso gets "Atur Izin Luar" button (1 button, not 2)
    const editButtons = getAllByText('Atur Izin Luar');
    expect(editButtons).toHaveLength(1);

    fireEvent.click(editButtons[0]);
    fireEvent.click(getByText('Khusus Istirahat'));
    fireEvent.change(getByLabelText(/Alasan \/ Keterangan/i), {
      target: { value: 'Tugas lapangan sore' },
    });
    fireEvent.click(getByText('Simpan Aturan'));

    await waitFor(() => {
      expect(setSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          pgw_id: 501,
          jenis: 'ISTIRAHAT',
          alasan: 'Tugas lapangan sore',
        })
      );
    });

    fireEvent.click(getByText('Batalkan Rule'));
    fireEvent.click(getByText('Ya, Batalkan'));
    await waitFor(() => {
      expect(batalSpy).toHaveBeenCalledWith({ rule_id: 77 });
    });
  });

  it('resolves rejected (Absen Tidak Sah) and pending badges consistently and shows catatan_verifikasi in AttendanceDetailSheet', () => {
    const rejectedBadge = resolveAttendanceStatusBadge({
      status: 'Ditolak (Absen Tidak Sah)',
      color: 'EB5757',
      isRejected: 1,
    });
    expect(rejectedBadge.isRejected).toBe(true);
    expect(rejectedBadge.color).toBe('#B91C1C');

    const pendingBadge = resolveAttendanceStatusBadge({
      status: 'Menunggu Verifikasi',
      color: 'F2994A',
      isApprove: 0,
    });
    expect(pendingBadge.isPendingVerification).toBe(true);
    expect(pendingBadge.color).toBe('#B45309');

    const { container } = render(
      <AttendanceDetailSheet
        detail={{
          kind: 'ABSEN',
          item: {
            date: '13 Des 2026',
            status: 'Ditolak (Absen Tidak Sah)',
            color: 'EB5757',
            is_rejected: 1,
            catatan_verifikasi: 'Lokasi di luar area tugas',
            inpresent: '07:45:00',
            outpresent: '16:00:00',
            inphoto: '',
            outphoto: '',
          },
        }}
        onDismiss={() => {}}
        onPreviewPhoto={() => {}}
      />
    );

    expect(container.textContent).toContain('Ditolak (Absen Tidak Sah)');
    expect(container.textContent).toContain('Lokasi di luar area tugas');
  });
});
