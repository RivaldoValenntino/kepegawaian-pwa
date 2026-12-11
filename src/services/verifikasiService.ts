import { ApiTypedError, apiClient, extractStructuredApiError } from '../lib/apiClient';
import {
  ApiErrorTone,
  VerifikasiPengajuanFilterParams,
  VerifikasiPengajuanItem,
  VerifikasiPengajuanListResponse,
} from '../types/api';

interface VerifikasiActionResponsePayload {
  success?: boolean;
  status?: boolean | number;
  type?: string;
  reason?: string;
  message?: string;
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
  if (data && (data.success === false || data.status === false || data.status === 0)) {
    throw new ApiTypedError({
      message: data.message?.trim() || fallbackMessage,
      reason: data.reason?.trim() || undefined,
      type: normalizeTypedTone(data.type) ?? 'error',
    });
  }
  return data?.message?.trim() || fallbackMessage;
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
