import { DynamicMenuItem } from '../types/api';

const EXCLUDED_NAVIGATION_CODES = new Set([
  'ABSEN-APEL',
  '/ABSEN-APEL',
  'ABSEN-BREAK',
  '/ABSEN-BREAK',
  'RIWAYAT-ABSEN-APEL',
  '/RIWAYAT-ABSEN-APEL',
]);

export function isPwaMenuEnabled(item: DynamicMenuItem): boolean {
  const raw = item.is_pwa;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw === 1;
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    return normalized === '1' || normalized === 'true';
  }
  return false;
}

export function isExcludedMenu(item: DynamicMenuItem): boolean {
  const nav = (item.navigation || '').trim().toUpperCase();
  if (EXCLUDED_NAVIGATION_CODES.has(nav)) {
    return true;
  }
  const lowerName = (item.name || '').trim().toLowerCase();
  return lowerName.includes('apel') || lowerName.includes('istirahat');
}

export function filterExcludedMenus(items: DynamicMenuItem[]): DynamicMenuItem[] {
  return [...items]
    .filter((item) => isPwaMenuEnabled(item) && !isExcludedMenu(item))
    .sort((a, b) => Number(a.urutan ?? 0) - Number(b.urutan ?? 0));
}

export type ResolvedMenuTarget =
  | { kind: 'route'; path: string }
  | { kind: 'external'; url: string }
  | { kind: 'unsupported'; code: string };

const ROUTE_MAP: Record<string, string> = {
  'RIWAYAT-ABSEN': '/riwayat-absen',
  '/RIWAYAT-ABSEN': '/riwayat-absen',
  'ABSEN-LEMBUR': '/absen-lembur',
  '/ABSEN-LEMBUR': '/absen-lembur',
  'INFORMASI-PEGAWAI': '/informasi-data-diri',
  '/INFORMASI-PEGAWAI': '/informasi-data-diri',
  'BERKAS-PEGAWAI': '/berkas-pegawai',
  '/BERKAS-PEGAWAI': '/berkas-pegawai',
  PENGUMUMAN: '/pengumuman',
  '/PENGUMUMAN': '/pengumuman',
  'RIWAYAT-ABSEN-STAFF-TERKAIT': '/absen-staff-terkait',
  '/RIWAYAT-ABSEN-STAFF-TERKAIT': '/absen-staff-terkait',
  'GAJI-PEGAWAI': '/informasi-gaji',
  'SLIP-GAJI': '/informasi-gaji',
  SLIP_GAJI: '/informasi-gaji',
  '/SLIP-GAJI': '/informasi-gaji',
  'PENGAJUAN-IZIN': '/pengajuan-izin',
  'PENGAJUAN-CUTI': '/pengajuan-izin',
  IZIN: '/pengajuan-izin',
  '/IZIN': '/pengajuan-izin',
  CUTI: '/pengajuan-izin',
  '/CUTI': '/pengajuan-izin',
  'RIWAYAT-PENGAJUAN-CUTI': '/pengajuan-izin',
  'VERIFIKASI-PENGAJUAN-CUTI': '/verifikasi-pengajuan',
  '/VERIFIKASI-PENGAJUAN-CUTI': '/verifikasi-pengajuan',
  'VERIFIKASI-CUTI': '/verifikasi-pengajuan',
  '/VERIFIKASI-CUTI': '/verifikasi-pengajuan',
  'VERIFIKASI-IZIN': '/verifikasi-pengajuan',
  '/VERIFIKASI-IZIN': '/verifikasi-pengajuan',
  'VERIFIKASI-ABSEN-LUAR': '/verifikasi-absen-luar',
  VERIFIKASI_ABSEN_LUAR: '/verifikasi-absen-luar',
  '/VERIFIKASI-ABSEN-LUAR': '/verifikasi-absen-luar',
  '/VERIFIKASI_ABSEN_LUAR': '/verifikasi-absen-luar',
  'VERIFIKASI-ABSEN-LEMBUR': '/verifikasi-absen-lembur',
  VERIFIKASI_ABSEN_LEMBUR: '/verifikasi-absen-lembur',
  '/VERIFIKASI-ABSEN-LEMBUR': '/verifikasi-absen-lembur',
  '/VERIFIKASI_ABSEN_LEMBUR': '/verifikasi-absen-lembur',
  'IZIN-ABSEN-LUAR': '/izin-absen-luar',
  IZIN_ABSEN_LUAR: '/izin-absen-luar',
  '/IZIN-ABSEN-LUAR': '/izin-absen-luar',
  '/IZIN_ABSEN_LUAR': '/izin-absen-luar',
  DASHBOARD: '/tabs/beranda',
  '/DASHBOARD': '/tabs/beranda',
  HOME: '/tabs/beranda',
  '/': '/tabs/beranda',
  '/TABS/BERANDA': '/tabs/beranda',
  AKUN: '/tabs/akun',
  '/AKUN': '/tabs/akun',
  'GANTI-PASSWORD': '/tabs/akun?modal=change-password',
};

export function resolveDynamicMenuTarget(navigation?: string | null): ResolvedMenuTarget {
  const raw = (navigation ?? '').trim();
  if (!raw) {
    return { kind: 'unsupported', code: '' };
  }

  const lower = raw.toLowerCase();
  if (
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('browser://') ||
    lower.startsWith('external://') ||
    lower.startsWith('webview://') ||
    lower.startsWith('internal://')
  ) {
    const cleanUrl = raw.replace(/^(browser|external|webview|internal):\/\//i, 'https://');
    return { kind: 'external', url: cleanUrl };
  }

  const upper = raw.toUpperCase();
  const route = ROUTE_MAP[upper];
  if (route) {
    return { kind: 'route', path: route };
  }

  return { kind: 'unsupported', code: upper };
}

export function resolveFallbackMenuSvg(navigation?: string | null): string {
  const upper = (navigation ?? '').trim().toUpperCase();
  if (upper.includes('PEGAWAI') && upper.includes('INFORMASI')) {
    return '/assets/ic_data_pribadi.svg';
  }
  if (upper.includes('PENGUMUMAN')) {
    return '/assets/ic_pengumuman_perusahaan.svg';
  }
  if (upper.includes('LEMBUR')) {
    return '/assets/ic_riwayat_absen.svg';
  }
  if (upper.includes('IZIN') || upper.includes('CUTI') || upper.includes('ABSEN_LUAR') || upper.includes('ABSEN-LUAR')) {
    return '/assets/ic_pengajuan_izin.svg';
  }
  if (upper.includes('RIWAYAT')) {
    return '/assets/ic_riwayat_absen.svg';
  }
  return '/assets/ic_file.svg';
}
