// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardRekapSection } from '../../components/DashboardRekapSection';
import { HeroHeader } from '../../components/HeroHeader';
import { HeaderShiftResolution } from '../attendanceEvaluator';
import { RekapKehadiranData } from '../../types/api';

vi.mock('@ionic/react', async () => {
  const actual = await vi.importActual<typeof import('@ionic/react')>('@ionic/react');
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen?: boolean; children?: React.ReactNode }) =>
      isOpen ? <div data-testid="rekap-detail-modal">{children}</div> : null,
    IonContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  };
});

const makeRekapSample = (): RekapKehadiranData => ({
  hadir: 10,
  izin: 3,
  tidak_hadir: 0,
  tgl_awal: '01 Desember 2026',
  tgl_akhir: '31 Desember 2026',
  periode_label: '01 Desember 2026 s/d 31 Desember 2026',
  hadir_items: [
    {
      date: '08 Desember 2026',
      raw_date: '2026-12-08',
      status: 'Pulang Cpt',
      inpresent: '06:54:31',
      outpresent: '-',
    },
    {
      date: '03 Desember 2026',
      raw_date: '2026-12-03',
      status: 'Hadir',
      inpresent: '07:14:08',
      outpresent: '16:16:25',
    },
  ],
  izin_items: [
    {
      date: '05 Desember 2026',
      raw_date: '2026-12-05',
      status: 'Izin',
      description: 'Cuti Tahunan - Disetujui',
    },
  ],
  tidak_hadir_items: [],
});

describe('DashboardRekapSection & HeroHeader Notification Bell UI', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Rekap Bulan Ini counts, percentage pill, and opens detail modal on tap', () => {
    const onNavigate = vi.fn();
    const { getByText, queryByTestId } = render(
      <DashboardRekapSection rekap={makeRekapSample()} onNavigate={onNavigate} />
    );

    expect(getByText('Rekap Bulan Ini')).toBeTruthy();
    expect(getByText('77% Kehadiran')).toBeTruthy();
    expect(getByText('10')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();
    expect(getByText('0')).toBeTruthy();
    expect(queryByTestId('rekap-detail-modal')).toBeNull();

    // Tap Hadir column to open Rincian Hadir modal
    fireEvent.click(getByText('Hadir'));
    expect(queryByTestId('rekap-detail-modal')).not.toBeNull();
    expect(getByText('Rincian Hadir')).toBeTruthy();
    expect(getByText('Periode: 01 Desember 2026 s/d 31 Desember 2026')).toBeTruthy();
    expect(getByText('PULANG CPT')).toBeTruthy();
    expect(getByText('HADIR')).toBeTruthy();
    expect(getByText('Waktu Masuk: 06:54:31 • Waktu Pulang: -')).toBeTruthy();
    expect(getByText('Waktu Masuk: 07:14:08 • Waktu Pulang: 16:16:25')).toBeTruthy();

    fireEvent.click(getByText('Lihat Info Presensi Lengkap'));
    expect(onNavigate).toHaveBeenCalledWith('/riwayat-absen');
  });

  it('opens Izin detail modal and navigates to /pengajuan-izin', () => {
    const onNavigate = vi.fn();
    const { getByText } = render(
      <DashboardRekapSection rekap={makeRekapSample()} onNavigate={onNavigate} />
    );

    fireEvent.click(getByText('Izin'));
    expect(getByText('Rincian Izin')).toBeTruthy();
    expect(getByText('Cuti Tahunan - Disetujui')).toBeTruthy();

    fireEvent.click(getByText('Lihat Riwayat Izin Lengkap'));
    expect(onNavigate).toHaveBeenCalledWith('/pengajuan-izin');
  });

  it('renders empty detail message safely when category has no items', () => {
    const { getByText } = render(
      <DashboardRekapSection rekap={makeRekapSample()} onNavigate={vi.fn()} />
    );

    fireEvent.click(getByText('Tidak Hadir'));
    expect(getByText('Rincian Tidak Hadir')).toBeTruthy();
    expect(getByText('Belum ada catatan untuk kategori ini pada periode ini.')).toBeTruthy();
  });

  it('renders zero state gracefully when rekap counts are all zero', () => {
    const emptyRekap: RekapKehadiranData = {
      hadir: 0,
      izin: 0,
      tidak_hadir: 0,
      hadir_items: [],
      izin_items: [],
      tidak_hadir_items: [],
    };
    const { getByText } = render(<DashboardRekapSection rekap={emptyRekap} />);
    expect(getByText('0% Kehadiran')).toBeTruthy();
  });

  it('renders HeroHeader notification bell with unread badge and invokes callback', () => {
    const onOpenNotifications = vi.fn();
    const shiftResolution: HeaderShiftResolution = {
      isKnownScheduleType: true,
      isShiftEmployee: false,
      isLiburToday: false,
      categoryLabel: 'Non-Shift',
      shiftName: 'Non-Shift (Reguler)',
      shiftWorkHours: null,
      text: 'Halo, Selamat Sore',
      greetingText: 'Halo, Selamat Sore',
      entryWindow: '05:00 - 10:00 WIB',
      exitWindow: '16:00 - 22:00 WIB',
      isEntryOpenNow: false,
      isExitOpenNow: false,
      todayShift: null,
      hasOpenOvernightCheckout: false,
    };

    const { getByLabelText, getByText } = render(
      <HeroHeader
        employeeName="Agus Wahid, S.E."
        position="Asmen"
        department="Layanan Pelanggan"
        office="Pusat"
        shiftResolution={shiftResolution}
        unreadNotifCount={5}
        onOpenNotifications={onOpenNotifications}
      />
    );

    expect(getByText('5')).toBeTruthy();
    fireEvent.click(getByLabelText('Notifikasi'));
    expect(onOpenNotifications).toHaveBeenCalledTimes(1);
  });
});
