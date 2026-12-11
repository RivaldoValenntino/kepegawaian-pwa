import { APP_VERSION } from '../config/env';
import { apiClient, extractApiErrorMessage } from '../lib/apiClient';
import { filterExcludedMenus } from '../domain/menuNavigator';
import {
  AlasanIzinItem,
  BerkasPegawaiItem,
  InformasiGajiResponse,
  IzinListItem,
  JenisBerkasItem,
  KuotaCutiResponse,
  MobileMenuResponse,
  PegawaiDataResponse,
  PengumumanItem,
  StaffAttendanceItem,
} from '../types/api';

export async function fetchMobileMenus(): Promise<MobileMenuResponse> {
  try {
    const { data } = await apiClient.get<MobileMenuResponse>('/api/v3/mobile/menu', {
      params: { version: APP_VERSION },
    });
    const information = filterExcludedMenus(
      Array.isArray(data?.information) ? data.information : []
    );
    const other = filterExcludedMenus(
      Array.isArray(data?.other) ? data.other : []
    );
    return {
      information,
      other,
      get_root_url: data?.get_root_url,
      get_base_url: data?.get_base_url,
    };
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat daftar menu dari server.'));
  }
}

export async function fetchPegawaiData(): Promise<PegawaiDataResponse> {
  try {
    const { data } = await apiClient.get<PegawaiDataResponse>('/api/v3/mobile/pegawai-data');
    return data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat data pribadi pegawai.'));
  }
}

export async function fetchPegawaiBerkas(): Promise<BerkasPegawaiItem[]> {
  try {
    const { data } = await apiClient.get<BerkasPegawaiItem[] | { data?: BerkasPegawaiItem[] }>(
      '/api/v3/mobile/pegawai-berkas'
    );
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat daftar berkas pegawai.'));
  }
}

export async function fetchJenisBerkas(): Promise<JenisBerkasItem[]> {
  try {
    const { data } = await apiClient.get<JenisBerkasItem[] | { data?: JenisBerkasItem[] }>(
      '/api/v3/mobile/pegawai-berkas/jenis'
    );
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat daftar jenis berkas.'));
  }
}

export async function uploadPegawaiBerkas(params: {
  namaBerkas: string;
  keterangan?: string;
  file: File;
}): Promise<{ message: string }> {
  try {
    const formData = new FormData();
    formData.append('nama_berkas', params.namaBerkas);
    if (params.keterangan?.trim()) {
      formData.append('keterangan', params.keterangan.trim());
    }
    formData.append('file', params.file);

    const { data } = await apiClient.post<{ success?: boolean; message?: string }>(
      '/api/v3/mobile/pegawai-berkas/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    if (data?.success === false) {
      throw new Error(data.message || 'Gagal mengunggah berkas.');
    }
    return {
      message: data?.message || 'Berkas berhasil diunggah.',
    };
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal mengunggah berkas pegawai.'));
  }
}

export async function fetchDashboardInfoPerusahaan(): Promise<PengumumanItem[]> {
  try {
    const { data } = await apiClient.get<PengumumanItem[] | { data?: PengumumanItem[] }>(
      '/api/v3/mobile/dashboard/info-perusahaan'
    );
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch {
    return [];
  }
}

export async function fetchPengumumanList(): Promise<PengumumanItem[]> {
  try {
    const { data } = await apiClient.get<PengumumanItem[] | { data?: PengumumanItem[] }>(
      '/api/v3/presensi/pengumuman-perusahaan'
    );
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat pengumuman perusahaan.'));
  }
}

export async function fetchStaffAttendance(
  startDate: string,
  endDate: string
): Promise<StaffAttendanceItem[]> {
  try {
    const { data } = await apiClient.get<StaffAttendanceItem[] | { data?: StaffAttendanceItem[] }>(
      '/api/v3/mobile/riwayat-absen-bawahan',
      { params: { start_date: startDate, end_date: endDate } }
    );
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat riwayat presensi staff terkait.'));
  }
}

export async function fetchInformasiGaji(period: string): Promise<InformasiGajiResponse> {
  try {
    const { data } = await apiClient.get<InformasiGajiResponse>('/api/v3/mobile/informasi-gaji', {
      params: { period },
    });
    return data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat informasi slip gaji.'));
  }
}

export async function fetchIzinListBundle(period: string): Promise<{
  items: IzinListItem[];
  form: AlasanIzinItem[];
}> {
  try {
    const { data } = await apiClient.get<
      | IzinListItem[]
      | {
          history?: IzinListItem[];
          list?: IzinListItem[];
          data?: IzinListItem[];
          form?: AlasanIzinItem[];
        }
    >('/api/v3/mobile/izin/list', { params: { period } });
    if (Array.isArray(data)) {
      return { items: data, form: [] };
    }
    return {
      items: data?.history ?? data?.list ?? data?.data ?? [],
      form: Array.isArray(data?.form) ? data.form : [],
    };
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat daftar pengajuan izin.'));
  }
}

export async function fetchIzinList(period: string): Promise<IzinListItem[]> {
  const bundle = await fetchIzinListBundle(period);
  return bundle.items;
}

export async function fetchCutiRiwayat(year: number | string): Promise<IzinListItem[]> {
  try {
    const { data } = await apiClient.get<IzinListItem[] | { list?: IzinListItem[]; data?: IzinListItem[] }>(
      '/api/v3/mobile/cuti/riwayat',
      { params: { year } }
    );
    if (Array.isArray(data)) return data;
    return data?.list ?? data?.data ?? [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat riwayat cuti tahunan.'));
  }
}

export async function uploadIzinAttachment(file: Blob): Promise<{
  mime: string;
  filename: string;
  url: string;
  filesize: number;
}> {
  try {
    const { data } = await apiClient.post<{
      mime?: string;
      filename?: string;
      url?: string;
      filesize?: number;
      message?: string;
    }>('/api/v3/files/upload/pengajuan_izin', file, {
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
      timeout: 60000,
    });
    if (!data?.filename) {
      throw new Error(data?.message || 'Server tidak mengembalikan nama file lampiran.');
    }
    return {
      mime: data.mime || file.type || 'application/octet-stream',
      filename: data.filename,
      url: data.url || '',
      filesize: Number(data.filesize ?? file.size ?? 0),
    };
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal mengunggah file lampiran pengajuan.'));
  }
}

export async function fetchKuotaCuti(): Promise<KuotaCutiResponse> {
  try {
    const { data } = await apiClient.get<KuotaCutiResponse>('/api/v3/mobile/izin/get-kuota-cuti');
    return data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat informasi kuota cuti.'));
  }
}

export async function fetchAlasanIzin(): Promise<AlasanIzinItem[]> {
  try {
    const { data } = await apiClient.get<AlasanIzinItem[] | { data?: AlasanIzinItem[] }>(
      '/api/v3/mobile/referensi/alasan-izin'
    );
    return Array.isArray(data) ? data : data?.data ?? [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat daftar alasan izin/cuti.'));
  }
}

export async function submitIzinInsert(payload: {
  reason: string;
  description: string;
  start_date: string;
  end_date: string;
  alasan_id?: number;
  is_potong_cuti?: number;
  filename?: string;
}): Promise<{ message?: string; error?: boolean }> {
  try {
    const { data } = await apiClient.post<{ message?: string; error?: boolean }>(
      '/api/v3/mobile/izin/insert',
      {
        ...payload,
        version: APP_VERSION,
      }
    );
    if (data?.error) {
      throw new Error(data.message || 'Gagal mengajukan izin/cuti.');
    }
    return data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal mengirim pengajuan izin/cuti.'));
  }
}

export async function deleteIzinRequest(id: number | string): Promise<{ message?: string }> {
  try {
    const { data } = await apiClient.post<{ message?: string }>('/api/v3/mobile/izin/delete', { id });
    return data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal membatalkan pengajuan izin.'));
  }
}
