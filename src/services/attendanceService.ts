import {
  ApiTypedError,
  apiClient,
  extractApiErrorMessage,
  extractStructuredApiError,
} from '../lib/apiClient';
import { APP_VERSION } from '../config/env';
import { getOrCreateWebDeviceId, getStoredFcmToken } from './fcmService';
import {
  AbsensiRulesData,
  AbsensiRulesResponse,
  AbsentInformationResponse,
  AbsenUploadRequest,
  AbsenUploadResult,
  AttendanceMethod,
  AttendanceTypeCode,
  GeoFix,
  RefKelainanItem,
} from '../types/api';

export async function fetchAbsensiRules(): Promise<AbsensiRulesData> {
  try {
    const { data } = await apiClient.get<AbsensiRulesResponse>('/api/v3/presensi/peraturan');
    if (!data?.data) {
      throw new Error(data?.message || 'Aturan presensi kosong.');
    }
    return data.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat aturan presensi.'));
  }
}

export async function fetchAbsentInformation(): Promise<AbsentInformationResponse> {
  try {
    const { data } = await apiClient.get<AbsentInformationResponse>('/api/v3/presensi/status-presensi-harian');
    if (!data?.name) {
      throw new Error('Informasi presensi hari ini tidak tersedia.');
    }
    return data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat status presensi hari ini.'));
  }
}

export async function fetchRefKelainan(type: 'luar-masuk' | 'luar-pulang'): Promise<string[]> {
  try {
    const { data } = await apiClient.get<RefKelainanItem[] | { data?: RefKelainanItem[] }>(
      '/api/v3/mobile/ref-kelainan',
      { params: { type } }
    );
    const list = Array.isArray(data) ? data : data?.data ?? [];
    return list
      .map((item) => item?.label?.trim())
      .filter((label): label is string => Boolean(label));
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Gagal memuat daftar alasan keterlambatan.'));
  }
}

export function buildAbsenUploadPayload(params: {
  geoFix: GeoFix;
  isWithinRadius: boolean;
  type: AttendanceTypeCode;
  method: AttendanceMethod;
  anomaly?: string;
  timeClient: string;
}): AbsenUploadRequest {
  const { geoFix, isWithinRadius, type, method, anomaly, timeClient } = params;
  const deviceToken = getStoredFcmToken();
  return {
    latitude: geoFix.latitude,
    longitude: geoFix.longitude,
    precise_location: geoFix.accuracy > 0 && geoFix.accuracy <= 100 ? 1 : 0,
    accuracy: Number((geoFix.accuracy || 0).toFixed(2)),
    altitude: geoFix.altitude,
    altitude_accuracy: geoFix.altitudeAccuracy,
    heading: geoFix.heading,
    heading_accuracy: geoFix.headingAccuracy,
    speed: geoFix.speed,
    speed_accuracy: geoFix.speedAccuracy,
    is_mocked: 0,
    location_timestamp: geoFix.timestamp,
    version: APP_VERSION,
    location: isWithinRadius ? 1 : 0,
    filename_face: '',
    filename_location: '',
    filename_letter: '',
    type,
    ...(anomaly && anomaly.trim() ? { anomaly: anomaly.trim() } : {}),
    developer: 'inactive',
    method,
    is_pwa: 1,
    time_client: timeClient,
    device_id: getOrCreateWebDeviceId(),
    ...(deviceToken ? { device_token: deviceToken } : {}),
  };
}

export async function submitAbsenUpload(payload: AbsenUploadRequest): Promise<AbsenUploadResult> {
  try {
    const { data } = await apiClient.post<
      Omit<Partial<AbsenUploadResult>, 'status'> & {
        error?: boolean | string;
        success?: boolean;
        message?: string;
        status?: string | number;
        type?: string;
      }
    >('/api/v3/mobile/upload-presensi', payload);

    if (
      data &&
      typeof data === 'object' &&
      (data.error === true || data.success === false || data.status === 0)
    ) {
      throw new ApiTypedError({
        message:
          typeof data.message === 'string' && data.message.trim()
            ? data.message
            : 'Gagal menyimpan data presensi ke server.',
        reason: typeof data.reason === 'string' ? data.reason : undefined,
        statusCode: 400,
      });
    }

    const rawStatus =
      typeof data?.status === 'string' && data.status.trim()
        ? data.status.trim()
        : typeof data?.message === 'string' && data.message.trim()
          ? data.message.trim()
          : 'Presensi Tercatat';

    return {
      name: data?.name || '-',
      nup: data?.nup || '-',
      office: data?.office || '-',
      department: data?.department || '-',
      position: data?.position || '-',
      status: rawStatus,
      reason: data?.reason,
      date: data?.date || '-',
      time: data?.time || payload.time_client || '-',
      location: data?.location || (payload.location === 1 ? 'Di Dalam Kantor' : 'Di Luar Kantor'),
      photo: data?.photo,
    };
  } catch (err) {
    throw new ApiTypedError(
      extractStructuredApiError(err, 'Gagal mengirim data presensi ke server.')
    );
  }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  if (parts.length < 2) {
    throw new Error('Format file gambar/dokumen tidak valid.');
  }
  const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export interface UploadPhotoResponsePayload {
  error?: boolean;
  success?: boolean;
  status?: number;
  message?: string;
  url_file_wajah?: string;
  url_file_lokasi?: string;
  url_file_surat?: string;
  filename_image?: string;
  filename_location?: string;
  filename_letter?: string;
}

export function classifyUploadPhotoResponse(data: unknown): {
  ok: boolean;
  message: string;
} {
  if (!data || typeof data !== 'object') {
    return { ok: false, message: 'Respons upload foto tidak valid.' };
  }
  const payload = data as UploadPhotoResponsePayload;
  if (payload.error === true || payload.success === false || payload.status === 0) {
    return {
      ok: false,
      message: payload.message || 'Server gagal memproses file foto presensi.',
    };
  }
  return {
    ok: true,
    message: payload.message || 'Foto presensi berhasil diunggah.',
  };
}
