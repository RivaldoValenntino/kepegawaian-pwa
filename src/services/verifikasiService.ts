import { ApiTypedError, apiClient, extractStructuredApiError } from '../lib/apiClient';
import {
  ApiErrorTone,
  IzinAbsenLuarItem,
  IzinAbsenLuarListResponse,
  IzinAbsenLuarMutationResponse,
  IzinAbsenLuarSetPayload,
  VerifikasiAbsenLemburItem,
  VerifikasiAbsenLemburListResponse,
  VerifikasiAbsenLuarItem,
  VerifikasiAbsenLuarListResponse,
  VerifikasiPengajuanFilterParams,
  VerifikasiPengajuanItem,
  VerifikasiPengajuanListResponse,
} from '../types/api';

interface VerifikasiActionResponsePayload {
  code?: number;
  success?: boolean;
  status?: boolean | number;
  type?: string;
  reason?: string;
  message?: string;
  pesan?: string;
}

function normalizeTypedTone(raw?: string): ApiErrorTone | undefined {
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower === 'warning' || lower === 'info' || lower === 'error') {
    return lower;
  }
  return undefined;
}

function assertVerifikasiMutationSuccess(
  data: VerifikasiActionResponsePayload | undefined,
  fallbackMessage: string
): string {
  if (
    data &&
    (data.success === false ||
      data.status === false ||
      data.status === 0 ||
      (typeof data.code === 'number' && data.code >= 400))
  ) {
    throw new ApiTypedError({
      message: data.message?.trim() || data.pesan?.trim() || fallbackMessage,
      reason: data.reason?.trim() || undefined,
      type: normalizeTypedTone(data.type) ?? 'error',
    });
  }
  return data?.message?.trim() || data?.pesan?.trim() || fallbackMessage;
}

/**
 * Fetches subordinate leave/permission submissions partitioned into `undone` and `done`.
 */
export async function fetchVerifikasiPengajuanList(
  params: VerifikasiPengajuanFilterParams
): Promise<VerifikasiPengajuanListResponse> {
  try {
    const query: Record<string, string | number> = {
      period: params.period,
    };
    if (params.searchNama?.trim()) {
      query.search_nama = params.searchNama.trim();
    }
    if (params.searchNup?.trim()) {
      query.search_nup = params.searchNup.trim();
    }
    if (params.alasanId && params.alasanId > 0) {
      query.alasan_id = params.alasanId;
    }

    const { data } = await apiClient.get<{
      done?: VerifikasiPengajuanItem[];
      undone?: VerifikasiPengajuanItem[];
    }>('/api/v3/mobile/verifikasi-absen-pengajuan/list', { params: query });

    return {
      done: Array.isArray(data?.done) ? data.done : [],
      undone: Array.isArray(data?.undone) ? data.undone : [],
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal memuat daftar verifikasi pengajuan izin/cuti.')
    );
  }
}

/**
 * Approves a leave/permission request at the logged-in supervisor's level.
 */
export async function verifyPengajuan(payload: {
  id: number;
  catatan?: string | null;
}): Promise<{ message: string }> {
  try {
    const body = {
      id: payload.id,
      ...(payload.catatan?.trim() ? { catatan: payload.catatan.trim() } : { catatan: null }),
    };
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-pengajuan/verify',
      body
    );
    return {
      message: assertVerifikasiMutationSuccess(data, 'Berhasil diverifikasi'),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal menyetujui pengajuan izin/cuti.')
    );
  }
}

/**
 * Rejects a leave/permission request (final reject, locks downstream levels).
 */
export async function rejectPengajuan(payload: {
  id: number;
  catatan?: string | null;
}): Promise<{ message: string }> {
  try {
    const body = {
      id: payload.id,
      ...(payload.catatan?.trim() ? { catatan: payload.catatan.trim() } : { catatan: null }),
    };
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-pengajuan/reject',
      body
    );
    return {
      message: assertVerifikasiMutationSuccess(data, 'Pengajuan berhasil ditolak'),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal menolak pengajuan izin/cuti.')
    );
  }
}

/**
 * Reverts a supervisor's verification decision if downstream levels have not acted yet.
 */
export async function unverifyPengajuan(payload: { id: number }): Promise<{ message: string }> {
  try {
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-pengajuan/unverify',
      { id: payload.id }
    );
    return {
      message: assertVerifikasiMutationSuccess(data, 'Berhasil dibatalkan'),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal membatalkan keputusan verifikasi.')
    );
  }
}

export async function fetchVerifikasiAbsenLuarList(
  period: string
): Promise<VerifikasiAbsenLuarListResponse> {
  try {
    const { data } = await apiClient.get<{
      done?: VerifikasiAbsenLuarItem[];
      undone?: VerifikasiAbsenLuarItem[];
      rejected?: VerifikasiAbsenLuarItem[];
    }>('/api/v3/mobile/verifikasi-absen-luar/list', {
      params: { period },
    });
    return {
      done: Array.isArray(data?.done) ? data.done : [],
      undone: Array.isArray(data?.undone) ? data.undone : [],
      rejected: Array.isArray(data?.rejected) ? data.rejected : [],
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal memuat daftar verifikasi presensi luar.')
    );
  }
}

export async function approveVerifikasiAbsenLuar(payload: {
  id: number;
  sumber?: string;
  catatan?: string | null;
}): Promise<{ message: string }> {
  try {
    const body = {
      id: payload.id,
      status: 1,
      ...(payload.sumber ? { sumber: payload.sumber } : {}),
      ...(payload.catatan?.trim() ? { catatan: payload.catatan.trim() } : {}),
    };
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-luar/insert',
      body
    );
    return {
      message: assertVerifikasiMutationSuccess(data, 'Presensi luar berhasil disetujui'),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal menyetujui presensi luar kantor.')
    );
  }
}

export async function rejectVerifikasiAbsenLuar(payload: {
  id: number;
  sumber?: string;
  catatan?: string | null;
}): Promise<{ message: string }> {
  try {
    const body = {
      id: payload.id,
      ...(payload.sumber ? { sumber: payload.sumber } : {}),
      ...(payload.catatan?.trim() ? { catatan: payload.catatan.trim() } : { catatan: null }),
    };
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-luar/reject',
      body
    );
    return {
      message: assertVerifikasiMutationSuccess(
        data,
        'Presensi luar ditolak dan ditandai tidak sah'
      ),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal menolak presensi luar kantor.')
    );
  }
}

export async function unverifyVerifikasiAbsenLuar(payload: {
  id: number;
  sumber?: string;
  catatan?: string | null;
}): Promise<{ message: string }> {
  try {
    const body = {
      id: payload.id,
      ...(payload.sumber ? { sumber: payload.sumber } : {}),
      ...(payload.catatan?.trim() ? { catatan: payload.catatan.trim() } : {}),
    };
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-luar/unverify',
      body
    );
    return {
      message: assertVerifikasiMutationSuccess(
        data,
        'Keputusan verifikasi presensi luar dibatalkan'
      ),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal membatalkan verifikasi presensi luar.')
    );
  }
}

export async function fetchVerifikasiAbsenLemburList(
  period: string
): Promise<VerifikasiAbsenLemburListResponse> {
  try {
    const { data } = await apiClient.get<{
      list?: VerifikasiAbsenLemburItem[];
      done?: VerifikasiAbsenLemburItem[];
      undone?: VerifikasiAbsenLemburItem[];
      rejected?: VerifikasiAbsenLemburItem[];
      is_lembur_wajib_verifikasi?: boolean;
    }>('/api/v3/mobile/verifikasi-absen-lembur/list', {
      params: { period },
    });

    const list = Array.isArray(data?.list) ? data.list : [];
    const done = Array.isArray(data?.done)
      ? data.done
      : list.filter((it) => it.is_approve === 1 && it.is_rejected !== 1);
    const rejected = Array.isArray(data?.rejected)
      ? data.rejected
      : list.filter((it) => it.is_rejected === 1);
    const undone = Array.isArray(data?.undone)
      ? data.undone
      : list.filter((it) => it.is_approve !== 1 && it.is_rejected !== 1);

    return {
      list,
      done,
      undone,
      rejected,
      is_lembur_wajib_verifikasi:
        typeof data?.is_lembur_wajib_verifikasi === 'boolean'
          ? data.is_lembur_wajib_verifikasi
          : undefined,
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal memuat daftar verifikasi presensi lembur.')
    );
  }
}

export async function approveVerifikasiAbsenLembur(payload: {
  id: number;
  catatan?: string | null;
}): Promise<{ message: string }> {
  try {
    const body = {
      id: payload.id,
      status: 1,
      ...(payload.catatan?.trim() ? { catatan: payload.catatan.trim() } : {}),
    };
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-lembur/insert',
      body
    );
    return {
      message: assertVerifikasiMutationSuccess(data, 'Presensi lembur berhasil disetujui'),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal menyetujui presensi lembur.')
    );
  }
}

export async function rejectVerifikasiAbsenLembur(payload: {
  id: number;
  catatan?: string | null;
}): Promise<{ message: string }> {
  try {
    const body = {
      id: payload.id,
      ...(payload.catatan?.trim() ? { catatan: payload.catatan.trim() } : { catatan: null }),
    };
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-lembur/reject',
      body
    );
    return {
      message: assertVerifikasiMutationSuccess(
        data,
        'Presensi lembur ditolak dan ditandai tidak sah'
      ),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal menolak presensi lembur.')
    );
  }
}

export async function unverifyVerifikasiAbsenLembur(payload: {
  id: number;
  catatan?: string | null;
}): Promise<{ message: string }> {
  try {
    const body = {
      id: payload.id,
      ...(payload.catatan?.trim() ? { catatan: payload.catatan.trim() } : {}),
    };
    const { data } = await apiClient.post<VerifikasiActionResponsePayload>(
      '/api/v3/mobile/verifikasi-absen-lembur/unverify',
      body
    );
    return {
      message: assertVerifikasiMutationSuccess(
        data,
        'Keputusan verifikasi presensi lembur dibatalkan'
      ),
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal membatalkan verifikasi presensi lembur.')
    );
  }
}

export async function fetchIzinAbsenLuarList(q?: string): Promise<IzinAbsenLuarListResponse> {
  try {
    const params = q?.trim() ? { q: q.trim() } : undefined;
    const { data } = await apiClient.get<{
      is_sdm?: boolean;
      can_grant_master_sdm?: boolean;
      items?: IzinAbsenLuarItem[];
    }>('/api/v3/mobile/izin-absen-luar/list', { params });
    return {
      is_sdm: Boolean(data?.is_sdm),
      can_grant_master_sdm:
        typeof data?.can_grant_master_sdm === 'boolean'
          ? data.can_grant_master_sdm
          : Boolean(data?.is_sdm),
      items: Array.isArray(data?.items) ? data.items : [],
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal memuat daftar otoritas izin absen luar.')
    );
  }
}

export async function setIzinAbsenLuarRule(
  payload: IzinAbsenLuarSetPayload
): Promise<IzinAbsenLuarMutationResponse> {
  try {
    const { data } = await apiClient.post<IzinAbsenLuarMutationResponse>(
      '/api/v3/mobile/izin-absen-luar/set',
      payload
    );
    if (data && (data.status === 0 || data.success === false)) {
      throw new ApiTypedError({
        message: data.pesan || data.message || 'Gagal menyimpan aturan izin absen luar.',
        type: 'error',
      });
    }
    return data;
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal menyimpan aturan izin absen luar.')
    );
  }
}

export async function batalIzinAbsenLuarRule(payload: {
  rule_id: number;
}): Promise<IzinAbsenLuarMutationResponse> {
  try {
    const { data } = await apiClient.post<IzinAbsenLuarMutationResponse>(
      '/api/v3/mobile/izin-absen-luar/batal',
      payload
    );
    if (data && (data.status === 0 || data.success === false)) {
      throw new ApiTypedError({
        message: data.pesan || data.message || 'Gagal membatalkan aturan izin absen luar.',
        type: 'error',
      });
    }
    return data;
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal membatalkan aturan izin absen luar.')
    );
  }
}
