import { apiClient, extractApiErrorMessage } from '../lib/apiClient';
import {
  RekapKehadiranData,
  RiwayatAbsenItem,
  RiwayatLemburItem,
} from '../types/api';

export async function fetchRiwayatAbsen(period: string): Promise<RiwayatAbsenItem[]> {
  try {
    const { data } = await apiClient.get<RiwayatAbsenItem[] | { data?: RiwayatAbsenItem[] }>(
      '/api/v3/mobile/riwayat-absen',
      { params: { period } }
    );
    if (Array.isArray(data)) return data;
    return data?.data ?? [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat riwayat presensi.'));
  }
}

export async function fetchRiwayatLembur(period: string): Promise<RiwayatLemburItem[]> {
  try {
    const { data } = await apiClient.get<RiwayatLemburItem[] | { data?: RiwayatLemburItem[] }>(
      '/api/v3/mobile/absen-lembur/riwayat-lembur',
      { params: { period } }
    );
    if (Array.isArray(data)) return data;
    return data?.data ?? [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat riwayat lembur.'));
  }
}

export async function fetchRekapKehadiran(periode: string): Promise<RekapKehadiranData> {
  try {
    const { data } = await apiClient.get<
      { data?: Partial<RekapKehadiranData> } | Partial<RekapKehadiranData>
    >('/api/v3/presensi/status-presensi-bulanan', {
      params: { periode },
    });
    const payload =
      data &&
      typeof data === 'object' &&
      'data' in data &&
      data.data &&
      typeof data.data === 'object'
        ? data.data
        : (data as Partial<RekapKehadiranData>);
    return {
      hadir: Number(payload?.hadir ?? 0),
      izin: Number(payload?.izin ?? 0),
      tidak_hadir: Number(payload?.tidak_hadir ?? 0),
      tgl_awal: payload?.tgl_awal ?? undefined,
      tgl_akhir: payload?.tgl_akhir ?? undefined,
      periode_label: payload?.periode_label ?? '',
      hadir_items: Array.isArray(payload?.hadir_items) ? payload.hadir_items : [],
      izin_items: Array.isArray(payload?.izin_items) ? payload.izin_items : [],
      tidak_hadir_items: Array.isArray(payload?.tidak_hadir_items)
        ? payload.tidak_hadir_items
        : [],
    };
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat rekap kehadiran bulanan.'));
  }
}
