import { AttendanceEligibility } from '../domain/attendanceEvaluator';
import { evaluateGeofence, formatDistanceMeters } from '../lib/geo';
import { useAttendanceStore } from '../stores/attendanceStore';
import { AttendanceMethod, AttendanceTypeCode } from '../types/api';

export interface CameraFlowParams {
  method: AttendanceMethod;
  type: AttendanceTypeCode;
  isMasuk: boolean;
  location: 1 | 0; // 1 = inside office radius, 0 = outside office radius
  isLate: number;
  checkLate: boolean;
  officeName: string;
}

const CAMERA_SESSION_KEY = 'tk_pwa_pending_camera_flow';

export function saveCameraFlowParams(params: CameraFlowParams): void {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(CAMERA_SESSION_KEY, JSON.stringify(params));
  }
}

export function loadCameraFlowParams(): CameraFlowParams | null {
  if (typeof sessionStorage === 'undefined') return null;
  const raw = sessionStorage.getItem(CAMERA_SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CameraFlowParams;
  } catch {
    return null;
  }
}

export function clearCameraFlowParams(): void {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem(CAMERA_SESSION_KEY);
  }
}

export interface LaunchVerdict {
  allowed: boolean;
  message?: string;
  params?: CameraFlowParams;
}

export async function prepareAttendanceCameraFlow(
  elig: AttendanceEligibility
): Promise<LaunchVerdict> {
  if (!elig.canSubmit) {
    return {
      allowed: false,
      message: elig.disabledReason || elig.buttonLabel,
    };
  }

  const store = useAttendanceStore.getState();
  const geoFix = store.geoFix ?? (await store.refreshLocation());
  if (!geoFix) {
    return {
      allowed: false,
      message: 'Koordinat lokasi GPS tidak tersedia. Pastikan GPS browser aktif.',
    };
  }

  let rules = store.rules;
  let geoEval = evaluateGeofence(geoFix.latitude, geoFix.longitude, rules?.locations ?? []);

  // Revalidate rules once before rejecting an outside-radius user when is_absenluar === 0
  if (!geoEval.isWithinRadius && Number(rules?.is_absenluar ?? 0) === 0) {
    const refreshed = await store.refreshRulesOnly();
    if (refreshed) {
      rules = refreshed;
      geoEval = evaluateGeofence(geoFix.latitude, geoFix.longitude, refreshed.locations ?? []);
    }
  }

  if (!geoEval.isWithinRadius && Number(rules?.is_absenluar ?? 0) === 0) {
    const distText =
      geoEval.nearestDistanceMeters !== null
        ? ` (terdekat ${formatDistanceMeters(geoEval.nearestDistanceMeters)} dari ${geoEval.nearestOffice?.off_name ?? 'kantor'})`
        : '';
    return {
      allowed: false,
      message:
        rules?.message_isabsenluar?.trim() ||
        `Anda berada di luar radius lokasi kantor${distText}. Anda tidak memiliki izin presensi di luar lokasi.`,
    };
  }

  const checkLate = elig.action === 'checkIn';
  const params: CameraFlowParams = {
    method: elig.method,
    type: elig.type,
    isMasuk: elig.action === 'checkIn' || elig.action === 'overtimeIn',
    location: geoEval.isWithinRadius ? 1 : 0,
    isLate: Number(rules?.is_late ?? 0),
    checkLate,
    officeName: geoEval.matchedOffice?.off_name ?? geoEval.nearestOffice?.off_name ?? 'Luar Area Kantor',
  };

  saveCameraFlowParams(params);
  return { allowed: true, params };
}
