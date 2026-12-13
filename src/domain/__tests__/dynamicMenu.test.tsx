// @vitest-environment jsdom
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  filterExcludedMenus,
  resolveDynamicMenuTarget,
} from '../menuNavigator';
import { InfoMenuPage } from '../../pages/InfoMenuPage';
import { LainnyaMenuPage } from '../../pages/LainnyaMenuPage';
import { useMenuStore } from '../../stores/menuStore';

describe('menuNavigator', () => {
  it('filters excluded Apel, Istirahat, and is_pwa disabled menus while keeping sorted order', () => {
    const filtered = filterExcludedMenus([
      { name: 'Pengumuman', description: 'Info perusahaan', navigation: 'PENGUMUMAN', is_pwa: '1', urutan: 3 },
      { name: 'Absen Apel', description: 'Apel pagi', navigation: 'ABSEN-APEL', is_pwa: '1', urutan: 1 },
      { name: 'Absen Istirahat', description: 'Istirahat', navigation: 'ABSEN-BREAK', is_pwa: 1, urutan: 2 },
      { name: 'Menu Tersembunyi PWA 0', description: 'Hidden', navigation: 'PENGAJUAN-IZIN', is_pwa: '0', urutan: 1 },
      { name: 'Menu Tersembunyi Null', description: 'Hidden', navigation: 'INFORMASI-GAJI', is_pwa: null, urutan: 1 },
      { name: 'Lihat Riwayat Absen', description: 'Riwayat', navigation: 'RIWAYAT-ABSEN', is_pwa: 1, urutan: 2 },
      { name: 'Berkas Pribadi', description: 'Berkas', navigation: 'BERKAS-PEGAWAI', is_pwa: true, urutan: 4 },
    ]);

    expect(filtered.map((m) => m.navigation)).toEqual([
      'RIWAYAT-ABSEN',
      'PENGUMUMAN',
      'BERKAS-PEGAWAI',
    ]);
  });

  it('shows only items with is_pwa === 1 / "1" / true and hides 0 / false / undefined', () => {
    const filtered = filterExcludedMenus([
      { name: 'Aktif String', description: '', navigation: 'RIWAYAT-ABSEN', is_pwa: '1', urutan: 1 },
      { name: 'Aktif Number', description: '', navigation: 'PENGUMUMAN', is_pwa: 1, urutan: 2 },
      { name: 'Aktif Boolean', description: '', navigation: 'BERKAS-PEGAWAI', is_pwa: true, urutan: 3 },
      { name: 'Nonaktif String', description: '', navigation: 'ABSEN-LEMBUR', is_pwa: '0', urutan: 4 },
      { name: 'Nonaktif Number', description: '', navigation: 'PENGAJUAN-IZIN', is_pwa: 0, urutan: 5 },
      { name: 'Nonaktif Boolean', description: '', navigation: 'INFORMASI-GAJI', is_pwa: false, urutan: 6 },
      { name: 'Tanpa Flag', description: '', navigation: 'INFORMASI-PEGAWAI', urutan: 7 },
    ]);

    expect(filtered.map((m) => m.name)).toEqual([
      'Aktif String',
      'Aktif Number',
      'Aktif Boolean',
    ]);
  });

  it('resolves canonical Kahuripan menu codes to app routes and external links', () => {
    expect(resolveDynamicMenuTarget('RIWAYAT-ABSEN')).toEqual({
      kind: 'route',
      path: '/riwayat-absen',
    });
    expect(resolveDynamicMenuTarget('ABSEN-LEMBUR')).toEqual({
      kind: 'route',
      path: '/absen-lembur',
    });
    expect(resolveDynamicMenuTarget('INFORMASI-PEGAWAI')).toEqual({
      kind: 'route',
      path: '/informasi-data-diri',
    });
    expect(resolveDynamicMenuTarget('PENGUMUMAN')).toEqual({
      kind: 'route',
      path: '/pengumuman',
    });
    expect(resolveDynamicMenuTarget('RIWAYAT-ABSEN-STAFF-TERKAIT')).toEqual({
      kind: 'route',
      path: '/absen-staff-terkait',
    });
    expect(resolveDynamicMenuTarget('PENGAJUAN-IZIN')).toEqual({
      kind: 'route',
      path: '/pengajuan-izin',
    });
    expect(resolveDynamicMenuTarget('/CUTI')).toEqual({
      kind: 'route',
      path: '/pengajuan-izin',
    });
    expect(resolveDynamicMenuTarget('/IZIN')).toEqual({
      kind: 'route',
      path: '/pengajuan-izin',
    });
    expect(resolveDynamicMenuTarget('VERIFIKASI-PENGAJUAN-CUTI')).toEqual({
      kind: 'route',
      path: '/verifikasi-pengajuan',
    });
    expect(resolveDynamicMenuTarget('/VERIFIKASI-PENGAJUAN-CUTI')).toEqual({
      kind: 'route',
      path: '/verifikasi-pengajuan',
    });
    expect(resolveDynamicMenuTarget('VERIFIKASI-CUTI')).toEqual({
      kind: 'route',
      path: '/verifikasi-pengajuan',
    });
    expect(resolveDynamicMenuTarget('/VERIFIKASI-CUTI')).toEqual({
      kind: 'route',
      path: '/verifikasi-pengajuan',
    });
    expect(resolveDynamicMenuTarget('VERIFIKASI-IZIN')).toEqual({
      kind: 'route',
      path: '/verifikasi-pengajuan',
    });
    expect(resolveDynamicMenuTarget('/VERIFIKASI-IZIN')).toEqual({
      kind: 'route',
      path: '/verifikasi-pengajuan',
    });
    expect(resolveDynamicMenuTarget('BERKAS-PEGAWAI')).toEqual({
      kind: 'route',
      path: '/berkas-pegawai',
    });
    expect(resolveDynamicMenuTarget('/BERKAS-PEGAWAI')).toEqual({
      kind: 'route',
      path: '/berkas-pegawai',
    });
    expect(resolveDynamicMenuTarget('VERIFIKASI-ABSEN-LUAR')).toEqual({
      kind: 'route',
      path: '/verifikasi-absen-luar',
    });
    expect(resolveDynamicMenuTarget('VERIFIKASI_ABSEN_LUAR')).toEqual({
      kind: 'route',
      path: '/verifikasi-absen-luar',
    });
    expect(resolveDynamicMenuTarget('/verifikasi-absen-luar')).toEqual({
      kind: 'route',
      path: '/verifikasi-absen-luar',
    });
    expect(resolveDynamicMenuTarget('VERIFIKASI-ABSEN-LEMBUR')).toEqual({
      kind: 'route',
      path: '/verifikasi-absen-lembur',
    });
    expect(resolveDynamicMenuTarget('VERIFIKASI_ABSEN_LEMBUR')).toEqual({
      kind: 'route',
      path: '/verifikasi-absen-lembur',
    });
    expect(resolveDynamicMenuTarget('IZIN-ABSEN-LUAR')).toEqual({
      kind: 'route',
      path: '/izin-absen-luar',
    });
    expect(resolveDynamicMenuTarget('IZIN_ABSEN_LUAR')).toEqual({
      kind: 'route',
      path: '/izin-absen-luar',
    });
    expect(resolveDynamicMenuTarget('/')).toEqual({
      kind: 'route',
      path: '/tabs/beranda',
    });
    expect(resolveDynamicMenuTarget('browser://tirta.co.id/portal')).toEqual({
      kind: 'external',
      url: 'https://tirta.co.id/portal',
    });
    expect(resolveDynamicMenuTarget('CUSTOM-FUTURE-MENU')).toEqual({
      kind: 'unsupported',
      code: 'CUSTOM-FUTURE-MENU',
    });
  });
});

describe('Dynamic InfoMenuPage and LainnyaMenuPage rendering', () => {
  afterEach(() => {
    cleanup();
    useMenuStore.getState().reset();
  });

  it('renders API-driven dynamic menu cards inside InfoMenuPage and LainnyaMenuPage', () => {
    useMenuStore.setState({
      information: [
        {
          name: 'Lihat Riwayat Absen',
          description: 'Cek seluruh data kehadiran Anda',
          navigation: 'RIWAYAT-ABSEN',
        },
        {
          name: 'Pengumuman Perusahaan',
          description: 'Informasi resmi kepegawaian',
          navigation: 'PENGUMUMAN',
        },
      ],
      other: [
        {
          name: 'Absen Lembur',
          description: 'Lakukan absen lembur pegawai',
          navigation: 'ABSEN-LEMBUR',
        },
        {
          name: 'Pengajuan Izin',
          description: 'Ajukan izin atau cuti pegawai',
          navigation: 'PENGAJUAN-IZIN',
        },
      ],
      hasLoadedOnce: true,
      isLoading: false,
      errorMessage: null,
      lastFetchedAt: Date.now(),
      loadMenus: vi.fn().mockResolvedValue(undefined),
    });

    const infoRender = render(
      <MemoryRouter>
        <InfoMenuPage />
      </MemoryRouter>
    );
    expect(infoRender.container.textContent).toContain('Informasi Pegawai');
    expect(infoRender.container.textContent).toContain('Lihat Riwayat Absen');
    expect(infoRender.container.textContent).toContain('Pengumuman Perusahaan');
    cleanup();

    const lainnyaRender = render(
      <MemoryRouter>
        <LainnyaMenuPage />
      </MemoryRouter>
    );
    expect(lainnyaRender.container.textContent).toContain('Menu Lainnya');
    expect(lainnyaRender.container.textContent).toContain('Absen Lembur');
    expect(lainnyaRender.container.textContent).toContain('Pengajuan Izin');
  });
});
